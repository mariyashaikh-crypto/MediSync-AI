from dataclasses import dataclass
from datetime import date, timedelta
import math
from sqlalchemy.orm import Session

from app.models import ProcurementRecord, TransferProposal
from app.services.redistribution_engine import (
    RedistributionOpportunity,
    evaluate_redistribution_opportunities,
)
from app.services.stockout_engine import StockoutAssessment, analyze_stockouts


@dataclass
class ProcurementRecommendation:
    facility_id: int
    facility_code: str
    facility_name: str
    medicine_id: int
    medicine_code: str
    medicine_name: str
    unit: str
    supplier_id: int
    supplier_name: str
    lead_time_days: int
    usable_quantity: int
    forecast_daily_demand: float
    safety_stock: int
    reorder_point: int
    target_stock_level: int
    pending_incoming_orders: int
    approved_incoming_transfers: int
    resolvable_via_redistribution: int
    effective_stock: int
    recommended_purchase_qty: int
    estimated_cost: float
    suggested_procurement_date: str | None
    expected_delivery_date: str | None
    action_status: str  # Urgent Reorder | Reorder Recommended | Covered by Redistribution | Adequate
    explanation: str


def analyze_procurement(
    db: Session,
    stockout_assessments: list[StockoutAssessment] | None = None,
    opportunities: list[RedistributionOpportunity] | None = None,
    ref_date: date | None = None,
) -> list[ProcurementRecommendation]:
    """
    Intelligent Procurement Planning Engine.
    Calculates net procurement needs accounting for current usable stock,
    forecast demand, safety stock, supplier lead time, active incoming orders,
    approved incoming transfers, and safe redistribution capacity.
    Prevents double counting and avoids unnecessary procurement when redistribution suffices.
    """
    today = ref_date or date.today()
    if stockout_assessments is None:
        stockout_assessments = analyze_stockouts(db, today)
    if opportunities is None:
        opportunities = evaluate_redistribution_opportunities(db, stockout_assessments, ref_date=today)

    # 1. Active incoming purchase orders (ordered or in_transit only — never double-count 'recommended' or 'received')
    active_orders = (
        db.query(ProcurementRecord)
        .filter(ProcurementRecord.status.in_(["ordered", "in_transit"]))
        .all()
    )
    incoming_orders_map: dict[tuple[int, int], int] = {}
    for po in active_orders:
        key = (po.facility_id, po.medicine_id)
        incoming_orders_map[key] = incoming_orders_map.get(key, 0) + po.requested_quantity

    # 2. Approved / in-transit incoming transfers (already committed, not yet received into batch stock)
    approved_transfers = (
        db.query(TransferProposal)
        .filter(TransferProposal.status.in_(["approved", "in_transit"]))
        .all()
    )
    approved_in_map: dict[tuple[int, int], int] = {}
    for tp in approved_transfers:
        key = (tp.to_facility_id, tp.medicine_id)
        approved_in_map[key] = approved_in_map.get(key, 0) + tp.quantity

    # 3. Safe pending/proposed redistribution capacity (including pending proposals + unproposed opportunities)
    pending_transfers = (
        db.query(TransferProposal)
        .filter(TransferProposal.status == "pending")
        .all()
    )
    pending_in_map: dict[tuple[int, int], int] = {}
    active_route_keys: set[tuple[int, int, int]] = set()
    for tp in pending_transfers:
        key = (tp.to_facility_id, tp.medicine_id)
        pending_in_map[key] = pending_in_map.get(key, 0) + tp.quantity
        active_route_keys.add((tp.from_facility_id, tp.to_facility_id, tp.medicine_id))
    for tp in approved_transfers:
        active_route_keys.add((tp.from_facility_id, tp.to_facility_id, tp.medicine_id))

    unproposed_in_map: dict[tuple[int, int], int] = {}
    for opp in opportunities:
        route_key = (opp.from_facility_id, opp.to_facility_id, opp.medicine_id)
        if not opp.already_proposed and route_key not in active_route_keys:
            key = (opp.to_facility_id, opp.medicine_id)
            unproposed_in_map[key] = unproposed_in_map.get(key, 0) + opp.recommended_quantity

    recommendations: list[ProcurementRecommendation] = []

    for a in stockout_assessments:
        key = (a.facility_id, a.medicine_id)
        pending_orders = incoming_orders_map.get(key, 0)
        approved_transfers_qty = approved_in_map.get(key, 0)
        resolvable_transfer_qty = pending_in_map.get(key, 0) + unproposed_in_map.get(key, 0)

        # Reorder point = demand during lead time + safety stock
        reorder_point = math.ceil(a.forecast_daily_demand * a.lead_time_days) + a.safety_stock
        # Target stock = lead time + 14-day review cycle + safety stock
        target_stock = math.ceil(a.forecast_daily_demand * (a.lead_time_days + 14)) + a.safety_stock

        effective_stock = a.usable_quantity + pending_orders + approved_transfers_qty
        post_redistribution_stock = effective_stock + resolvable_transfer_qty

        net_before_transfer = max(0, target_stock - effective_stock)
        net_after_transfer = max(0, target_stock - post_redistribution_stock)

        if effective_stock > reorder_point and a.risk_level == "Low":
            status = "Adequate"
            rec_qty = 0
            proc_date = None
            exp_delivery = None
            explanation = (
                f"Effective stock ({effective_stock} {a.unit}) exceeds reorder point ({reorder_point} {a.unit}). "
                f"No purchase required."
            )
        elif resolvable_transfer_qty > 0 and post_redistribution_stock > reorder_point:
            status = "Covered by Redistribution"
            rec_qty = 0
            proc_date = None
            exp_delivery = None
            explanation = (
                f"Procurement avoided: current stock ({a.usable_quantity}) + active pipeline ({pending_orders + approved_transfers_qty}) "
                f"+ safe inter-facility redistribution ({resolvable_transfer_qty} {a.unit}) reaches {post_redistribution_stock} {a.unit}, "
                f"exceeding reorder point ({reorder_point} {a.unit})."
            )
        else:
            rec_qty = net_after_transfer
            if rec_qty <= 0:
                status = "Adequate"
                proc_date = None
                exp_delivery = None
                explanation = (
                    f"Pipeline orders ({pending_orders}) and transfers ({approved_transfers_qty + resolvable_transfer_qty}) "
                    f"satisfy target stock ({target_stock} {a.unit})."
                )
            else:
                urgent = a.stockout_before_replenishment or effective_stock <= a.safety_stock
                status = "Urgent Reorder" if urgent else "Reorder Recommended"
                days_buffer = max(0, int(math.floor(a.days_until_stockout - a.lead_time_days - 2)))
                sug_date = today if urgent else (today + timedelta(days=days_buffer))
                proc_date = sug_date.isoformat()
                exp_delivery = (sug_date + timedelta(days=a.lead_time_days)).isoformat()

                transfer_note = (
                    f" After accounting for {resolvable_transfer_qty} transferable units, "
                    if resolvable_transfer_qty > 0
                    else " "
                )
                pipeline_note = (
                    f" (includes {pending_orders} ordered + {approved_transfers_qty} approved incoming transfers)"
                    if (pending_orders + approved_transfers_qty) > 0
                    else ""
                )
                explanation = (
                    f"Effective stock is {effective_stock} {a.unit}{pipeline_note} vs reorder point {reorder_point} {a.unit}."
                    f"{transfer_note}Recommend ordering {rec_qty} {a.unit} from {a.supplier_name} "
                    f"({a.lead_time_days}d lead time) by {proc_date} to restore 14-day cycle + safety coverage ({target_stock} {a.unit})."
                )

        recommendations.append(
            ProcurementRecommendation(
                facility_id=a.facility_id,
                facility_code=a.facility_code,
                facility_name=a.facility_name,
                medicine_id=a.medicine_id,
                medicine_code=a.medicine_code,
                medicine_name=a.medicine_name,
                unit=a.unit,
                supplier_id=a.supplier_id,
                supplier_name=a.supplier_name,
                lead_time_days=a.lead_time_days,
                usable_quantity=a.usable_quantity,
                forecast_daily_demand=a.forecast_daily_demand,
                safety_stock=a.safety_stock,
                reorder_point=reorder_point,
                target_stock_level=target_stock,
                pending_incoming_orders=pending_orders,
                approved_incoming_transfers=approved_transfers_qty,
                resolvable_via_redistribution=resolvable_transfer_qty,
                effective_stock=effective_stock,
                recommended_purchase_qty=rec_qty,
                estimated_cost=round(rec_qty * a.unit_cost, 2),
                suggested_procurement_date=proc_date,
                expected_delivery_date=exp_delivery,
                action_status=status,
                explanation=explanation,
            )
        )

    order_rank = {
        "Urgent Reorder": 0,
        "Reorder Recommended": 1,
        "Covered by Redistribution": 2,
        "Adequate": 3,
    }
    recommendations.sort(key=lambda r: (order_rank[r.action_status], -r.recommended_purchase_qty))
    return recommendations
