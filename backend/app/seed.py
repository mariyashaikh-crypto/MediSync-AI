from datetime import date, timedelta
import numpy as np
import pandas as pd
from sqlalchemy.orm import Session

from app.models import (
    HealthcareFacility,
    HistoricalConsumption,
    InventoryBatch,
    Medicine,
    ProcurementRecord,
    Supplier,
    TransferProposal,
    TransportationRoute,
)


def seed_database(db: Session) -> None:
    """Seed deterministic, realistic healthcare supply-chain sample data if DB is empty."""
    if db.query(HealthcareFacility).count() > 0:
        return

    today = date.today()
    rng = np.random.default_rng(42)

    # 1. Suppliers with distinct lead times
    suppliers = [
        Supplier(
            supplier_code="SUP-01",
            name="Apex BioPharma Distributors",
            contact_email="orders@apexbiopharma.com",
            contact_phone="+1-800-555-0142",
            lead_time_days=4,
            reliability_score=97.5,
            location="Chicago Logistics Hub, IL",
        ),
        Supplier(
            supplier_code="SUP-02",
            name="MedCore ColdChain Supply",
            contact_email="dispatch@medcorecold.com",
            contact_phone="+1-800-555-0198",
            lead_time_days=3,
            reliability_score=98.2,
            location="Newark Pharma Corridor, NJ",
        ),
        Supplier(
            supplier_code="SUP-03",
            name="GlobalCare Generics Corp",
            contact_email="supply@globalcaregen.com",
            contact_phone="+1-800-555-0234",
            lead_time_days=7,
            reliability_score=94.0,
            location="Dallas Distribution Center, TX",
        ),
        Supplier(
            supplier_code="SUP-04",
            name="Vanguard Critical Therapeutics",
            contact_email="urgent@vanguardrx.com",
            contact_phone="+1-800-555-0277",
            lead_time_days=5,
            reliability_score=96.4,
            location="Boston Biotech Park, MA",
        ),
    ]
    db.add_all(suppliers)
    db.flush()

    # 2. Healthcare Facilities (Challenge Scenario: Facility A, B, C)
    facilities = [
        HealthcareFacility(
            facility_code="FAC-A",
            name="Facility A - Metro General Hospital",
            location="450 Civic Center Blvd, Downtown Metro",
            facility_type="Tertiary Care Hospital",
            contact_name="Dr. Elena Vance",
            contact_phone="+1-555-201-4400",
            contact_email="pharmacy.a@medisync-health.org",
            bed_capacity=420,
        ),
        HealthcareFacility(
            facility_code="FAC-B",
            name="Facility B - Northside Community Clinic",
            location="1280 Northgate Ave, Northside District",
            facility_type="Community Health Clinic",
            contact_name="Marcus Sterling, PharmD",
            contact_phone="+1-555-202-8810",
            contact_email="pharmacy.b@medisync-health.org",
            bed_capacity=140,
        ),
        HealthcareFacility(
            facility_code="FAC-C",
            name="Facility C - Harbor Regional Medical Center",
            location="88 Bayfront Parkway, Harbor East",
            facility_type="Regional Medical Center",
            contact_name="Dr. Priya Nair",
            contact_phone="+1-555-203-9120",
            contact_email="pharmacy.c@medisync-health.org",
            bed_capacity=310,
        ),
    ]
    db.add_all(facilities)
    db.flush()

    fac_a, fac_b, fac_c = facilities
    sup_1, sup_2, sup_3, sup_4 = suppliers

    # 3. Medicines (10 types, including Medicine X, Y, Z for challenge scenario)
    medicines_data = [
        Medicine(
            medicine_code="MED-X",
            name="Medicine X (Epinephrine 1mg)",
            generic_name="Epinephrine Injection USP",
            category="Emergency & Critical Care",
            unit="units",
            storage_temp="15°C - 25°C (Protect from Light)",
            default_min_stock=30,
            default_supplier_id=sup_4.id,
            unit_cost=42.50,
        ),
        Medicine(
            medicine_code="MED-Y",
            name="Medicine Y (Insulin Glargine)",
            generic_name="Insulin Glargine 100U/mL",
            category="Endocrinology",
            unit="units",
            storage_temp="2°C - 8°C (Cold Chain)",
            default_min_stock=30,
            default_supplier_id=sup_2.id,
            unit_cost=68.00,
        ),
        Medicine(
            medicine_code="MED-Z",
            name="Medicine Z (Ceftriaxone 1g)",
            generic_name="Ceftriaxone Sodium IV",
            category="Antibiotics",
            unit="units",
            storage_temp="15°C - 25°C (Room Temp)",
            default_min_stock=30,
            default_supplier_id=sup_1.id,
            unit_cost=19.75,
        ),
        Medicine(
            medicine_code="MED-004",
            name="Amoxicillin 500mg Capsules",
            generic_name="Amoxicillin Trihydrate",
            category="Antibiotics",
            unit="boxes",
            storage_temp="15°C - 25°C (Room Temp)",
            default_min_stock=45,
            default_supplier_id=sup_3.id,
            unit_cost=12.40,
        ),
        Medicine(
            medicine_code="MED-005",
            name="Paracetamol 1g IV Infusion",
            generic_name="Acetaminophen Intravenous",
            category="Analgesics",
            unit="vials",
            storage_temp="15°C - 25°C (Room Temp)",
            default_min_stock=60,
            default_supplier_id=sup_3.id,
            unit_cost=8.90,
        ),
        Medicine(
            medicine_code="MED-006",
            name="Enoxaparin 40mg Pre-filled",
            generic_name="Enoxaparin Sodium",
            category="Cardiovascular",
            unit="syringes",
            storage_temp="15°C - 25°C (Room Temp)",
            default_min_stock=35,
            default_supplier_id=sup_1.id,
            unit_cost=26.00,
        ),
        Medicine(
            medicine_code="MED-007",
            name="Albuterol Sulfate Inhaler",
            generic_name="Salbutamol 90mcg HFA",
            category="Respiratory",
            unit="inhalers",
            storage_temp="15°C - 25°C (Room Temp)",
            default_min_stock=40,
            default_supplier_id=sup_1.id,
            unit_cost=22.50,
        ),
        Medicine(
            medicine_code="MED-008",
            name="Normal Saline 0.9% 1000mL",
            generic_name="Sodium Chloride IV Solution",
            category="IV Fluids & Electrolytes",
            unit="bags",
            storage_temp="15°C - 25°C (Room Temp)",
            default_min_stock=100,
            default_supplier_id=sup_3.id,
            unit_cost=4.25,
        ),
        Medicine(
            medicine_code="MED-009",
            name="Vancomycin 1g Lyophilized",
            generic_name="Vancomycin Hydrochloride",
            category="Antibiotics",
            unit="vials",
            storage_temp="2°C - 8°C (Cold Chain)",
            default_min_stock=25,
            default_supplier_id=sup_2.id,
            unit_cost=34.00,
        ),
        Medicine(
            medicine_code="MED-010",
            name="Norepinephrine 4mg/4mL",
            generic_name="Norepinephrine Bitartrate",
            category="Emergency & Critical Care",
            unit="ampoules",
            storage_temp="15°C - 25°C (Protect from Light)",
            default_min_stock=30,
            default_supplier_id=sup_4.id,
            unit_cost=31.20,
        ),
    ]
    db.add_all(medicines_data)
    db.flush()

    med_map = {m.medicine_code: m for m in medicines_data}

    # 4. Inventory Batches
    # Challenge scenario exact totals:
    # Facility A: Med X = 5, Med Y = 80, Med Z = 20
    # Facility B: Med X = 100, Med Y = 10, Med Z = 15
    # Facility C: Med X = 20, Med Y = 15, Med Z = 120
    batches: list[InventoryBatch] = [
        # --- Challenge Scenario Batches ---
        # Facility A
        InventoryBatch(
            batch_code="BAT-A-X01",
            facility_id=fac_a.id,
            medicine_id=med_map["MED-X"].id,
            supplier_id=sup_4.id,
            available_quantity=5,
            min_stock_level=30,
            daily_consumption=3.5,
            expiry_date=today + timedelta(days=140),
            received_date=today - timedelta(days=45),
            procurement_lead_time_days=5,
            unit_cost=42.50,
            notes="Critical shortage at Facility A emergency bay",
        ),
        InventoryBatch(
            batch_code="BAT-A-Y01",
            facility_id=fac_a.id,
            medicine_id=med_map["MED-Y"].id,
            supplier_id=sup_2.id,
            available_quantity=35,
            min_stock_level=20,
            daily_consumption=1.4,
            expiry_date=today + timedelta(days=16),
            received_date=today - timedelta(days=150),
            procurement_lead_time_days=3,
            unit_cost=68.00,
            notes="Near-expiry surplus batch; candidate for FEFO redistribution",
        ),
        InventoryBatch(
            batch_code="BAT-A-Y02",
            facility_id=fac_a.id,
            medicine_id=med_map["MED-Y"].id,
            supplier_id=sup_2.id,
            available_quantity=45,
            min_stock_level=20,
            daily_consumption=1.4,
            expiry_date=today + timedelta(days=210),
            received_date=today - timedelta(days=20),
            procurement_lead_time_days=3,
            unit_cost=68.00,
            notes="Fresh cold-chain reserve stock",
        ),
        InventoryBatch(
            batch_code="BAT-A-Z01",
            facility_id=fac_a.id,
            medicine_id=med_map["MED-Z"].id,
            supplier_id=sup_1.id,
            available_quantity=20,
            min_stock_level=30,
            daily_consumption=2.8,
            expiry_date=today + timedelta(days=95),
            received_date=today - timedelta(days=60),
            procurement_lead_time_days=4,
            unit_cost=19.75,
            notes="Below minimum threshold",
        ),
        # Facility B
        InventoryBatch(
            batch_code="BAT-B-X01",
            facility_id=fac_b.id,
            medicine_id=med_map["MED-X"].id,
            supplier_id=sup_4.id,
            available_quantity=40,
            min_stock_level=20,
            daily_consumption=1.2,
            expiry_date=today + timedelta(days=18),
            received_date=today - timedelta(days=140),
            procurement_lead_time_days=5,
            unit_cost=42.50,
            notes="Near-expiry surplus at Northside Clinic",
        ),
        InventoryBatch(
            batch_code="BAT-B-X02",
            facility_id=fac_b.id,
            medicine_id=med_map["MED-X"].id,
            supplier_id=sup_4.id,
            available_quantity=60,
            min_stock_level=20,
            daily_consumption=1.2,
            expiry_date=today + timedelta(days=190),
            received_date=today - timedelta(days=15),
            procurement_lead_time_days=5,
            unit_cost=42.50,
            notes="Surplus reserve stock available for transfer",
        ),
        InventoryBatch(
            batch_code="BAT-B-Y01",
            facility_id=fac_b.id,
            medicine_id=med_map["MED-Y"].id,
            supplier_id=sup_2.id,
            available_quantity=10,
            min_stock_level=30,
            daily_consumption=3.0,
            expiry_date=today + timedelta(days=110),
            received_date=today - timedelta(days=40),
            procurement_lead_time_days=3,
            unit_cost=68.00,
            notes="Low insulin inventory",
        ),
        InventoryBatch(
            batch_code="BAT-B-Z01",
            facility_id=fac_b.id,
            medicine_id=med_map["MED-Z"].id,
            supplier_id=sup_1.id,
            available_quantity=15,
            min_stock_level=30,
            daily_consumption=2.5,
            expiry_date=today + timedelta(days=75),
            received_date=today - timedelta(days=50),
            procurement_lead_time_days=4,
            unit_cost=19.75,
            notes="Low antibiotic stock",
        ),
        # Facility C
        InventoryBatch(
            batch_code="BAT-C-X01",
            facility_id=fac_c.id,
            medicine_id=med_map["MED-X"].id,
            supplier_id=sup_4.id,
            available_quantity=20,
            min_stock_level=30,
            daily_consumption=2.4,
            expiry_date=today + timedelta(days=120),
            received_date=today - timedelta(days=30),
            procurement_lead_time_days=5,
            unit_cost=42.50,
            notes="Moderate deficit",
        ),
        InventoryBatch(
            batch_code="BAT-C-Y01",
            facility_id=fac_c.id,
            medicine_id=med_map["MED-Y"].id,
            supplier_id=sup_2.id,
            available_quantity=15,
            min_stock_level=30,
            daily_consumption=2.6,
            expiry_date=today + timedelta(days=88),
            received_date=today - timedelta(days=35),
            procurement_lead_time_days=3,
            unit_cost=68.00,
            notes="Below reorder threshold",
        ),
        InventoryBatch(
            batch_code="BAT-C-Z01",
            facility_id=fac_c.id,
            medicine_id=med_map["MED-Z"].id,
            supplier_id=sup_1.id,
            available_quantity=50,
            min_stock_level=25,
            daily_consumption=1.6,
            expiry_date=today + timedelta(days=20),
            received_date=today - timedelta(days=145),
            procurement_lead_time_days=4,
            unit_cost=19.75,
            notes="High near-expiry surplus at Harbor Regional",
        ),
        InventoryBatch(
            batch_code="BAT-C-Z02",
            facility_id=fac_c.id,
            medicine_id=med_map["MED-Z"].id,
            supplier_id=sup_1.id,
            available_quantity=70,
            min_stock_level=25,
            daily_consumption=1.6,
            expiry_date=today + timedelta(days=240),
            received_date=today - timedelta(days=12),
            procurement_lead_time_days=4,
            unit_cost=19.75,
            notes="Primary reserve stock",
        ),
    ]

    # Additional deterministic batches for MED-004 through MED-010 across facilities
    other_meds_specs = [
        ("MED-004", sup_3.id, 7, 12.40, [(fac_a, 85, 45, 5.2, 180), (fac_b, 55, 35, 3.4, 48), (fac_c, 110, 45, 4.8, 220)]),
        ("MED-005", sup_3.id, 7, 8.90, [(fac_a, 140, 60, 7.5, 160), (fac_b, 26, 50, 4.2, 92), (fac_c, 95, 60, 2.2, 22)]),
        ("MED-006", sup_1.id, 4, 26.00, [(fac_a, 65, 35, 3.1, 130), (fac_b, 42, 30, 2.0, 210), (fac_c, 12, 35, 2.9, 75)]),
        ("MED-007", sup_1.id, 4, 22.50, [(fac_a, 48, 40, 2.8, 52), (fac_b, 92, 35, 2.5, 195), (fac_c, 60, 40, 3.0, 140)]),
        ("MED-008", sup_3.id, 7, 4.25, [(fac_a, 240, 100, 14.0, 310), (fac_b, 130, 80, 7.5, 290), (fac_c, 185, 100, 11.2, 265)]),
        ("MED-009", sup_2.id, 3, 34.00, [(fac_a, 38, 25, 2.1, 41), (fac_b, 18, 20, 1.4, 155), (fac_c, 52, 25, 2.3, 185)]),
        ("MED-010", sup_4.id, 5, 31.20, [(fac_a, 14, 30, 3.2, 115), (fac_b, 46, 20, 1.2, 175), (fac_c, 34, 30, 2.1, 55)]),
    ]

    for med_code, sup_id, lead_days, cost, fac_entries in other_meds_specs:
        med_obj = med_map[med_code]
        for idx, (fac_obj, qty, min_lvl, daily_rate, exp_days) in enumerate(fac_entries, start=1):
            batches.append(
                InventoryBatch(
                    batch_code=f"BAT-{fac_obj.facility_code.split('-')[1]}-{med_code.split('-')[1]}-0{idx}",
                    facility_id=fac_obj.id,
                    medicine_id=med_obj.id,
                    supplier_id=sup_id,
                    available_quantity=qty,
                    min_stock_level=min_lvl,
                    daily_consumption=daily_rate,
                    expiry_date=today + timedelta(days=exp_days),
                    received_date=today - timedelta(days=30 + idx * 10),
                    procurement_lead_time_days=lead_days,
                    unit_cost=cost,
                    notes="Standard active inventory batch",
                )
            )

    # Add one expired batch & one ultra-short shelf-life batch (on MED-004 & MED-007)
    # to test safety guards ("Never recommend expired or unsuitable medicine for transfer")
    batches.append(
        InventoryBatch(
            batch_code="BAT-C-004-EXP",
            facility_id=fac_c.id,
            medicine_id=med_map["MED-004"].id,
            supplier_id=sup_3.id,
            available_quantity=14,
            min_stock_level=45,
            daily_consumption=4.8,
            expiry_date=today - timedelta(days=3),
            received_date=today - timedelta(days=200),
            procurement_lead_time_days=7,
            unit_cost=12.40,
            notes="Expired batch awaiting quarantine disposal",
        )
    )
    batches.append(
        InventoryBatch(
            batch_code="BAT-B-007-SHORT",
            facility_id=fac_b.id,
            medicine_id=med_map["MED-007"].id,
            supplier_id=sup_1.id,
            available_quantity=18,
            min_stock_level=35,
            daily_consumption=2.5,
            expiry_date=today + timedelta(days=2),
            received_date=today - timedelta(days=180),
            procurement_lead_time_days=4,
            unit_cost=22.50,
            notes="Too close to expiry for inter-facility transfer",
        )
    )

    db.add_all(batches)
    db.flush()

    # 5. Historical Consumption (30 days aligned with each (facility, medicine) demand profile)
    # Build lookup of target daily rate per (facility_id, medicine_id)
    rate_lookup: dict[tuple[int, int], float] = {}
    for b in batches:
        rate_lookup[(b.facility_id, b.medicine_id)] = b.daily_consumption

    # Assign specific demand patterns so challenge scenarios show trend-aware behavior
    pattern_overrides: dict[tuple[str, str], str] = {
        ("FAC-A", "MED-X"): "increasing",
        ("FAC-B", "MED-X"): "steady",
        ("FAC-C", "MED-X"): "seasonal_spike",
        ("FAC-A", "MED-Y"): "steady",
        ("FAC-B", "MED-Y"): "increasing",
        ("FAC-C", "MED-Y"): "steady",
        ("FAC-A", "MED-Z"): "seasonal_spike",
        ("FAC-B", "MED-Z"): "increasing",
        ("FAC-C", "MED-Z"): "steady",
    }
    fac_code_by_id = {f.id: f.facility_code for f in facilities}
    med_code_by_id = {m.id: m.medicine_code for m in medicines_data}

    date_range = pd.date_range(end=today, periods=30, freq="D")
    patterns = ["steady", "seasonal_spike", "increasing", "volatile"]
    consumption_rows: list[HistoricalConsumption] = []

    for fac in facilities:
        for m_idx, med in enumerate(medicines_data):
            f_code = fac_code_by_id[fac.id]
            m_code = med_code_by_id[med.id]
            pattern = pattern_overrides.get((f_code, m_code), patterns[(fac.id + m_idx) % len(patterns)])
            base_demand = rate_lookup.get((fac.id, med.id), 2.5)

            for d_idx, dt in enumerate(date_range):
                if pattern == "steady":
                    val = base_demand + rng.normal(0, max(0.15, base_demand * 0.1))
                elif pattern == "seasonal_spike":
                    spike = base_demand * 0.45 if (d_idx % 7 in (1, 2)) else -base_demand * 0.1
                    val = base_demand + spike + rng.normal(0, max(0.15, base_demand * 0.08))
                elif pattern == "increasing":
                    # Grows smoothly from 0.78x to 1.22x over 30 days
                    factor = 0.78 + (0.44 * d_idx / 29.0)
                    val = base_demand * factor + rng.normal(0, max(0.15, base_demand * 0.08))
                else:
                    val = base_demand + rng.uniform(-base_demand * 0.25, base_demand * 0.35)

                qty_consumed = max(1, int(round(val)))
                consumption_rows.append(
                    HistoricalConsumption(
                        facility_id=fac.id,
                        medicine_id=med.id,
                        consumption_date=dt.date(),
                        quantity_consumed=qty_consumed,
                        demand_pattern=pattern,
                    )
                )

    db.add_all(consumption_rows)

    # 6. Transportation Routes (Inter-facility logistics network)
    routes = [
        TransportationRoute(
            route_code="RTE-AB",
            from_facility_id=fac_a.id,
            to_facility_id=fac_b.id,
            distance_km=18.4,
            estimated_transit_hours=0.8,
            transport_mode="Cold-Chain Medical Van",
            cold_chain_capable=True,
            cost_per_trip=45.00,
            is_active=True,
        ),
        TransportationRoute(
            route_code="RTE-BA",
            from_facility_id=fac_b.id,
            to_facility_id=fac_a.id,
            distance_km=18.4,
            estimated_transit_hours=0.8,
            transport_mode="Cold-Chain Medical Van",
            cold_chain_capable=True,
            cost_per_trip=45.00,
            is_active=True,
        ),
        TransportationRoute(
            route_code="RTE-AC",
            from_facility_id=fac_a.id,
            to_facility_id=fac_c.id,
            distance_km=26.2,
            estimated_transit_hours=1.2,
            transport_mode="Express Pharma Courier",
            cold_chain_capable=True,
            cost_per_trip=62.00,
            is_active=True,
        ),
        TransportationRoute(
            route_code="RTE-CA",
            from_facility_id=fac_c.id,
            to_facility_id=fac_a.id,
            distance_km=26.2,
            estimated_transit_hours=1.2,
            transport_mode="Express Pharma Courier",
            cold_chain_capable=True,
            cost_per_trip=62.00,
            is_active=True,
        ),
        TransportationRoute(
            route_code="RTE-BC",
            from_facility_id=fac_b.id,
            to_facility_id=fac_c.id,
            distance_km=34.0,
            estimated_transit_hours=1.5,
            transport_mode="Regional Medical Shuttle",
            cold_chain_capable=True,
            cost_per_trip=78.00,
            is_active=True,
        ),
        TransportationRoute(
            route_code="RTE-CB",
            from_facility_id=fac_c.id,
            to_facility_id=fac_b.id,
            distance_km=34.0,
            estimated_transit_hours=1.5,
            transport_mode="Regional Medical Shuttle",
            cold_chain_capable=True,
            cost_per_trip=78.00,
            is_active=True,
        ),
    ]
    db.add_all(routes)
    db.flush()

    # 7. Initial Procurement Record (only one existing active PO so procurement engine demonstrates non-double-counting)
    procurements = [
        ProcurementRecord(
            order_code="PO-2026-101",
            facility_id=fac_b.id,
            medicine_id=med_map["MED-005"].id,
            supplier_id=sup_3.id,
            requested_quantity=50,
            estimated_cost=50 * 8.90,
            lead_time_days=7,
            expected_delivery_date=today + timedelta(days=5),
            status="ordered",
            notes="Active replenishment order in transit from GlobalCare",
        ),
    ]
    db.add_all(procurements)
    db.commit()
