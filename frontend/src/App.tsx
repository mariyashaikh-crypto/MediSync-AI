import { useCallback, useEffect, useState } from 'react';
import { api } from './api/client';
import { Layout } from './components/Layout';
import { AiDecisionIntelligencePage } from './pages/AiDecisionIntelligencePage';
import { ExpiryIntelligencePage } from './pages/ExpiryIntelligencePage';
import { FacilitiesPage } from './pages/FacilitiesPage';
import { FacilityDetailPage } from './pages/FacilityDetailPage';
import { InventoryPage } from './pages/InventoryPage';
import { OverviewPage } from './pages/OverviewPage';
import { ProcurementPlanningPage } from './pages/ProcurementPlanningPage';
import { SettingsPage } from './pages/SettingsPage';
import { SmartRedistributionPage } from './pages/SmartRedistributionPage';
import { StockoutIntelligencePage } from './pages/StockoutIntelligencePage';
import type {
  AIInsight,
  BatchCreatePayload,
  BatchExpiryAnalysis,
  BatchUpdatePayload,
  DashboardOverview,
  FacilityCreatePayload,
  FacilityDetail,
  FacilitySummary,
  InventoryBatch,
  Medicine,
  MedicineCreatePayload,
  NavSectionId,
  ProcurementRecommendation,
  ProcurementRecord,
  RedistributionOpportunity,
  StockoutAssessment,
  Supplier,
  TransferProposal,
  TransportationRoute,
} from './types';

