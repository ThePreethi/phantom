"""
Federated Learning API Server
=============================
REST API for federated learning phantom inventory detection.
Handles dataset uploads, model training, weight aggregation, and detection.
"""

from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
from werkzeug.utils import secure_filename
import os
import json
import pandas as pd
import numpy as np
import pickle
from datetime import datetime
from typing import Dict, List, Any

from core import (
    LocalClient, 
    FederatedServer, 
    ModelWeights, 
    create_sample_data,
    PhantomInventoryModel
)

app = Flask(__name__)
CORS(app)

# Configuration
UPLOAD_FOLDER = 'uploads'
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = 50 * 1024 * 1024  # 50MB max file size

# Global state
federated_server = FederatedServer()
clients: Dict[str, LocalClient] = {}
training_history = []

def save_state():
    """Save federated learning state to disk"""
    state = {
        'server_history': federated_server.history,
        'current_round': federated_server.current_round,
        'clients': list(clients.keys())
    }
    with open('state.json', 'w') as f:
        json.dump(state, f, indent=2)

@app.route('/')
def index():
    """Root endpoint"""
    return jsonify({
        'service': 'Federated Learning Phantom Inventory Detection',
        'version': '1.0.0',
        'endpoints': {
            'health': '/api/health',
            'upload_dataset': '/api/upload',
            'create_sample': '/api/sample',
            'get_clients': '/api/clients',
            'local_train': '/api/train/local/<client_id>',
            'federated_round': '/api/federated/round',
            'aggregate': '/api/federated/aggregate',
            'detect': '/api/detect',
            'results': '/api/results'
        }
    })

@app.route('/api/health')
def health():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'timestamp': datetime.now().isoformat(),
        'active_clients': len(clients),
        'federated_round': federated_server.current_round
    })

@app.route('/api/upload', methods=['POST'])
def upload_dataset():
    """
    Upload dataset for a specific client/store.
    Accepts CSV or Excel files.
    """
    try:
        if 'file' not in request.files:
            return jsonify({'error': 'No file provided'}), 400
        
        file = request.files['file']
        client_id = request.form.get('client_id', f'Client_{len(clients) + 1}')
        
        if file.filename == '':
            return jsonify({'error': 'Empty filename'}), 400
        
        # Save uploaded file
        filename = secure_filename(f"{client_id}_{file.filename}")
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(filepath)
        
        # Load data based on file type
        if filename.endswith('.csv'):
            df = pd.read_csv(filepath)
        elif filename.endswith(('.xlsx', '.xls')):
            df = pd.read_excel(filepath)
        else:
            return jsonify({'error': 'Unsupported file format. Use CSV or Excel.'}), 400
        
        # Create or update client
        clients[client_id] = LocalClient(client_id, df)
        
        return jsonify({
            'message': 'Dataset uploaded successfully',
            'client_id': client_id,
            'records': len(df),
            'columns': list(df.columns)
        })
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/sample', methods=['POST'])
def create_sample():
    """
    Create sample data for demo purposes.
    """
    try:
        data = request.json or {}
        num_stores = data.get('num_stores', 5)
        items_per_store = data.get('items_per_store', 100)
        
        # Generate sample data
        store_data = create_sample_data(num_stores, items_per_store)
        
        # Create clients
        for store_name, df in store_data.items():
            clients[store_name] = LocalClient(store_name, df)
        
        # Initialize global model
        federated_server.initialize_global_model()
        
        return jsonify({
            'message': 'Sample data created',
            'num_clients': len(clients),
            'items_per_store': items_per_store,
            'clients': list(clients.keys())
        })
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/clients')
def get_clients():
    """Get list of active clients"""
    return jsonify({
        'clients': [
            {
                'client_id': client_id,
                'records': len(client.data),
                'is_trained': client.is_trained
            }
            for client_id, client in clients.items()
        ]
    })

@app.route('/api/train/local/<client_id>', methods=['POST'])
def train_local(client_id: str):
    """
    Train model locally for a specific client.
    Returns model weights (not raw data).
    """
    try:
        if client_id not in clients:
            return jsonify({'error': 'Client not found'}), 404
        
        client = clients[client_id]
        data = request.json or {}
        
        # Training parameters
        epochs = data.get('epochs', 5)
        batch_size = data.get('batch_size', 32)
        learning_rate = data.get('learning_rate', 0.001)
        
        # Local training
        model_weights = client.train_local(
            epochs=epochs,
            batch_size=batch_size,
            learning_rate=learning_rate
        )
        
        # Send weights to server
        federated_server.receive_client_weights(model_weights)
        
        return jsonify({
            'message': 'Local training completed',
            'client_id': client_id,
            'weights_sent': True,
            'metrics': {
                'accuracy': model_weights.accuracy,
                'loss': model_weights.loss,
                'num_samples': model_weights.num_samples
            }
        })
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/federated/round', methods=['POST'])
def federated_round():
    """
    Execute one round of federated learning:
    1. Aggregate client weights using FedAvg
    2. Distribute global model to all clients
    """
    try:
        if not clients:
            return jsonify({'error': 'No clients available'}), 400
        
        if federated_server.current_round == 0 and federated_server.global_model is None:
            # Initialize global model
            sample_client = next(iter(clients.values()))
            X, _ = sample_client.preprocess_data()
            federated_server.initialize_global_model(input_dim=X.shape[1])
        
        # Aggregate weights using FedAvg
        global_weights = federated_server.federated_averaging()
        
        # Distribute to all clients
        for client in clients.values():
            client.receive_global_model(global_weights)
        
        # Save state
        save_state()
        
        return jsonify({
            'message': 'Federated round completed',
            'round': federated_server.current_round - 1,
            'num_clients_participated': len(federated_server.history[-1]) if federated_server.history else 0,
            'global_model_updated': True,
            'history': federated_server.history[-5:] if federated_server.history else []
        })
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/detect', methods=['POST'])
def detect_phantom():
    """
    Detect phantom inventory across all clients using the global model.
    """
    try:
        if not clients:
            return jsonify({'error': 'No clients available'}), 400
        
        # Run detection
        results = federated_server.detect_phantom_inventory(list(clients.values()))
        
        # Summary statistics
        total_items = sum(r['total_items'] for r in results)
        total_phantom = sum(r['phantom_items_count'] for r in results)
        
        return jsonify({
            'detection_results': results,
            'summary': {
                'total_stores': len(results),
                'total_items': total_items,
                'total_phantom_inventory': total_phantom,
                'phantom_percentage': (total_phantom / total_items * 100) if total_items > 0 else 0
            }
        })
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/results')
def get_results():
    """Get current federated learning results and history"""
    return jsonify({
        'current_round': federated_server.current_round,
        'history': federated_server.history,
        'clients': list(clients.keys()),
        'training_complete': federated_server.current_round > 0
    })

@app.route('/api/export/<client_id>')
def export_client_results(client_id: str):
    """Export detection results for a specific client as CSV"""
    try:
        if client_id not in clients:
            return jsonify({'error': 'Client not found'}), 404
        
        client = clients[client_id]
        X, y_true = client.preprocess_data()
        predictions = client.predict(X)
        
        # Create results dataframe
        results_df = client.data.copy()
        results_df['phantom_probability'] = predictions.flatten()
        results_df['predicted_phantom'] = (predictions.flatten() > 0.5).astype(int)
        
        # Save to CSV
        output_path = f'results_{client_id}.csv'
        results_df.to_csv(output_path, index=False)
        
        return send_file(output_path, as_attachment=True)
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
