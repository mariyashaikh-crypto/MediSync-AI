from dataclasses import dataclass
from datetime import date
import math
from sqlalchemy.orm import Session, joinedload

from app.models import TransferProposal, TransportationRoute
from app.services.expiry_engine import BatchExpiryAnalysis, analyze_expiry
from app.services.stockout_engine import StockoutAssessment, analyze_stockouts


@dataclass
class RedistributionOpportunity:
    from_facility_id: int
    from_facility_code: str
    from_facility_name: str
    to_facility_id: int
    to_facility_code: str
    to_facility_name: str
    medicine_id: int
    medicine_code: str
    medicine_name: str
    unit: str
    batch_id: int
    batch_code: str
    batch_expiry_date: str
    batch_days_remaining: int
    recommended_quantity: int
    donor_available_stock: int
    donor_safety_stock: int
    donor_max_transferable: int
    recipient_available_stock: int
    recipient_shortage_qty: int
    recipient_risk_level: str
    route_code: str
    transport_mode: str
    estimated_transit_hours: float
    usable_days_after_delivery: float
    priority_score: float
    reason: str
    risk_reduction_summary: str
    already_proposed: bool


def evaluate_redistribution_opportunities(
    db: Session,
    stockout_assessments: list[StockoutAssessment] | None = None,
    expiry_analyses: list[BatchExpiryAnalysis] | None = None,
    ref_date: date | None = None,
) -> list[RedistributionOpportunity]:
    """
    Smart Resource Redistribution Engine (Steps A-G):
    Matches facilities facing predicted shortages with facilities holding safe
    transferable surplus, respecting safety stock, batch expiry, cold-chain,
    transport duration, usability after delivery, and existing active proposals.
    """
    today = ref_date or date.today()
    if stockout_assessments is None:
        stockout_assessments = analyze_stockouts(db, today)
    if expiry_analyses is None:
        expiry_analyses = analyze_expiry(db, stockout_assessments, today)

    routes = (
        db.query(TransportationRoute)
        .filter(TransportationRoute.is_active.is_(True))
        .all()
    )
    route_map: dict[tuple[int, int], TransportationRoute] = {
        (r.from_facility_id, r.to_facility_id): r for r in routes
    }

    active_proposals = (
        db.query(TransferProposal)
        .filter(TransferProposal.status.in_(["pending", "approved", "in_transit"]))
        .all()
    )

    # Track already committed outgoing/incoming quantities to prevent conflicting transfers
    committed_out_by_pair: dict[tuple[int, int], int] = {}
    committed_out_by_batch: dict[int, int] = {}
    committed_in_by_pair: dict[tuple[int, int], int] = {}
    existing_keys: set[tuple[int, int, int, int | None]] = set()
    existing_fac_med_keys: set[tuple[int, int, int]] = set()

    for p in active_proposals:
        committed_out_by_pair[(p.from_facility_id, p.medicine_id)] = (
            committed_out_by_pair.get((p.from_facility_id, p.medicine_id), 0) + p.quantity
        )
        if p.batch_id is not None:
            committed_out_by_batch[p.batch_id] = committed_out_by_batch.get(p.batch_id, 0) + p.quantity
        committed_in_by_pair[(p.to_facility_id, p.medicine_id)] = (
            committed_in_by_pair.get((p.to_facility_id, p.medicine_id), 0) + p.quantity
        )
        existing_keys.add((p.from_facility_id, p.to_facility_id, p.medicine_id, p.batch_id))
        existing_fac_med_keys.add((p.from_facility_id, p.to_facility_id, p.medicine_id))

    # Step A: Identify recipients facing predicted shortages
    recipients = [
        a
        for a in stockout_assessments
        if a.risk_level in ("Critical", "High") and a.shortage_quantity > 0
    ]

    # Step B & C: Identify donors with safe transferable surplus
    # Donor reserve = lead_time + 7d operating demand + safety_stock
    donor_surplus_by_pair: dict[tuple[int, int], int] = {}
    assessment_map: dict[tuple[int, int], StockoutAssessment] = {
        (a.facility_id, a.medicine_id): a for a in stockout_assessments
    }

    for a in stockout_assessments:
        donor_reserve = math.ceil(a.forecast_daily_demand * (a.lead_time_days + 7)) + a.safety_stock
        committed_out = committed_out_by_pair.get((a.facility_id, a.medicine_id), 0)
        safe_surplus = max(0, a.usable_quantity - donor_reserve - committed_out)
        if safe_surplus > 0 and a.risk_level in ("Low", "Medium"):
            donor_surplus_by_pair[(a.facility_id, a.medicine_id)] = safe_surplus

    # Index suitable donor batches in FEFO order (earliest expiry first, never expired/unsuitable)
    donor_batches_by_pair: dict[tuple[int, int], list[BatchExpiryAnalysis]] = {}
    for b in expiry_analyses:
        if b.is_suitable_for_transfer and b.days_remaining > 5 and b.available_quantity > 0:
            donor_batches_by_pair.setdefault((b.facility_id, b.medicine_id), []).append(b)
    for k in donor_batches_by_pair:
        donor_batches_by_pair[k].sort(key=lambda x: x.days_remaining)

    opportunities: list[RedistributionOpportunity] = []
    # Mutable working trackers so multi-recipient allocation never over-promises donor stock
    remaining_donor_surplus = dict(donor_surplus_by_pair)
    remaining_batch_qty = {
        b.batch_id: max(0, b.available_quantity - committed_out_by_batch.get(b.batch_id, 0))
        for b in expiry_analyses
    }

    # Step D, E, F: Match donors & recipients, check constraints, rank opportunities
    for rec in recipients:
        already_in = committed_in_by_pair.get((rec.facility_id, rec.medicine_id), 0)
        remaining_need = max(0, rec.shortage_quantity - already_in)
        if remaining_need <= 0:
            continue

        requires_cold_chain = "2°C" in rec.storage_temp or "Cold Chain" in rec.storage_temp

        # Find all potential donors for the same medicine
        candidate_donors = [
            (fac_id, med_id)
            for (fac_id, med_id), surplus in remaining_donor_surplus.items()
            if med_id == rec.medicine_id and fac_id != rec.facility_id and surplus > 0
        ]

        # Sort donors by largest surplus & fastest transit time
        candidate_donors.sort(
            key=lambda key: (
                -remaining_donor_surplus[key],
                route_map.get((key[0], rec.facility_id)).estimated_transit_hours
                if route_map.get((key[0], rec.facility_id))
                else 999.0,
            )
        )

        for donor_fac_id, med_id in candidate_donors:
            if remaining_need <= 0:
                break

            route = route_map.get((donor_fac_id, rec.facility_id))
            if not route:
                continue
            if requires_cold_chain and not route.cold_chain_capable:
                continue

            donor_assess = assessment_map[(donor_fac_id, med_id)]
            donor_surplus_avail = remaining_donor_surplus[(donor_fac_id, med_id)]
            if donor_surplus_avail <= 0:
                continue

            donor_batches = donor_batches_by_pair.get((donor_fac_id, med_id), [])
            for batch in donor_batches:
                if remaining_need <= 0 or donor_surplus_avail <= 0:
                    break

                batch_avail = remaining_batch_qty.get(batch.batch_id, 0)
                if batch_avail <= 0:
                    continue

                # Evaluate expiry & transport constraints
                usable_days_after = round(batch.days_remaining - (route.estimated_transit_hours / 24.0), 1)
                if usable_days_after < 5.0:
                    continue

                # Ensure recipient can consume transferred stock before it expires
                max_recipient_consumable = (
                    math.floor(usable_days_after * rec.forecast_daily_demand)
                    if rec.forecast_daily_demand > 0
                    else min(remaining_need, donor_surplus_avail, batch_avail) if batch.days_remaining > 30 else 0
                )
                transfer_qty = min(
                    remaining_need,
                    donor_surplus_avail,
                    batch_avail,
                    max_recipient_consumable,
                )
                if transfer_qty < 5:
                    continue

                # Priority scoring (urgency + wastage prevented + coverage + transit speed)
                urgency_score = 100.0 if rec.risk_level == "Critical" else 70.0
                wastage_bonus = 25.0 if batch.potential_wastage_units > 0 else (10.0 if batch.days_remaining <= 30 else 0.0)
                coverage_ratio = min(1.0, transfer_qty / max(1, rec.shortage_quantity))
                transit_bonus = max(0.0, 15.0 - route.estimated_transit_hours * 3.0)
                priority_score = round(urgency_score + wastage_bonus + coverage_ratio * 20.0 + transit_bonus, 1)

                # Calculate risk reduction preview
                days_before = rec.days_until_stockout
                days_after = (
                    round((rec.usable_quantity + transfer_qty) / rec.forecast_daily_demand, 1)
                    if rec.forecast_daily_demand > 0
                    else 999.0
                )
                new_risk = (
                    "Low"
                    if days_after > rec.lead_time_days + 12 and (rec.usable_quantity + transfer_qty) >= rec.min_stock_level
                    else ("Medium" if days_after > rec.lead_time_days + 4 else "High")
                )
                risk_reduction = (
                    f"Increases {rec.facility_code} {rec.medicine_code} coverage from {days_before}d to {days_after}d "
                    f"({rec.risk_level} -> {new_risk})."
                )

                wastage_note = (
                    f" Salvages {min(transfer_qty, batch.potential_wastage_units)} near-expiry units."
                    if batch.potential_wastage_units > 0
                    else ""
                )
                reason = (
                    f"{rec.facility_code} faces {rec.risk_level.lower()} stockout ({rec.usable_quantity} {rec.unit}, "
                    f"{days_before}d left vs {rec.lead_time_days}d supplier lead). "
                    f"{donor_assess.facility_code} holds {donor_assess.usable_quantity} {rec.unit} "
                    f"({donor_surplus_avail} transferable above reserve).{wastage_note}"
                )

                already_prop = (
                    (donor_fac_id, rec.facility_id, med_id, batch.batch_id) in existing_keys
                    or (donor_fac_id, rec.facility_id, med_id) in existing_fac_med_keys
                )

                opportunities.append(
                    RedistributionOpportunity(
                        from_facility_id=donor_fac_id,
                        from_facility_code=donor_assess.facility_code,
                        from_facility_name=donor_assess.facility_name,
                        to_facility_id=rec.facility_id,
                        to_facility_code=rec.facility_code,
                        to_facility_name=rec.facility_name,
                        medicine_id=med_id,
                        medicine_code=rec.medicine_code,
                        medicine_name=rec.medicine_name,
                        unit=rec.unit,
                        batch_id=batch.batch_id,
                        batch_code=batch.batch_code,
                        batch_expiry_date=batch.expiry_date,
                        batch_days_remaining=batch.days_remaining,
                        recommended_quantity=transfer_qty,
                        donor_available_stock=donor_assess.usable_quantity,
                        donor_safety_stock=donor_assess.safety_stock,
                        donor_max_transferable=donor_surplus_avail,
                        recipient_available_stock=rec.usable_quantity,
                        recipient_shortage_qty=rec.shortage_quantity,
                        recipient_risk_level=rec.risk_level,
                        route_code=route.route_code,
                        transport_mode=route.transport_mode,
                        estimated_transit_hours=route.estimated_transit_hours,
                        usable_days_after_delivery=usable_days_after,
                        priority_score=priority_score,
                        reason=reason,
                        risk_reduction_summary=risk_reduction,
                        already_proposed=already_prop,
                    )
                )

                # Deduct from working trackers
                remaining_need -= transfer_qty
                donor_surplus_avail -= transfer_qty
                remaining_donor_surplus[(donor_fac_id, med_id)] = donor_surplus_avail
                remaining_batch_qty[batch.batch_id] = batch_avail - transfer_qty
                # Prefer one clean proposal per donor-recipient-medicine unless batch was too small
                if transfer_qty >= rec.min_stock_level * 0.8 or remaining_need <= 5:
                    break

    opportunities.sort(key=lambda o: (-o.priority_score, o.estimated_transit_hours))
    return opportunities


