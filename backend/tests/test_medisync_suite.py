from datetime import date, timedelta
from pathlib import Path
import sys
import tempfile
import unittest

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

# Ensure backend/ is on sys.path
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.database import Base  # noqa: E402
from app.models import (  # noqa: E402
    HealthcareFacility,
    InventoryBatch,
    Medicine,
    ProcurementRecord,
    Supplier,
    TransferProposal,
    TransportationRoute,
)
from app.routers.dashboard import get_dashboard_overview  # noqa: E402
from app.routers.inventory import create_batch, delete_batch, update_batch  # noqa: E402
from app.routers.supply_chain import (  # noqa: E402
    create_procurement,
    create_transfer_proposal,
    update_procurement_status,
    update_transfer_status,
)
from app.schemas import (  # noqa: E402
    BatchCreate,
    BatchUpdate,
    ProcurementCreate,
    ProcurementStatusUpdate,
    TransferProposalCreate,
    TransferProposalStatusUpdate,
)
from app.seed import seed_database  # noqa: E402
from app.services.ai_explainer import generate_ai_insights  # noqa: E402
from app.services.expiry_engine import analyze_expiry  # noqa: E402
from app.services.procurement_engine import analyze_procurement  # noqa: E402
from app.services.redistribution_engine import (  # noqa: E402
    evaluate_redistribution_opportunities,
    sync_transfer_proposals,
)
from app.services.stockout_engine import analyze_stockouts  # noqa: E402


