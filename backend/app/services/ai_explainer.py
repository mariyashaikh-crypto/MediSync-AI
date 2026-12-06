from dataclasses import dataclass
from datetime import date
from sqlalchemy.orm import Session

from app.services.expiry_engine import BatchExpiryAnalysis, analyze_expiry
from app.services.procurement_engine import ProcurementRecommendation, analyze_procurement
from app.services.redistribution_engine import (
    RedistributionOpportunity,
    evaluate_redistribution_opportunities,
)
from app.services.stockout_engine import StockoutAssessment, analyze_stockouts


@dataclass
class AIInsight:
    id: str
    insight_type: str  # stockout | expiry | redistribution | procurement
    severity: str  # Critical | High | Medium | Info
    title: str
    what_is_happening: str
    medicine_affected: str
    facility_affected: str
    why_occurring: str
    supporting_data: list[str]
    recommended_action: str
    expected_benefit: str
    assumptions_and_limitations: str


def generate_ai_insights(
    db: Session,
    stockouts: list[StockoutAssessment] | None = None,
    expiry_items: list[BatchExpiryAnalysis] | None = None,
    opportunities: list[RedistributionOpportunity] | None = None,
    procurements: list[ProcurementRecommendation] | None = None,
    ref_date: date | None = None,
) -> list[AIInsight]:
    """
    AI Decision Intelligence Explainer.
    Converts deterministic algorithm outputs into structured, auditable,
    human-readable explanations citing exact database calculations.
    """
    today = ref_date or date.today()
    if stockouts is None:
        stockouts = analyze_stockouts(db, today)
    if expiry_items is None:
        expiry_items = analyze_expiry(db, stockouts, today)
    if opportunities is None:
        opportunities = evaluate_redistribution_opportunities(db, stockouts, expiry_items, today)
    if procurements is None:
        procurements = analyze_procurement(db, stockouts, opportunities, today)

    insights: list[AIInsight] = []

    # 1. Critical & High Stockout Insights (prioritizing shortages before replenishment)
    opp_by_recipient: dict[tuple[int, int], list[RedistributionOpportunity]] = {}
    for opp in opportunities:
        opp_by_recipient.setdefault((opp.to_facility_id, opp.medicine_id), []).append(opp)

    for s in [x for x in stockouts if x.risk_level in ("Critical", "High")][:6]:
        matching_opps = opp_by_recipient.get((s.facility_id, s.medicine_id), [])
        if matching_opps:
            top_opp = matching_opps[0]
            action_txt = (
                f"Execute inter-facility transfer of {top_opp.recommended_quantity} {s.unit} from "
                f"{top_opp.from_facility_code} (Batch {top_opp.batch_code}, {top_opp.estimated_transit_hours}h transit) "
                f"instead of waiting {s.lead_time_days}d for external procurement."
            )
            benefit_txt = top_opp.risk_reduction_summary
        else:
            action_txt = (
                f"Initiate supplier purchase order for {s.shortage_quantity} {s.unit} via {s.supplier_name} "
                f"({s.lead_time_days}d lead time)."
            )
            benefit_txt = (
                f"Restores stock above safety level ({s.safety_stock} {s.unit}) and prevents prolonged service disruption."
            )

        lead_clause = (
            f"Projected stockout ({s.days_until_stockout}d) occurs BEFORE supplier lead time ({s.lead_time_days}d)."
            if s.stockout_before_replenishment
            else f"Current stock ({s.usable_quantity} {s.unit}) is below minimum threshold ({s.min_stock_level} {s.unit})."
        )

        insights.append(
            AIInsight(
                id=f"insight-stockout-{s.facility_code}-{s.medicine_code}",
                insight_type="stockout",
                severity=s.risk_level,
                title=f"{s.risk_level} Stockout Risk: {s.medicine_code} at {s.facility_code}",
                what_is_happening=(
                    f"{s.facility_name} holds only {s.usable_quantity} usable {s.unit} of {s.medicine_name}, "
                    f"leaving {s.days_until_stockout} days of supply."
                ),
                medicine_affected=f"{s.medicine_code} — {s.medicine_name}",
                facility_affected=f"{s.facility_code} — {s.facility_name}",
                why_occurring=(
                    f"{lead_clause} Demand is {s.trend_direction} at {s.forecast_daily_demand}/day "
                    f"(7d rolling avg {s.rolling_7d_avg}/day, 14d avg {s.rolling_14d_avg}/day)."
                ),
                supporting_data=[
                    f"Usable stock: {s.usable_quantity} {s.unit} (expired excluded: {s.expired_quantity})",
                    f"Forecast demand: {s.forecast_daily_demand}/day ({s.forecast_method})",
                    f"Safety stock: {s.safety_stock} {s.unit} | Min level: {s.min_stock_level} {s.unit}",
                    f"Supplier lead time: {s.lead_time_days} days | Predicted stockout: {s.predicted_stockout_date or 'N/A'}",
                ],
                recommended_action=action_txt,
                expected_benefit=benefit_txt,
                assumptions_and_limitations=(
                    "Assumes consumption continues along the 14-day trend-adjusted rolling rate and excludes unrecorded emergency surges."
                ),
            )
        )

    # 2. Expiry & Wastage Insights
    wastage_batches = [
        e for e in expiry_items
        if e.potential_wastage_units > 0 and (e.days_remaining <= 60)
    ]
    for e in wastage_batches[:4]:
        sev = "Critical" if e.days_remaining <= 0 or e.days_remaining <= 20 else "High"
        insights.append(
            AIInsight(
                id=f"insight-expiry-{e.batch_code}",
                insight_type="expiry",
                severity=sev,
                title=(
                    f"Expired Quarantine: {e.batch_code}"
                    if e.days_remaining <= 0
                    else f"Expiry Wastage Risk: {e.batch_code} ({e.days_remaining}d left)"
                ),
                what_is_happening=(
                    f"Batch {e.batch_code} ({e.available_quantity} {e.unit} of {e.medicine_name}) at {e.facility_name} "
                    + (
                        f"expired {abs(e.days_remaining)} day(s) ago."
                        if e.days_remaining <= 0
                        else f"expires on {e.expiry_date} ({e.days_remaining} days left), with {e.potential_wastage_units} {e.unit} projected unused."
                    )
                ),
                medicine_affected=f"{e.medicine_code} — {e.medicine_name}",
                facility_affected=f"{e.facility_code} — {e.facility_name}",
                why_occurring=(
                    "Batch has passed its shelf-life and cannot be dispensed or transferred."
                    if e.days_remaining <= 0
                    else f"At {e.forecast_daily_demand}/day local consumption, only {e.expected_consumption_before_expiry} {e.unit} "
                    f"will be consumed before expiry under FEFO Rank #{e.fefo_rank}."
                ),
                supporting_data=[
                    f"Batch quantity: {e.available_quantity} {e.unit} | Expiry: {e.expiry_date}",
                    f"Local forecast demand: {e.forecast_daily_demand}/day",
                    f"Expected consumption before expiry: {e.expected_consumption_before_expiry} {e.unit}",
                    f"Potential wastage: {e.potential_wastage_units} {e.unit} (${e.potential_wastage_value:.2f})",
                ],
                recommended_action=e.recommended_action,
                expected_benefit=(
                    "Prevents unsafe dispensing and keeps inventory ledger accurate."
                    if e.days_remaining <= 0
                    else f"Avoids up to ${e.potential_wastage_value:.2f} in expiry loss while supplying deficit facilities."
                ),
                assumptions_and_limitations=(
                    "FEFO projection assumes strict earliest-expiry-first dispensing and static daily consumption rate."
                ),
            )
        )

    # 3. Redistribution Insights
    for opp in opportunities[:3]:
        insights.append(
            AIInsight(
                id=f"insight-redist-{opp.from_facility_code}-{opp.to_facility_code}-{opp.medicine_code}",
                insight_type="redistribution",
                severity="High" if opp.recipient_risk_level == "Critical" else "Medium",
                title=f"Transfer Match: {opp.recommended_quantity} {opp.unit} {opp.medicine_code} ({opp.from_facility_code} -> {opp.to_facility_code})",
                what_is_happening=(
                    f"{opp.from_facility_code} holds transferable surplus of {opp.medicine_name} while "
                    f"{opp.to_facility_code} has a {opp.recipient_risk_level.lower()} deficit."
                ),
                medicine_affected=f"{opp.medicine_code} — {opp.medicine_name} (Batch {opp.batch_code})",
                facility_affected=f"{opp.from_facility_code} -> {opp.to_facility_code}",
                why_occurring=opp.reason,
                supporting_data=[
                    f"Donor stock: {opp.donor_available_stock} {opp.unit} (safety stock: {opp.donor_safety_stock}, max transferable: {opp.donor_max_transferable})",
                    f"Recipient stock: {opp.recipient_available_stock} {opp.unit} (shortage target: {opp.recipient_shortage_qty})",
                    f"Route: {opp.route_code} ({opp.transport_mode}, {opp.estimated_transit_hours}h transit)",
                    f"Usable shelf-life after delivery: {opp.usable_days_after_delivery} days",
                ],
                recommended_action=(
                    f"Approve & dispatch {opp.recommended_quantity} {opp.unit} from batch {opp.batch_code} "
                    f"via {opp.transport_mode}."
                ),
                expected_benefit=opp.risk_reduction_summary,
                assumptions_and_limitations=(
                    "Assumes transport lane availability and cold-chain compliance during transit."
                ),
            )
        )

    # 4. Procurement Avoidance & Urgent Order Insights
    for pr in [p for p in procurements if p.action_status in ("Covered by Redistribution", "Urgent Reorder")][:3]:
        is_avoided = pr.action_status == "Covered by Redistribution"
        insights.append(
            AIInsight(
                id=f"insight-proc-{pr.facility_code}-{pr.medicine_code}",
                insight_type="procurement",
                severity="Info" if is_avoided else "High",
                title=(
                    f"Procurement Avoided: {pr.medicine_code} at {pr.facility_code}"
                    if is_avoided
                    else f"Urgent Reorder Needed: {pr.medicine_code} at {pr.facility_code}"
                ),
                what_is_happening=pr.explanation,
                medicine_affected=f"{pr.medicine_code} — {pr.medicine_name}",
                facility_affected=f"{pr.facility_code} — {pr.facility_name}",
                why_occurring=(
                    f"Internal network redistribution ({pr.resolvable_via_redistribution} {pr.unit}) restores effective stock above reorder point ({pr.reorder_point})."
                    if is_avoided
                    else f"Effective stock ({pr.effective_stock} {pr.unit}) is below reorder point ({pr.reorder_point} {pr.unit}) even after redistribution checks."
                ),
                supporting_data=[
                    f"Usable stock: {pr.usable_quantity} | Active POs: {pr.pending_incoming_orders} | Approved transfers: {pr.approved_incoming_transfers}",
                    f"Resolvable via redistribution: {pr.resolvable_via_redistribution} {pr.unit}",
                    f"Reorder point: {pr.reorder_point} | Target stock: {pr.target_stock_level}",
                    f"Recommended order: {pr.recommended_purchase_qty} {pr.unit} (Est. ${pr.estimated_cost:.2f})",
                ],
                recommended_action=(
                    "Execute pending inter-facility transfer proposal and hold external purchase order."
                    if is_avoided
                    else f"Place purchase order for {pr.recommended_purchase_qty} {pr.unit} with {pr.supplier_name} by {pr.suggested_procurement_date}."
                ),
                expected_benefit=(
                    "Eliminates duplicate external spend and reduces expiry risk across the network."
                    if is_avoided
                    else f"Restores 14-day cycle inventory by {pr.expected_delivery_date}."
                ),
                assumptions_and_limitations=(
                    "Assumes supplier lead time remains within contractual SLA and active POs arrive on schedule."
                ),
            )
        )

    sev_order = {"Critical": 0, "High": 1, "Medium": 2, "Info": 3}
    insights.sort(key=lambda i: sev_order.get(i.severity, 9))
    return insights