export function App() {
  const [activeSection, setActiveSection] = useState<NavSectionId>('overview');
  const [selectedFacilityId, setSelectedFacilityId] = useState<number | null>(null);
  const [facilityDetail, setFacilityDetail] = useState<FacilityDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [facilities, setFacilities] = useState<FacilitySummary[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [batches, setBatches] = useState<InventoryBatch[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [routes, setRoutes] = useState<TransportationRoute[]>([]);
  const [transfers, setTransfers] = useState<TransferProposal[]>([]);
  const [procurements, setProcurements] = useState<ProcurementRecord[]>([]);

  // Phase 2 Intelligence State
  const [stockoutAssessments, setStockoutAssessments] = useState<StockoutAssessment[]>([]);
  const [expiryAnalyses, setExpiryAnalyses] = useState<BatchExpiryAnalysis[]>([]);
  const [redistOpportunities, setRedistOpportunities] = useState<RedistributionOpportunity[]>([]);
  const [procRecommendations, setProcRecommendations] = useState<ProcurementRecommendation[]>([]);
  const [aiInsights, setAiInsights] = useState<AIInsight[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      setError(null);
      const [
        ov,
        facs,
        meds,
        bts,
        sups,
        cats,
        rts,
        trfs,
        procs,
        stockouts,
        expiries,
        opps,
        procRecs,
        insights,
      ] = await Promise.all([
        api.getDashboardOverview(),
        api.getFacilities(),
        api.getMedicines(),
        api.getBatches(),
        api.getSuppliers(),
        api.getCategories(),
        api.getRoutes(),
        api.getTransfers(),
        api.getProcurements(),
        api.getStockoutIntelligence(),
        api.getExpiryIntelligence(),
        api.getRedistributionOpportunities(),
        api.getProcurementIntelligence(),
        api.getAiInsights(),
      ]);
      setOverview(ov);
      setFacilities(facs);
      setMedicines(meds);
      setBatches(bts);
      setSuppliers(sups);
      setCategories(cats);
      setRoutes(rts);
      setTransfers(trfs);
      setProcurements(procs);
      setStockoutAssessments(stockouts);
      setExpiryAnalyses(expiries);
      setRedistOpportunities(opps);
      setProcRecommendations(procRecs);
      setAiInsights(insights);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect to MediSync AI backend.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const loadFacilityDetail = useCallback(async (facilityId: number) => {
    setDetailLoading(true);
    try {
      const detail = await api.getFacilityDetail(facilityId);
      setFacilityDetail(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load facility details.');
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const handleSelectSection = (section: NavSectionId) => {
    setActiveSection(section);
    if (section !== 'facilities') {
      setSelectedFacilityId(null);
    }
  };

  const handleViewFacility = (facilityId: number) => {
    setSelectedFacilityId(facilityId);
    loadFacilityDetail(facilityId);
  };

  const handleCreateFacility = async (payload: FacilityCreatePayload) => {
    await api.createFacility(payload);
    await loadAll();
  };

  const handleUpdateFacility = async (id: number, payload: Partial<FacilityCreatePayload>) => {
    await api.updateFacility(id, payload);
    await loadAll();
    if (selectedFacilityId === id) {
      await loadFacilityDetail(id);
    }
  };

  const handleCreateBatch = async (payload: BatchCreatePayload) => {
    await api.createBatch(payload);
    await loadAll();
    if (selectedFacilityId) {
      await loadFacilityDetail(selectedFacilityId);
    }
  };

  const handleUpdateBatch = async (id: number, payload: BatchUpdatePayload) => {
    await api.updateBatch(id, payload);
    await loadAll();
    if (selectedFacilityId) {
      await loadFacilityDetail(selectedFacilityId);
    }
  };

  const handleDeleteBatch = async (id: number) => {
    await api.deleteBatch(id);
    await loadAll();
    if (selectedFacilityId) {
      await loadFacilityDetail(selectedFacilityId);
    }
  };

  const handleCreateMedicine = async (payload: MedicineCreatePayload) => {
    await api.createMedicine(payload);
    await loadAll();
  };

  const handleUpdateTransferStatus = async (id: number, status: TransferProposal['status']) => {
    await api.updateTransferStatus(id, status);
    await loadAll();
  };

  const handleSyncProposals = async () => {
    await api.syncRedistributionProposals();
    await loadAll();
  };

  const handleCreateTransferProposal = async (payload: {
    from_facility_id: number;
    to_facility_id: number;
    medicine_id: number;
    quantity: number;
    reason: string;
    estimated_transit_hours: number;
  }) => {
    await api.createTransferProposal(payload);
    await loadAll();
  };

  const handleCreateProcurement = async (payload: {
    facility_id: number;
    medicine_id: number;
    supplier_id: number;
    requested_quantity: number;
    notes?: string;
  }) => {
    await api.createProcurement(payload);
    await loadAll();
  };

  const handleUpdateProcurementStatus = async (id: number, status: ProcurementRecord['status']) => {
    await api.updateProcurementStatus(id, status);
    await loadAll();
  };

  return (
    <Layout
      activeSection={activeSection}
      onSelectSection={handleSelectSection}
      criticalCount={overview?.critical_stock_alerts}
      nearExpiryCount={overview?.near_expiry_medicines}
      pendingTransfersCount={overview?.pending_redistribution_proposals}
    >
      {error && (
        <div className="mb-6 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadAll}
            className="rounded-lg bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      )}

      {activeSection === 'overview' && (
        <OverviewPage overview={overview} loading={loading} onNavigate={handleSelectSection} />
      )}

      {activeSection === 'facilities' &&
        (selectedFacilityId !== null ? (
          <FacilityDetailPage
            facility={facilityDetail}
            loading={detailLoading}
            facilities={facilities}
            medicines={medicines}
            suppliers={suppliers}
            onBack={() => setSelectedFacilityId(null)}
            onCreateBatch={handleCreateBatch}
            onUpdateBatch={handleUpdateBatch}
          />
        ) : (
          <FacilitiesPage
            facilities={facilities}
            onViewFacility={handleViewFacility}
            onCreateFacility={handleCreateFacility}
            onUpdateFacility={handleUpdateFacility}
          />
        ))}

      {activeSection === 'inventory' && (
        <InventoryPage
          batches={batches}
          medicines={medicines}
          facilities={facilities}
          suppliers={suppliers}
          categories={categories}
          onCreateBatch={handleCreateBatch}
          onUpdateBatch={handleUpdateBatch}
          onDeleteBatch={handleDeleteBatch}
          onCreateMedicine={handleCreateMedicine}
        />
      )}

      {activeSection === 'stockout' && (
        <StockoutIntelligencePage assessments={stockoutAssessments} facilities={facilities} />
      )}

      {activeSection === 'expiry' && (
        <ExpiryIntelligencePage expiryItems={expiryAnalyses} facilities={facilities} />
      )}

      {activeSection === 'redistribution' && (
        <SmartRedistributionPage
          proposals={transfers}
          opportunities={redistOpportunities}
          routes={routes}
          facilities={facilities}
          medicines={medicines}
          onUpdateStatus={handleUpdateTransferStatus}
          onSyncProposals={handleSyncProposals}
          onCreateProposal={handleCreateTransferProposal}
        />
      )}

      {activeSection === 'procurement' && (
        <ProcurementPlanningPage
          recommendations={procRecommendations}
          procurements={procurements}
          suppliers={suppliers}
          facilities={facilities}
          medicines={medicines}
          onCreateProcurement={handleCreateProcurement}
          onUpdateStatus={handleUpdateProcurementStatus}
        />
      )}

      {activeSection === 'ai-intelligence' && (
        <AiDecisionIntelligencePage
          batches={batches}
          insights={aiInsights}
          stockouts={stockoutAssessments}
        />
      )}

      {activeSection === 'settings' && <SettingsPage />}
    </Layout>
  );
}

export default App;
