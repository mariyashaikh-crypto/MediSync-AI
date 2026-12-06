from dataclasses import dataclass
from datetime import date
from sqlalchemy.orm import Session, joinedload

from app.models import InventoryBatch
from app.services.stockout_engine import StockoutAssessment, analyze_stockouts


@dataclass
class BatchExpiryAnalysis:
    batch_id: int
    batch_code: str
    facility_id: int
    facility_code: str
    facility_name: str
    medicine_id: int
    medicine_code: str
    medicine_name: str
    category: str
    unit: str
    available_quantity: int
    expiry_date: str
    days_remaining: int
    expiry_category: str  # Expired | Critical (<=30d) | Near Expiry (31-60d) | Watchlist (61-90d) | Healthy (>90d)
    fefo_rank: int
    forecast_daily_demand: float
    expected_consumption_before_expiry: float
    potential_wastage_units: int
    potential_wastage_value: float
    likely_to_expire_before_consumption: bool
    is_suitable_for_transfer: bool
    unsuitability_reason: str | None
    recommended_action: str


def analyze_expiry(
    db: Session,
    stockout_assessments: list[StockoutAssessment] | None = None,
    ref_date: date | None = None,
) -> list[BatchExpiryAnalysis]:
    """
    Medicine Expiry Intelligence Engine.
    Evaluates batch shelf-life, FEFO consumption sequence, expected consumption
    before expiry, wastage risk, and suitability for inter-facility redistribution.
    """
    today = ref_date or date.today()
    if stockout_assessments is None:
        stockout_assessments = analyze_stockouts(db, today)

    demand_map = {
        (a.facility_id, a.medicine_id): a.forecast_daily_demand
        for a in stockout_assessments
    }

    batches = (
        db.query(InventoryBatch)
        .options(
            joinedload(InventoryBatch.facility),
            joinedload(InventoryBatch.medicine),
        )
        .filter(InventoryBatch.available_quantity > 0)
        .order_by(InventoryBatch.expiry_date.asc(), InventoryBatch.id.asc())
        .all()
    )

    # Group batches by (facility_id, medicine_id) in FEFO order (expiry_date ASC)
    grouped: dict[tuple[int, int], list[InventoryBatch]] = {}
    for b in batches:
        grouped.setdefault((b.facility_id, b.medicine_id), []).append(b)

    results: list[BatchExpiryAnalysis] = []

    for (fac_id, med_id), pair_batches in grouped.items():
        daily_demand = demand_map.get(
            (fac_id, med_id),
            pair_batches[0].daily_consumption if pair_batches else 1.0,
        )

        # FEFO queue: expired batches cannot be dispensed; usable batches are consumed earliest-expiry first
        cumulative_days_consumed = 0.0
        usable_rank = 0

        for b in pair_batches:
            days_rem = (b.expiry_date - today).days

            if days_rem <= 0:
                category = "Expired"
                fefo_rank = 0
                expected_consumed = 0.0
                wastage_units = b.available_quantity
                wastage_value = round(wastage_units * b.unit_cost, 2)
                likely_waste = True
                suitable = False
                unsuitable_reason = f"Batch expired {abs(days_rem)} day(s) ago; blocked from dispensing & transfer."
                action = "Quarantine and dispose immediately per pharmacy compliance protocol; never redistribute."
            else:
                usable_rank += 1
                fefo_rank = usable_rank

                if days_rem <= 30:
                    category = "Critical (<=30d)"
                elif days_rem <= 60:
                    category = "Near Expiry (31-60d)"
                elif days_rem <= 90:
                    category = "Watchlist (61-90d)"
                else:
                    category = "Healthy (>90d)"

                # Effective remaining days for this batch after earlier-expiring FEFO batches are depleted
                effective_window = max(0.0, float(days_rem) - cumulative_days_consumed)
                expected_consumed = min(
                    float(b.available_quantity),
                    round(effective_window * daily_demand, 1),
                )
                days_to_deplete = (b.available_quantity / daily_demand) if daily_demand > 0 else 999.0
                cumulative_days_consumed += days_to_deplete

                wastage_units = max(0, int(round(b.available_quantity - expected_consumed)))
                wastage_value = round(wastage_units * b.unit_cost, 2)
                likely_waste = wastage_units > 0

                if days_rem <= 5:
                    suitable = False
                    unsuitable_reason = (
                        f"Only {days_rem} day(s) shelf-life remaining; insufficient usability window after transport."
                    )
                else:
                    suitable = True
                    unsuitable_reason = None

                if likely_waste and days_rem <= 60:
                    action = (
                        f"Wastage alert (~{wastage_units} {b.medicine.unit} / ${wastage_value:.2f} at risk). "
                        f"Enforce FEFO Rank #{fefo_rank}, redistribute excess if deficit exists, and defer new procurement."
                    )
                elif days_rem <= 30:
                    action = (
                        f"Prioritize FEFO Rank #{fefo_rank} dispensing immediately; full consumption projected before expiry."
                    )
                elif days_rem <= 60:
                    action = (
                        f"Monitor closely under FEFO Rank #{fefo_rank}; avoid over-ordering until batch clears."
                    )
                else:
                    action = f"Healthy shelf-life ({days_rem}d); maintain FEFO Rank #{fefo_rank} rotation."

            results.append(
                BatchExpiryAnalysis(
                    batch_id=b.id,
                    batch_code=b.batch_code,
                    facility_id=b.facility_id,
                    facility_code=b.facility.facility_code if b.facility else "",
                    facility_name=b.facility.name if b.facility else "",
                    medicine_id=b.medicine_id,
                    medicine_code=b.medicine.medicine_code if b.medicine else "",
                    medicine_name=b.medicine.name if b.medicine else "",
                    category=b.medicine.category if b.medicine else "",
                    unit=b.medicine.unit if b.medicine else "units",
                    available_quantity=b.available_quantity,
                    expiry_date=b.expiry_date.isoformat(),
                    days_remaining=days_rem,
                    expiry_category=category,
                    fefo_rank=fefo_rank,
                    forecast_daily_demand=round(daily_demand, 2),
                    expected_consumption_before_expiry=expected_consumed,
                    potential_wastage_units=wastage_units,
                    potential_wastage_value=wastage_value,
                    likely_to_expire_before_consumption=likely_waste,
                    is_suitable_for_transfer=suitable,
                    unsuitability_reason=unsuitable_reason,
                    recommended_action=action,
                )
            )

    results.sort(key=lambda r: (r.days_remaining, -r.potential_wastage_units))
    return results
