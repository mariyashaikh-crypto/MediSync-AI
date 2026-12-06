from datetime import date, timedelta
import pandas as pd
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import (
    HealthcareFacility,
    HistoricalConsumption,
    InventoryBatch,
    Medicine,
    ProcurementRecord,
    TransferProposal,
)
from app.schemas import (
    AlertItem,
    CategoryDistributionPoint,
    ConsumptionTrendPoint,
    DashboardOverviewOut,
    FacilityDistributionPoint,
    RecommendedActionItem,
    StockRiskSlice,
)
from app.services.expiry_engine import analyze_expiry
from app.services.procurement_engine import analyze_procurement
from app.services.redistribution_engine import evaluate_redistribution_opportunities
from app.services.stockout_engine import analyze_stockouts

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/overview", response_model=DashboardOverviewOut)
def get_dashboard_overview(db: Session = Depends(get_db)):
    today = date.today()
    facilities = db.query(HealthcareFacility).all()
    medicines = db.query(Medicine).all()
    batches = (
        db.query(InventoryBatch)
        .options(
            joinedload(InventoryBatch.facility),
            joinedload(InventoryBatch.medicine),
        )
        .all()
    )
    proposals = (
        db.query(TransferProposal)
        .options(
            joinedload(TransferProposal.from_facility),
            joinedload(TransferProposal.to_facility),
            joinedload(TransferProposal.medicine),
        )
        .all()
    )
    procurements = db.query(ProcurementRecord).all()

    # Run Phase 2 engines for consistent network-wide intelligence metrics
    stockouts = analyze_stockouts(db, today)
    expiry_items = analyze_expiry(db, stockouts, today)
    opportunities = evaluate_redistribution_opportunities(db, stockouts, expiry_items, today)
    proc_recs = analyze_procurement(db, stockouts, opportunities, today)

    total_available_stock = sum(b.available_quantity for b in batches if b.expiry_date > today)
    critical_stockouts = [s for s in stockouts if s.risk_level == "Critical"]
    near_expiry_items = [
        e for e in expiry_items if e.days_remaining <= 60 and e.available_quantity > 0
    ]
    pending_proposals = [p for p in proposals if p.status == "pending"]
    procurement_reqs = [
        r for r in proc_recs if r.action_status in ("Urgent Reorder", "Reorder Recommended")
    ]

    risk_counts = {"Critical": 0, "High": 0, "Medium": 0, "Low": 0}
    for s in stockouts:
        risk_counts[s.risk_level] = risk_counts.get(s.risk_level, 0) + 1

    # Consumption trends (last 14 days aggregated via Pandas)
    since_date = today - timedelta(days=13)
    consumption_rows = (
        db.query(HistoricalConsumption)
        .filter(HistoricalConsumption.consumption_date >= since_date)
        .all()
    )
    consumption_trends: list[ConsumptionTrendPoint] = []
    if consumption_rows:
        df = pd.DataFrame(
            [
                {"date": r.consumption_date.isoformat(), "qty": r.quantity_consumed}
                for r in consumption_rows
            ]
        )
        grouped = df.groupby("date", as_index=False).agg(
            total_consumed=("qty", "sum"),
            avg_consumed=("qty", "mean"),
        )
        for _, row in grouped.sort_values("date").iterrows():
            consumption_trends.append(
                ConsumptionTrendPoint(
                    date=row["date"],
                    total_consumed=int(row["total_consumed"]),
                    avg_consumed=round(float(row["avg_consumed"]), 2),
                )
            )

    # Facility distribution
    fac_dist: list[FacilityDistributionPoint] = []
    for fac in facilities:
        fac_batches = [b for b in batches if b.facility_id == fac.id and b.expiry_date > today]
        crit_cnt = sum(1 for s in critical_stockouts if s.facility_id == fac.id)
        exp_cnt = sum(1 for e in near_expiry_items if e.facility_id == fac.id)
        fac_dist.append(
            FacilityDistributionPoint(
                facility_code=fac.facility_code,
                facility_name=fac.name.split(" - ")[0],
                total_stock=sum(b.available_quantity for b in fac_batches),
                critical_batches=crit_cnt,
                near_expiry_batches=exp_cnt,
            )
        )

    # Category distribution
    cat_map: dict[str, dict] = {}
    for m in medicines:
        cat_map.setdefault(m.category, {"total_stock": 0, "meds": set()})
        cat_map[m.category]["meds"].add(m.id)
    for b in batches:
        if b.medicine and b.expiry_date > today:
            cat_map.setdefault(b.medicine.category, {"total_stock": 0, "meds": set()})
            cat_map[b.medicine.category]["total_stock"] += b.available_quantity

    cat_dist = [
        CategoryDistributionPoint(
            category=cat,
            total_stock=vals["total_stock"],
            medicine_count=len(vals["meds"]),
        )
        for cat, vals in sorted(cat_map.items(), key=lambda x: x[1]["total_stock"], reverse=True)
    ]

    stock_risk_breakdown = [
        StockRiskSlice(status="Critical", count=risk_counts["Critical"], color="#dc2626"),
        StockRiskSlice(status="High Risk", count=risk_counts["High"], color="#f59e0b"),
        StockRiskSlice(status="Medium Risk", count=risk_counts["Medium"], color="#0d9488"),
        StockRiskSlice(status="Low Risk", count=risk_counts["Low"], color="#1e3a8a"),
    ]

    # Recent alerts powered by Stockout & Expiry engines
    recent_alerts: list[AlertItem] = []
    for idx, s in enumerate(critical_stockouts[:4]):
        recent_alerts.append(
            AlertItem(
                id=f"alert-crit-{idx}",
                severity="critical",
                category="Predictive Stockout",
                title=f"Critical Risk: {s.medicine_name}",
                description=f"{s.usable_quantity} {s.unit} usable ({s.days_until_stockout}d left vs {s.lead_time_days}d lead time).",
                facility_name=s.facility_name,
                medicine_name=s.medicine_name,
            )
        )
    for idx, e in enumerate(near_expiry_items[:3]):
        recent_alerts.append(
            AlertItem(
                id=f"alert-exp-{idx}",
                severity="warning" if e.days_remaining > 0 else "critical",
                category="Expiry Risk",
                title=f"{e.expiry_category}: {e.batch_code}",
                description=(
                    f"{e.available_quantity} {e.unit} expired; quarantine required."
                    if e.days_remaining <= 0
                    else f"{e.available_quantity} {e.unit} expire in {e.days_remaining}d ({e.potential_wastage_units} at wastage risk)."
                ),
                facility_name=e.facility_name,
                medicine_name=e.medicine_name,
            )
        )

    # Recommended actions powered by Redistribution & Procurement engines
    recommended_actions: list[RecommendedActionItem] = []
    for idx, p in enumerate(pending_proposals[:3]):
        recommended_actions.append(
            RecommendedActionItem(
                id=f"act-trf-{idx}",
                action_type="redistribution",
                priority="high",
                title=f"Review Transfer {p.proposal_code}: {p.quantity} units of {p.medicine.name if p.medicine else ''}",
                summary=p.risk_reduction_summary or f"{p.from_facility.name if p.from_facility else ''} → {p.to_facility.name if p.to_facility else ''}",
                target_page="redistribution",
            )
        )
    for idx, pr in enumerate(procurement_reqs[:2]):
        recommended_actions.append(
            RecommendedActionItem(
                id=f"act-po-{idx}",
                action_type="procurement",
                priority="high" if pr.action_status == "Urgent Reorder" else "medium",
                title=f"{pr.action_status}: {pr.recommended_purchase_qty} {pr.unit} of {pr.medicine_code}",
                summary=f"{pr.facility_code} via {pr.supplier_name} ({pr.lead_time_days}d lead)",
                target_page="procurement",
            )
        )

    return DashboardOverviewOut(
        total_facilities=len(facilities),
        total_medicine_types=len(medicines),
        total_available_stock=total_available_stock,
        critical_stock_alerts=len(critical_stockouts),
        near_expiry_medicines=len(near_expiry_items),
        pending_redistribution_proposals=len(pending_proposals),
        procurement_requirements=len(procurement_reqs) + sum(1 for r in procurements if r.status == "ordered"),
        consumption_trends=consumption_trends,
        facility_distribution=fac_dist,
        category_distribution=cat_dist,
        stock_risk_breakdown=stock_risk_breakdown,
        recent_alerts=recent_alerts,
        recommended_actions=recommended_actions,
    )
