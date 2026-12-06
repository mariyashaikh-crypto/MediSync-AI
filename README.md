# MediSync AI — AI-Powered Medicine Supply Intelligence Platform

> **Disclaimer:** MediSync AI is a **simulated healthcare supply-chain decision-support prototype** populated with synthetic facility, supplier, and inventory data. It is intended for demonstration and academic/engineering evaluation only and is **not** a clinically validated production system.

---

## 1. Project Overview

**MediSync AI** is a full-stack medicine supply-chain intelligence platform that helps multi-facility healthcare networks prevent critical medicine shortages, minimize expiry wastage, optimize inter-facility redistribution, and plan net procurement intelligently.

---

## 2. Real-World Problem Statement

Hospital networks and regional clinics routinely suffer from simultaneous **localized stockouts** and **expiry wastage**:
- One hospital may face an emergency stockout before a supplier shipment can arrive, while a nearby sister facility holds surplus stock—some of which is approaching expiration.
- Standard reorder thresholds often ignore demand trends, batch-level expiry dates, cold-chain transit constraints, and already-approved internal transfers, leading to duplicate external purchase orders and preventable wastage.

---

## 3. Proposed Solution

MediSync AI unifies facility inventory tracking with five interconnected deterministic intelligence engines:
1. **Predictive Stockout Intelligence** — Computes 7-day/14-day rolling averages, 14-day linear demand trends, statistical + policy safety stock, days until stockout, predicted stockout dates, and detects shortages expected *before* supplier replenishment arrives.
2. **Medicine Expiry Intelligence** — Monitors batch shelf-life, enforces FEFO (First Expiry, First Out) consumption sequencing, estimates units/value at risk of expiring unused, and blocks expired or ultra-short-life batches from transfers.
3. **Smart Resource Redistribution** — Matches shortage facilities with safe donor surplus above safety stock, validates cold-chain and transit-time constraints, ranks opportunities by urgency and wastage savings, prevents duplicate/conflicting proposals, and supports simulated approval/dispatch/completion with atomic database updates.
4. **Intelligent Procurement Planning** — Calculates net purchase orders by accounting for usable stock, active incoming purchase orders, approved incoming transfers, and safe redistribution capacity without double-counting.
5. **AI Decision Intelligence** — Converts algorithmic findings into structured, auditable explanations detailing what is happening, why it is occurring, supporting metrics, recommended actions, expected benefits, and limitations.

---

## 4. Core Features

- **Executive Overview Dashboard**: Live KPIs, 14-day consumption trends, facility & category distributions, risk breakdown charts, alerts, and actionable recommendations.
- **Healthcare Facility Management**: Multi-site directory, facility creation/editing, and per-facility batch inventory inspection.
- **Medicine & Batch Inventory Control**: Searchable, filterable batch ledger and medicine catalog with CRUD operations and validation guards.
- **End-to-End Redistribution & Procurement Simulation**: Simulated approval/rejection/completion workflows that atomically update donor and recipient inventories and recalculate downstream predictions immediately.

---

## 5. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Recharts, Lucide React |
| **Backend** | Python, FastAPI, Pydantic v2, Uvicorn |
| **Database & ORM** | SQLite, SQLAlchemy 2.0 |
| **Analytics & Forecasting** | Pandas, NumPy |

---

## 6. System Architecture

```text
MediSync AI/
├── backend/
│   ├── app/
│   │   ├── main.py                 # FastAPI app, CORS, lifespan seeding & sync
│   │   ├── database.py             # SQLite + SQLAlchemy engine & session management
│   │   ├── models.py               # 8 relational tables with check constraints
│   │   ├── schemas.py              # Pydantic validation & response schemas
│   │   ├── helpers.py              # Shared serialization & batch status utilities
│   │   ├── seed.py                 # Deterministic synthetic healthcare dataset
│   │   ├── routers/                # dashboard, facilities, medicines, inventory, consumption, supply_chain, intelligence
│   │   └── services/               # stockout_engine, expiry_engine, redistribution_engine, procurement_engine, ai_explainer
│   ├── tests/
│   │   └── test_medisync_suite.py  # End-to-end workflows & 10 edge-case tests
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/client.ts           # Typed REST API client
│   │   ├── types/index.ts          # Shared TypeScript interfaces
│   │   ├── components/             # Layout, KpiCard, StatusBadge, ConfirmDialog, Modals
│   │   └── pages/                  # Overview, Facilities, FacilityDetail, Inventory, 5 Intelligence pages, Settings
│   ├── package.json
│   └── vite.config.ts              # Proxies /api -> http://127.0.0.1:8000
├── .gitignore
└── README.md
```

