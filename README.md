# Phantom Inventory Detection with Federated Learning

A federated learning system for detecting phantom inventory in retail supply chains. Multiple stores (clients) train local models on their inventory data, and only model weights are shared with a central server for aggregation using the FedAvg technique.

## 🎯 Features

- **Federated Learning**: Train models locally on each store's data without sharing raw data
- **FedAvg Algorithm**: Weighted averaging of model weights from multiple clients
- **Phantom Detection**: Identify inventory that appears in systems but doesn't physically exist
- **Real-time Visualization**: Interactive dashboard showing federation progress and results
- **Dataset Support**: Upload CSV or Excel files for each client/store

## 🏗️ Architecture

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Store 1   │     │   Store 2   │     │   Store N   │
│  (Client)   │     │  (Client)   │     │  (Client)   │
│  [Dataset]  │     │  [Dataset]  │     │  [Dataset]  │
└──────┬──────┘     └──────┬──────┘     └──────┬──────┘
       │ Model Weights    │ Model Weights    │ Model Weights
       ▼                   ▼                   ▼
┌──────────────────────────────────────────────────────┐
│              Federated Server                        │
│         (FedAvg Aggregation)                         │
│         [Global Model]                               │
└──────────────────────────────────────────────────────┘
```

## 🚀 Quick Start

### Prerequisites

- Python 3.9+
- Node.js 18+
- Bun (for Next.js)

### 1. Start the Federated Learning Server

```bash
cd federated_learning
pip install -r requirements.txt
python api.py
```

The server will start on `http://localhost:5000`

### 2. Start the Next.js Frontend

```bash
bun install
bun dev
```

The frontend will be available at `http://localhost:3000`

## 📊 Workflow

### Step 1: Upload Dataset
- Upload CSV or Excel files containing inventory data for each store
- Or click "Create Sample Data" to generate demo data

### Step 2: Train Local Models
- Each client trains a neural network on their local data
- Only model weights (not raw data) are sent to the server

### Step 3: Run FedAvg
- Server aggregates weights from all clients using weighted averaging
- Updated global model is distributed back to all clients

### Step 4: Detect Phantom Inventory
- Run detection using the aggregated global model
- View results across all stores

## 📁 Project Structure

```
/
├── federated_learning/
│   ├── core.py              # Core FL algorithms (FedAvg, models, clients)
│   ├── api.py               # Flask API server
│   └── requirements.txt     # Python dependencies
├── src/
│   ├── app/
│   │   ├── page.tsx         # Main dashboard
│   │   ├── layout.tsx       # Root layout
│   │   └── globals.css      # Global styles
│   └── components/
│       ├── FederationDiagram.tsx
│       ├── ClientCard.tsx
│       ├── ResultsChart.tsx
│       ├── TrainingLog.tsx
│       └── UploadModal.tsx
└── README.md
```

## 🔧 API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/health` | GET | Health check |
| `/api/upload` | POST | Upload dataset for a client |
| `/api/sample` | POST | Create sample data |
| `/api/clients` | GET | List active clients |
| `/api/train/local/<client_id>` | POST | Train local model |
| `/api/federated/round` | POST | Run FedAvg round |
| `/api/detect` | POST | Detect phantom inventory |
| `/api/results` | GET | Get training results |

## 📊 Expected Dataset Format

CSV or Excel file with the following columns:

| Column | Description |
|--------|-------------|
| sku | Product SKU |
| product_name | Product name |
| quantity | Current stock quantity |
| sales_last_30d | Sales in last 30 days |
| returns_last_30d | Returns in last 30 days |
| stock_turnover | Inventory turnover rate |
| shelf_capacity | Maximum shelf capacity |
| reorder_point | Reorder threshold |
| lead_time_days | Supplier lead time |
| supplier_reliability | Supplier reliability score (0-1) |
| seasonality_factor | Seasonal adjustment (0.5-1.5) |
| price_elasticity | Price sensitivity (0.1-2.0) |

## 🧠 How FedAvg Works

1. **Local Training**: Each client trains a neural network on their local data
2. **Weight Submission**: Clients send model weights (not data) to the server
3. **Weighted Averaging**: Server aggregates weights: `w_global = Σ(n_k/n) * w_k`
4. **Model Distribution**: Updated global model is sent back to clients
5. **Iteration**: Repeat for multiple rounds until convergence

## 🔐 Privacy Benefits

- Raw inventory data never leaves the local store
- Only model weights (compressed representations) are shared
- Compliant with data privacy regulations

## 📈 Demo

The system includes sample data generation with 5 stores and 100 items each. Click "Create Sample Data" to start a demo:

1. Creates 5 store clients with synthetic inventory data
2. Trains local models on each store's data
3. Aggregates weights using FedAvg
4. Detects phantom inventory across all stores
