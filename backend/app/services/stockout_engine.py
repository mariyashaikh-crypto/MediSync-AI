from dataclasses import dataclass
from datetime import date, timedelta
import math
import numpy as np
from sqlalchemy.orm import Session, joinedload

from app.models import HealthcareFacility, HistoricalConsumption, InventoryBatch, Medicine


@dataclass
class StockoutAssessment:
    facility_id: int
    facility_code: str
    facility_name: str
    medicine_id: int
    medicine_code: str
    medicine_name: str
    category: str
    unit: str
    storage_temp: str
    supplier_id: int
    supplier_name: str
    unit_cost: float
    usable_quantity: int
    expired_quantity: int
    min_stock_level: int
    safety_stock: int
    lead_time_days: int
    overall_avg_daily: float
    rolling_7d_avg: float
    rolling_14d_avg: float
    trend_slope: float
    trend_direction: str
    forecast_daily_demand: float
    forecast_method: str
    days_until_stockout: float
    predicted_stockout_date: str | None
    stockout_before_replenishment: bool
    risk_level: str  # Critical | High | Medium | Low
    target_stock_level: int
    shortage_quantity: int
    explanation: str


def analyze_stockouts(db: Session, ref_date: date | None = None) -> list[StockoutAssessment]:
    """
    Predictive Stockout Intelligence Engine.
    Evaluates usable (non-expired) inventory against historical consumption,
    rolling averages, linear demand trends, safety stock, and supplier lead times.
    """
    today = ref_date or date.today()

    facilities = {f.id: f for f in db.query(HealthcareFacility).all()}
    medicines = {
        m.id: m
        for m in db.query(Medicine).options(joinedload(Medicine.default_supplier)).all()
    }
    batches = (
        db.query(InventoryBatch)
        .options(joinedload(InventoryBatch.supplier))
        .all()
    )
    consumption_rows = (
        db.query(HistoricalConsumption)
        .order_by(HistoricalConsumption.consumption_date.asc())
        .all()
    )

    # Group batches & consumption by (facility_id, medicine_id)
    batches_by_pair: dict[tuple[int, int], list[InventoryBatch]] = {}
    for b in batches:
        batches_by_pair.setdefault((b.facility_id, b.medicine_id), []).append(b)

    hist_by_pair: dict[tuple[int, int], list[HistoricalConsumption]] = {}
    for c in consumption_rows:
        hist_by_pair.setdefault((c.facility_id, c.medicine_id), []).append(c)

    all_pairs = sorted(set(batches_by_pair.keys()) | set(hist_by_pair.keys()))
    assessments: list[StockoutAssessment] = []

    for fac_id, med_id in all_pairs:
        fac = facilities.get(fac_id)
        med = medicines.get(med_id)
        if not fac or not med:
            continue

        pair_batches = batches_by_pair.get((fac_id, med_id), [])
        usable_batches = [b for b in pair_batches if b.expiry_date > today and b.available_quantity > 0]
        expired_batches = [b for b in pair_batches if b.expiry_date <= today and b.available_quantity > 0]

        usable_qty = sum(b.available_quantity for b in usable_batches)
        expired_qty = sum(b.available_quantity for b in expired_batches)

        min_stock = (
            max(b.min_stock_level for b in pair_batches)
            if pair_batches
            else med.default_min_stock
        )
        lead_time = (
            min(b.procurement_lead_time_days for b in pair_batches)
            if pair_batches
            else (med.default_supplier.lead_time_days if med.default_supplier else 5)
        )
        supplier_id = (
            usable_batches[0].supplier_id
            if usable_batches
            else (pair_batches[0].supplier_id if pair_batches else med.default_supplier_id)
        )
        supplier_name = (
            usable_batches[0].supplier.name
            if usable_batches and usable_batches[0].supplier
            else (med.default_supplier.name if med.default_supplier else "Primary Supplier")
        )

        # Historical demand analysis
        hist = hist_by_pair.get((fac_id, med_id), [])
        vals = np.array([h.quantity_consumed for h in hist], dtype=float)

        if len(vals) >= 14:
            overall_avg = float(np.mean(vals))
            rolling_7d = float(np.mean(vals[-7:]))
            rolling_14d = float(np.mean(vals[-14:]))
            prev_7d = float(np.mean(vals[-14:-7]))
            std_dev = float(np.std(vals[-14:], ddof=1))
            x = np.arange(14, dtype=float)
            slope = float(np.polyfit(x, vals[-14:], 1)[0])
            pct_delta = ((rolling_7d - prev_7d) / prev_7d * 100.0) if prev_7d > 0 else 0.0

            if slope > 0.04 or pct_delta > 8.0:
                trend_dir = "increasing"
            elif slope < -0.04 or pct_delta < -8.0:
                trend_dir = "decreasing"
            else:
                trend_dir = "stable"

            # Trend-aware forecast damped within sensible bounds (preserve 0.0 for true zero consumption)
            if rolling_7d <= 0 and slope <= 0:
                forecast_rate = 0.0
            else:
                trend_adj = float(np.clip(slope * 3.0, -0.2 * rolling_7d, 0.35 * rolling_7d))
                forecast_rate = round(max(0.0, rolling_7d + trend_adj), 2)
            forecast_method = "Trend-Aware Rolling Average (14d)"
        elif len(vals) >= 3:
            overall_avg = float(np.mean(vals))
            rolling_7d = float(np.mean(vals[-min(7, len(vals)):]))
            rolling_14d = overall_avg
            std_dev = float(np.std(vals, ddof=1)) if len(vals) > 1 else 0.0
            slope = 0.0
            trend_dir = "stable"
            forecast_rate = round(max(0.0, rolling_7d), 2)
            forecast_method = "Rolling Average"
        else:
            fallback_rate = (
                float(np.mean([b.daily_consumption for b in pair_batches]))
                if pair_batches
                else 0.0
            )
            overall_avg = fallback_rate
            rolling_7d = fallback_rate
            rolling_14d = fallback_rate
            std_dev = fallback_rate * 0.15
            slope = 0.0
            trend_dir = "stable"
            forecast_rate = round(max(0.0, fallback_rate), 2)
            forecast_method = "Batch Consumption Rate (Limited History)"

        # Safety stock: max of 50% min_stock, 95% service-level demand variance over lead time, or 2-day buffer
        stat_safety = math.ceil(1.65 * std_dev * math.sqrt(max(1, lead_time)))
        policy_safety = math.ceil(min_stock * 0.5)
        safety_stock = max(policy_safety, stat_safety, math.ceil(forecast_rate * 2))

        if forecast_rate > 0:
            days_until = round(usable_qty / forecast_rate, 1)
            stockout_date = (
                (today + timedelta(days=int(math.floor(days_until)))).isoformat()
                if days_until < 365
                else None
            )
            before_replenishment = days_until <= float(lead_time)
        else:
            days_until = 0.0 if usable_qty == 0 else 999.0
            stockout_date = today.isoformat() if usable_qty == 0 else None
            before_replenishment = usable_qty == 0

        if usable_qty == 0 or before_replenishment or usable_qty <= safety_stock * 0.5:
            risk_level = "Critical"
        elif days_until <= lead_time + 4 or usable_qty < min_stock:
            risk_level = "High"
        elif days_until <= lead_time + 12 or usable_qty < min_stock * 1.4:
            risk_level = "Medium"
        else:
            risk_level = "Low"

        # Target coverage = lead_time + 7-day operating cycle + safety stock
        target_stock = math.ceil(forecast_rate * (lead_time + 7)) + safety_stock
        shortage_qty = max(0, target_stock - usable_qty) if risk_level in ("Critical", "High") else 0

        if risk_level == "Critical":
            lead_note = (
                f"Stockout expected in {days_until}d, BEFORE supplier replenishment arrives ({lead_time}d lead time)."
                if before_replenishment
                else f"Usable stock ({usable_qty} {med.unit}) is severely below safety stock ({safety_stock} {med.unit})."
            )
        elif risk_level == "High":
            lead_note = f"Usable stock covers {days_until}d vs {lead_time}d supplier lead time and min threshold ({min_stock})."
        elif risk_level == "Medium":
            lead_note = f"Stock ({usable_qty} {med.unit}) is approaching reorder zone ({days_until}d supply)."
        else:
            lead_note = f"Healthy buffer of {days_until}d supply ({usable_qty} {med.unit}) above safety stock ({safety_stock})."

        trend_note = (
            f"Demand trend is {trend_dir} (7d avg {rolling_7d:.2f}/day vs 14d avg {rolling_14d:.2f}/day)."
        )
        explanation = f"{lead_note} {trend_note}"

        assessments.append(
            StockoutAssessment(
                facility_id=fac.id,
                facility_code=fac.facility_code,
                facility_name=fac.name,
                medicine_id=med.id,
                medicine_code=med.medicine_code,
                medicine_name=med.name,
                category=med.category,
                unit=med.unit,
                storage_temp=med.storage_temp,
                supplier_id=supplier_id,
                supplier_name=supplier_name,
                unit_cost=med.unit_cost,
                usable_quantity=usable_qty,
                expired_quantity=expired_qty,
                min_stock_level=min_stock,
                safety_stock=safety_stock,
                lead_time_days=lead_time,
                overall_avg_daily=round(overall_avg, 2),
                rolling_7d_avg=round(rolling_7d, 2),
                rolling_14d_avg=round(rolling_14d, 2),
                trend_slope=round(slope, 3),
                trend_direction=trend_dir,
                forecast_daily_demand=forecast_rate,
                forecast_method=forecast_method,
                days_until_stockout=days_until,
                predicted_stockout_date=stockout_date,
                stockout_before_replenishment=before_replenishment,
                risk_level=risk_level,
                target_stock_level=target_stock,
                shortage_quantity=shortage_qty,
                explanation=explanation,
            )
        )

    severity_rank = {"Critical": 0, "High": 1, "Medium": 2, "Low": 3}
    assessments.sort(key=lambda a: (severity_rank[a.risk_level], a.days_until_stockout))
    return assessments
