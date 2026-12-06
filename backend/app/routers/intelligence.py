from dataclasses import asdict
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.helpers import serialize_transfer_proposal
from app.schemas import (
    AIInsightOut,
    BatchExpiryAnalysisOut,
    ProcurementRecommendationOut,
    RedistributionOpportunityOut,
    StockoutAssessmentOut,
    TransferProposalOut,
)
from app.services.ai_explainer import generate_ai_insights
from app.services.expiry_engine import analyze_expiry
from app.services.procurement_engine import analyze_procurement
from app.services.redistribution_engine import (
    evaluate_redistribution_opportunities,
    sync_transfer_proposals,
)
from app.services.stockout_engine import analyze_stockouts

router = APIRouter(prefix="/api/intelligence", tags=["AI Intelligence Engines"])


@router.get("/stockouts", response_model=list[StockoutAssessmentOut])
def get_stockout_intelligence(
    facility_id: int | None = Query(None),
    risk_level: str | None = Query(None),
    search: str | None = Query(None),
    db: Session = Depends(get_db),
):
    items = analyze_stockouts(db)
    if facility_id is not None:
        items = [x for x in items if x.facility_id == facility_id]
    if risk_level:
        items = [x for x in items if x.risk_level.lower() == risk_level.lower()]
    if search:
        q = search.lower()
        items = [
            x
            for x in items
            if q in x.medicine_name.lower()
            or q in x.medicine_code.lower()
            or q in x.facility_name.lower()
            or q in x.facility_code.lower()
        ]
    return [StockoutAssessmentOut(**asdict(x)) for x in items]


@router.get("/expiry", response_model=list[BatchExpiryAnalysisOut])
def get_expiry_intelligence(
    facility_id: int | None = Query(None),
    expiry_category: str | None = Query(None),
    search: str | None = Query(None),
    db: Session = Depends(get_db),
):
    items = analyze_expiry(db)
    if facility_id is not None:
        items = [x for x in items if x.facility_id == facility_id]
    if expiry_category:
        items = [x for x in items if x.expiry_category == expiry_category]
    if search:
        q = search.lower()
        items = [
            x
            for x in items
            if q in x.batch_code.lower()
            or q in x.medicine_name.lower()
            or q in x.medicine_code.lower()
            or q in x.facility_name.lower()
        ]
    return [BatchExpiryAnalysisOut(**asdict(x)) for x in items]


@router.get("/redistribution/opportunities", response_model=list[RedistributionOpportunityOut])
def get_redistribution_opportunities(db: Session = Depends(get_db)):
    opps = evaluate_redistribution_opportunities(db)
    return [RedistributionOpportunityOut(**asdict(o)) for o in opps]


@router.post("/redistribution/sync", response_model=list[TransferProposalOut])
def sync_redistribution_proposals(db: Session = Depends(get_db)):
    proposals = sync_transfer_proposals(db)
    return [serialize_transfer_proposal(p) for p in proposals]


@router.get("/procurement", response_model=list[ProcurementRecommendationOut])
def get_procurement_intelligence(
    facility_id: int | None = Query(None),
    action_status: str | None = Query(None),
    search: str | None = Query(None),
    db: Session = Depends(get_db),
):
    items = analyze_procurement(db)
    if facility_id is not None:
        items = [x for x in items if x.facility_id == facility_id]
    if action_status:
        items = [x for x in items if x.action_status == action_status]
    if search:
        q = search.lower()
        items = [
            x
            for x in items
            if q in x.medicine_name.lower()
            or q in x.medicine_code.lower()
            or q in x.facility_name.lower()
            or q in x.supplier_name.lower()
        ]
    return [ProcurementRecommendationOut(**asdict(x)) for x in items]


@router.get("/insights", response_model=list[AIInsightOut])
def get_ai_insights(
    insight_type: str | None = Query(None),
    severity: str | None = Query(None),
    search: str | None = Query(None),
    db: Session = Depends(get_db),
):
    insights = generate_ai_insights(db)
    if insight_type:
        insights = [x for x in insights if x.insight_type == insight_type]
    if severity:
        insights = [x for x in insights if x.severity.lower() == severity.lower()]
    if search:
        q = search.lower()
        insights = [
            x
            for x in insights
            if q in x.title.lower()
            or q in x.medicine_affected.lower()
            or q in x.facility_affected.lower()
            or q in x.what_is_happening.lower()
        ]
    return [AIInsightOut(**asdict(i)) for i in insights]