---

## 7. Installation & Running Locally

### Prerequisites
- Python 3.11+ (tested on Python 3.15.2)
- Node.js 18+ and npm (tested on Node v24.19.0 / npm 11.17.0)

### 1. Backend Setup & Launch
```bash
cd backend
python -m venv .venv

# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000
```
- Backend API: `http://127.0.0.1:8000`
- Interactive Swagger Docs: `http://127.0.0.1:8000/docs`

### 2. Frontend Setup & Launch
```bash
cd frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```
- Frontend Dashboard: `http://127.0.0.1:5173/`

### 3. Production Frontend Build
```bash
cd frontend
npm run build
```

---

## 8. API Documentation

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/health` | `GET` | Service health and phase indicator |
| `/api/dashboard/overview` | `GET` | Aggregated KPIs, charts, alerts, and recommended actions |
| `/api/facilities` | `GET`, `POST` | List or register healthcare facilities |
| `/api/facilities/{id}` | `GET`, `PUT`, `DELETE` | Facility details with batch ledger |
| `/api/medicines` | `GET`, `POST` | Search/filter medicines or add a new SKU |
| `/api/inventory/batches` | `GET`, `POST` | Filter batches or add an inventory batch |
| `/api/inventory/batches/{id}` | `PUT`, `DELETE` | Update or remove a batch |
| `/api/consumption` | `GET`, `POST` | Historical daily consumption records |
| `/api/supply-chain/suppliers` | `GET` | Approved pharmaceutical suppliers and lead times |
| `/api/supply-chain/routes` | `GET` | Inter-facility transport lanes and cold-chain metadata |
| `/api/supply-chain/transfers` | `GET`, `POST` | Transfer proposals with safety-stock validation |
| `/api/supply-chain/transfers/{id}` | `PATCH` | Approve, dispatch, complete (atomic stock move), or reject |
| `/api/supply-chain/procurements` | `GET`, `POST` | Purchase orders |
| `/api/supply-chain/procurements/{id}` | `PATCH` | Update PO status (receiving adds new batch stock) |
| `/api/intelligence/stockouts` | `GET` | Predictive stockout intelligence |
| `/api/intelligence/expiry` | `GET` | Batch expiry & FEFO wastage analysis |
| `/api/intelligence/redistribution/opportunities` | `GET` | Live ranked transfer opportunities |
| `/api/intelligence/redistribution/sync` | `POST` | Generate & persist non-duplicate transfer proposals |
| `/api/intelligence/procurement` | `GET` | Intelligent net procurement recommendations |
| `/api/intelligence/insights` | `GET` | Explainable AI insights with supporting data |

---

## 9. Simulated Data & Challenge Scenario

On first startup, [seed.py](backend/app/seed.py) deterministically populates:
- **3 Healthcare Facilities**: `FAC-A` (Metro General Hospital), `FAC-B` (Northside Community Clinic), `FAC-C` (Harbor Regional Medical Center).
- **10 Medicine Types** across 7 therapeutic categories, including the challenge scenario:
  - **FAC-A**: `MED-X`: 5 units, `MED-Y`: 80 units, `MED-Z`: 20 units
  - **FAC-B**: `MED-X`: 100 units, `MED-Y`: 10 units, `MED-Z`: 15 units
  - **FAC-C**: `MED-X`: 20 units, `MED-Y`: 15 units, `MED-Z`: 120 units
- **35 Inventory Batches** including near-expiry surplus batches, one expired batch (`BAT-C-004-EXP`), and one ultra-short shelf-life batch (`BAT-B-007-SHORT`) to verify safety guards.
- **30 Days of Historical Consumption** per facility/medicine with steady, increasing, seasonal spike, and volatile demand patterns.

---

## 10. Testing Instructions

Run the automated backend unit & integration suite (isolated temporary SQLite DB, tests all workflows and 10 edge cases):
```bash
cd backend
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

---

## 11. Limitations & Future Improvements

- **Deterministic Prototype Scope**: Uses synthetic data, single-tier SQLite storage, and simulated approval controls without user authentication/RBAC.
- **Forecasting Model**: Uses 14-day trend-adjusted rolling averages rather than external seasonal/epidemiological ML models (e.g., Prophet/XGBoost).
- **Future Enhancements**: Role-based access control, HL7/FHIR or ERP webhook integration, multi-stop vehicle routing optimization, and automated scheduled batch expiry alerts.