def sync_transfer_proposals(db: Session, ref_date: date | None = None) -> list[TransferProposal]:
    """
    Generate and persist non-duplicate TransferProposal rows from live redistribution opportunities.
    """
    opportunities = evaluate_redistribution_opportunities(db, ref_date=ref_date)
    existing_count = db.query(TransferProposal).count()
    created: list[TransferProposal] = []

    for opp in opportunities:
        if opp.already_proposed:
            continue
        # Ensure we don't duplicate within this same sync batch
        dup = (
            db.query(TransferProposal)
            .filter(
                TransferProposal.from_facility_id == opp.from_facility_id,
                TransferProposal.to_facility_id == opp.to_facility_id,
                TransferProposal.medicine_id == opp.medicine_id,
                TransferProposal.status.in_(["pending", "approved", "in_transit"]),
            )
            .first()
        )
        if dup:
            continue

        existing_count += 1
        tp = TransferProposal(
            proposal_code=f"TRF-2026-{existing_count:03d}",
            from_facility_id=opp.from_facility_id,
            to_facility_id=opp.to_facility_id,
            medicine_id=opp.medicine_id,
            batch_id=opp.batch_id,
            quantity=opp.recommended_quantity,
            status="pending",
            reason=opp.reason[:255],
            risk_reduction_summary=opp.risk_reduction_summary[:255],
            priority_score=opp.priority_score,
            estimated_transit_hours=opp.estimated_transit_hours,
        )
        db.add(tp)
        created.append(tp)

    if created:
        db.commit()
        for tp in created:
            db.refresh(tp)

    return (
        db.query(TransferProposal)
        .options(
            joinedload(TransferProposal.from_facility),
            joinedload(TransferProposal.to_facility),
            joinedload(TransferProposal.medicine),
            joinedload(TransferProposal.batch),
        )
        .order_by(TransferProposal.priority_score.desc(), TransferProposal.created_at.desc())
        .all()
    )