def make_test_session_factory(db_path: Path):
    engine = create_engine(f"sqlite:///{db_path}", connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def _set_pragma(dbapi_connection, _):
        cur = dbapi_connection.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    Base.metadata.create_all(bind=engine)
    return engine, sessionmaker(autocommit=False, autoflush=False, bind=engine)


class MediSyncFullSuiteTest(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmpdir.name) / "test_medisync.db"
        self.engine, self.SessionFactory = make_test_session_factory(self.db_path)
        self.db = self.SessionFactory()
        seed_database(self.db)

    def tearDown(self):
        self.db.close()
        self.engine.dispose()
        self.tmpdir.cleanup()

    def test_01_challenge_workflow_end_to_end(self):
        """Stockout -> donor match -> sync proposal -> approve -> complete -> recalculate."""
        stockouts_before = analyze_stockouts(self.db)
        fac_a_x = next(s for s in stockouts_before if s.facility_code == "FAC-A" and s.medicine_code == "MED-X")
        fac_b_x = next(s for s in stockouts_before if s.facility_code == "FAC-B" and s.medicine_code == "MED-X")

        self.assertEqual(fac_a_x.usable_quantity, 5)
        self.assertEqual(fac_a_x.risk_level, "Critical")
        self.assertTrue(fac_a_x.stockout_before_replenishment)
        self.assertEqual(fac_b_x.usable_quantity, 100)
        self.assertEqual(fac_b_x.risk_level, "Low")

        proposals = sync_transfer_proposals(self.db)
        med_x_prop = next(
            p for p in proposals
            if p.medicine.medicine_code == "MED-X"
            and p.from_facility.facility_code == "FAC-B"
            and p.to_facility.facility_code == "FAC-A"
        )
        self.assertEqual(med_x_prop.status, "pending")
        self.assertEqual(med_x_prop.quantity, 40)

        # Approve & complete transfer
        update_transfer_status(med_x_prop.id, TransferProposalStatusUpdate(status="approved"), self.db)
        completed = update_transfer_status(med_x_prop.id, TransferProposalStatusUpdate(status="completed"), self.db)
        self.assertEqual(completed.status, "completed")

        # Verify persistence across a fresh DB session
        self.db.close()
        self.db = self.SessionFactory()

        stockouts_after = analyze_stockouts(self.db)
        fac_a_x_after = next(s for s in stockouts_after if s.facility_code == "FAC-A" and s.medicine_code == "MED-X")
        fac_b_x_after = next(s for s in stockouts_after if s.facility_code == "FAC-B" and s.medicine_code == "MED-X")
        self.assertEqual(fac_a_x_after.usable_quantity, 45)
        self.assertEqual(fac_b_x_after.usable_quantity, 60)
        self.assertFalse(fac_a_x_after.stockout_before_replenishment)
        self.assertIn(fac_a_x_after.risk_level, ("Medium", "Low"))

        # Verify double-completion is blocked
        with self.assertRaises(HTTPException) as ctx:
            update_transfer_status(med_x_prop.id, TransferProposalStatusUpdate(status="completed"), self.db)
        self.assertEqual(ctx.exception.status_code, 400)

    def test_02_rejected_proposal_does_not_modify_stock(self):
        proposals = sync_transfer_proposals(self.db)
        target = proposals[0]
        to_batches_before = sum(
            b.available_quantity
            for b in self.db.query(InventoryBatch).filter_by(
                facility_id=target.to_facility_id, medicine_id=target.medicine_id
            )
        )
        update_transfer_status(target.id, TransferProposalStatusUpdate(status="rejected"), self.db)
        to_batches_after = sum(
            b.available_quantity
            for b in self.db.query(InventoryBatch).filter_by(
                facility_id=target.to_facility_id, medicine_id=target.medicine_id
            )
        )
        self.assertEqual(to_batches_before, to_batches_after)

    def test_03_expiry_to_redistribution_and_expired_guards(self):
        expiry_items = analyze_expiry(self.db)
        expired_batch = next(e for e in expiry_items if e.batch_code == "BAT-C-004-EXP")
        short_batch = next(e for e in expiry_items if e.batch_code == "BAT-B-007-SHORT")
        self.assertEqual(expired_batch.expiry_category, "Expired")
        self.assertFalse(expired_batch.is_suitable_for_transfer)
        self.assertFalse(short_batch.is_suitable_for_transfer)

        # Near-expiry batch at FAC-A (BAT-A-Y01) should show wastage risk and be matched to FAC-B
        bat_a_y01 = next(e for e in expiry_items if e.batch_code == "BAT-A-Y01")
        self.assertGreater(bat_a_y01.potential_wastage_units, 0)
        self.assertTrue(bat_a_y01.is_suitable_for_transfer)

        opps = evaluate_redistribution_opportunities(self.db)
        opp_batch_codes = {o.batch_code for o in opps}
        self.assertNotIn("BAT-C-004-EXP", opp_batch_codes)
        self.assertNotIn("BAT-B-007-SHORT", opp_batch_codes)

        # Manual transfer of expired batch must fail with 400
        exp_db_batch = self.db.query(InventoryBatch).filter_by(batch_code="BAT-C-004-EXP").first()
        fac_a = self.db.query(HealthcareFacility).filter_by(facility_code="FAC-A").first()
        with self.assertRaises(HTTPException) as ctx:
            create_transfer_proposal(
                TransferProposalCreate(
                    from_facility_id=exp_db_batch.facility_id,
                    to_facility_id=fac_a.id,
                    medicine_id=exp_db_batch.medicine_id,
                    batch_id=exp_db_batch.id,
                    quantity=5,
                    reason="Attempt expired transfer",
                    estimated_transit_hours=1.2,
                ),
                self.db,
            )
        self.assertEqual(ctx.exception.status_code, 400)

    def test_04_procurement_to_inventory_and_no_double_counting(self):
        # First check FAC-B MED-005 which has an existing ordered PO of 50 units
        recs_before = analyze_procurement(self.db)
        fac_b_005 = next(r for r in recs_before if r.facility_code == "FAC-B" and r.medicine_code == "MED-005")
        self.assertEqual(fac_b_005.pending_incoming_orders, 50)
        self.assertEqual(fac_b_005.effective_stock, fac_b_005.usable_quantity + 50)

        # Create a PO for FAC-C MED-006 and mark received -> inventory should increase
        fac_c = self.db.query(HealthcareFacility).filter_by(facility_code="FAC-C").first()
        med_006 = self.db.query(Medicine).filter_by(medicine_code="MED-006").first()
        sup_1 = self.db.query(Supplier).filter_by(supplier_code="SUP-01").first()

        po = create_procurement(
            ProcurementCreate(
                facility_id=fac_c.id,
                medicine_id=med_006.id,
                supplier_id=sup_1.id,
                requested_quantity=60,
                notes="QA test order",
            ),
            self.db,
        )
        # While ordered, pending_incoming_orders increases by 60 (no double count)
        recs_ordered = analyze_procurement(self.db)
        fac_c_006_ord = next(r for r in recs_ordered if r.facility_code == "FAC-C" and r.medicine_code == "MED-006")
        self.assertEqual(fac_c_006_ord.pending_incoming_orders, 60)

        # Mark received -> batch added, pending_incoming_orders returns to 0, usable_quantity increases by 60
        update_procurement_status(po.id, ProcurementStatusUpdate(status="received"), self.db)
        recs_recv = analyze_procurement(self.db)
        fac_c_006_recv = next(r for r in recs_recv if r.facility_code == "FAC-C" and r.medicine_code == "MED-006")
        self.assertEqual(fac_c_006_recv.pending_incoming_orders, 0)
        self.assertEqual(fac_c_006_recv.usable_quantity, 72)  # 12 initial + 60 received

    def test_05_edge_cases_zero_inventory_zero_consumption_missing_history_high_demand(self):
        today = date.today()
        fac_a = self.db.query(HealthcareFacility).filter_by(facility_code="FAC-A").first()
        sup_1 = self.db.query(Supplier).filter_by(supplier_code="SUP-01").first()

        # Create two brand new medicines with NO historical consumption records
        med_zero = Medicine(
            medicine_code="MED-ZERO",
            name="Zero Consumption & Stock Test",
            generic_name="Test Drug A",
            category="Analgesics",
            unit="units",
            storage_temp="15°C - 25°C (Room Temp)",
            default_min_stock=10,
            default_supplier_id=sup_1.id,
            unit_cost=5.0,
        )
        med_high = Medicine(
            medicine_code="MED-HIGH",
            name="High Demand Spike Test",
            generic_name="Test Drug B",
            category="Emergency & Critical Care",
            unit="units",
            storage_temp="15°C - 25°C (Room Temp)",
            default_min_stock=20,
            default_supplier_id=sup_1.id,
            unit_cost=15.0,
        )
        self.db.add_all([med_zero, med_high])
        self.db.flush()

        # Zero inventory + zero consumption batch
        b_zero = InventoryBatch(
            batch_code="BAT-ZERO-01",
            facility_id=fac_a.id,
            medicine_id=med_zero.id,
            supplier_id=sup_1.id,
            available_quantity=0,
            min_stock_level=10,
            daily_consumption=0.0,
            expiry_date=today + timedelta(days=90),
            received_date=today - timedelta(days=10),
            procurement_lead_time_days=4,
            unit_cost=5.0,
        )
        # High consumption batch without history
        b_high = InventoryBatch(
            batch_code="BAT-HIGH-01",
            facility_id=fac_a.id,
            medicine_id=med_high.id,
            supplier_id=sup_1.id,
            available_quantity=15,
            min_stock_level=20,
            daily_consumption=12.0,
            expiry_date=today + timedelta(days=120),
            received_date=today - timedelta(days=5),
            procurement_lead_time_days=4,
            unit_cost=15.0,
        )
        self.db.add_all([b_zero, b_high])
        self.db.commit()

        stockouts = analyze_stockouts(self.db)
        s_zero = next(s for s in stockouts if s.medicine_code == "MED-ZERO")
        s_high = next(s for s in stockouts if s.medicine_code == "MED-HIGH")

        self.assertEqual(s_zero.forecast_daily_demand, 0.0)
        self.assertEqual(s_zero.days_until_stockout, 0.0)
        self.assertEqual(s_zero.risk_level, "Critical")
        self.assertIn("Limited History", s_zero.forecast_method)

        self.assertEqual(s_high.forecast_daily_demand, 12.0)
        self.assertLess(s_high.days_until_stockout, 2.0)
        self.assertTrue(s_high.stockout_before_replenishment)
        self.assertEqual(s_high.risk_level, "Critical")

        # Ensure expiry, redistribution, procurement, and AI explainer run cleanly without ZeroDivisionError
        expiry = analyze_expiry(self.db, stockouts)
        opps = evaluate_redistribution_opportunities(self.db, stockouts, expiry)
        procs = analyze_procurement(self.db, stockouts, opps)
        insights = generate_ai_insights(self.db, stockouts, expiry, opps, procs)
        self.assertGreater(len(insights), 0)

    def test_06_edge_cases_duplicates_safety_stock_and_insufficient_transport_time(self):
        today = date.today()
        fac_a = self.db.query(HealthcareFacility).filter_by(facility_code="FAC-A").first()
        fac_b = self.db.query(HealthcareFacility).filter_by(facility_code="FAC-B").first()
        med_x = self.db.query(Medicine).filter_by(medicine_code="MED-X").first()

        # Sync twice -> no duplicate proposals should be created
        first_sync = sync_transfer_proposals(self.db)
        second_sync = sync_transfer_proposals(self.db)
        self.assertEqual(len(first_sync), len(second_sync))

        # Donor safety-stock violation test: trying to take 95 of 100 units from FAC-B MED-X
        with self.assertRaises(HTTPException) as ctx:
            create_transfer_proposal(
                TransferProposalCreate(
                    from_facility_id=fac_b.id,
                    to_facility_id=fac_a.id,
                    medicine_id=med_x.id,
                    quantity=95,
                    reason="Unsafe drain test",
                    estimated_transit_hours=0.8,
                ),
                self.db,
            )
        self.assertIn(ctx.exception.status_code, (400, 409))

        # Insufficient transport time test: set route B->A transit to 400 hours (16.6 days)
        # BAT-B-X01 expires in 18 days, leaving 1.4 usable days (< 5.0 days minimum) -> must NOT match BAT-B-X01
        route_ba = self.db.query(TransportationRoute).filter_by(route_code="RTE-BA").first()
        route_ba.estimated_transit_hours = 400.0
        self.db.commit()

        # Clear proposals first to test fresh opportunity matching
        self.db.query(TransferProposal).delete()
        self.db.commit()
        opps = evaluate_redistribution_opportunities(self.db)
        matched_pairs = {(o.from_facility_code, o.to_facility_code, o.batch_code) for o in opps}
        self.assertNotIn(("FAC-B", "FAC-A", "BAT-B-X01"), matched_pairs)

    def test_07_validation_negative_inventory_and_crud(self):
        fac_a = self.db.query(HealthcareFacility).filter_by(facility_code="FAC-A").first()
        med_x = self.db.query(Medicine).filter_by(medicine_code="MED-X").first()
        sup_1 = self.db.query(Supplier).filter_by(supplier_code="SUP-01").first()

        # Negative inventory blocked by Pydantic
        with self.assertRaises(ValidationError):
            BatchCreate(
                batch_code="NEG-01",
                facility_id=fac_a.id,
                medicine_id=med_x.id,
                supplier_id=sup_1.id,
                available_quantity=-1,
                min_stock_level=10,
                daily_consumption=1.0,
                expiry_date=date.today() + timedelta(days=60),
                received_date=date.today(),
                procurement_lead_time_days=4,
                unit_cost=10.0,
            )

        # Create, update, delete batch + dashboard consistency
        created = create_batch(
            BatchCreate(
                batch_code="QA-BAT-01",
                facility_id=fac_a.id,
                medicine_id=med_x.id,
                supplier_id=sup_1.id,
                available_quantity=30,
                min_stock_level=10,
                daily_consumption=2.0,
                expiry_date=date.today() + timedelta(days=90),
                received_date=date.today(),
                procurement_lead_time_days=4,
                unit_cost=10.0,
            ),
            self.db,
        )
        self.assertEqual(created.available_quantity, 30)
        updated = update_batch(created.id, BatchUpdate(available_quantity=45), self.db)
        self.assertEqual(updated.available_quantity, 45)
        overview = get_dashboard_overview(self.db)
        self.assertEqual(overview.total_facilities, 3)
        self.assertEqual(overview.total_medicine_types, 10)
        delete_batch(created.id, self.db)


if __name__ == "__main__":
    unittest.main(verbosity=2)
