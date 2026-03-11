"""
Phantom Inventory Detection using Federated Learning
======================================================
This module implements federated learning for detecting phantom inventory
in retail supply chains. Multiple clients (stores) train locally and only
model weights are shared with the central server.

FedAvg Technique:
- Each client trains a local model on their data
- Only model weights (not raw data) are sent to server
- Server aggregates weights using weighted averaging
- Updated global model is sent back to clients
"""

import os
import json
import numpy as np
import pandas as pd
from datetime import datetime
from typing import List, Dict, Any, Tuple
from dataclasses import dataclass, asdict
import pickle

# For the actual ML implementation
import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import DataLoader, TensorDataset
from sklearn.preprocessing import StandardScaler, LabelEncoder
from sklearn.model_selection import train_test_split

# Server components
@dataclass
class ModelWeights:
    """Container for model weights with metadata"""
    client_id: str
    round_number: int
    num_samples: int
    weights: Dict[str, np.ndarray]
    timestamp: str
    accuracy: float = 0.0
    loss: float = 0.0

class PhantomInventoryModel(nn.Module):
    """
    Neural network for phantom inventory detection.
    Input: Store inventory features (quantity, sales, returns, etc.)
    Output: Probability of phantom inventory (0-1)
    """
    def __init__(self, input_dim: int = 10):
        super(PhantomInventoryModel, self).__init__()
        self.network = nn.Sequential(
            nn.Linear(input_dim, 64),
            nn.ReLU(),
            nn.Dropout(0.3),
            nn.Linear(64, 32),
            nn.ReLU(),
            nn.Dropout(0.2),
            nn.Linear(32, 16),
            nn.ReLU(),
            nn.Linear(16, 1),
            nn.Sigmoid()
        )
    
    def forward(self, x):
        return self.network(x)
    
    def get_weights(self) -> Dict[str, np.ndarray]:
        """Extract model weights as numpy arrays"""
        return {k: v.cpu().detach().numpy() for k, v in self.state_dict().items()}
    
    def set_weights(self, weights: Dict[str, np.ndarray]):
        """Set model weights from numpy arrays"""
        state_dict = {k: torch.tensor(v, dtype=torch.float32) for k, v in weights.items()}
        self.load_state_dict(state_dict)

class LocalClient:
    """
    Represents a single client (store) in the federated learning setup.
    Each client trains locally and only shares model weights.
    """
    def __init__(self, client_id: str, data: pd.DataFrame):
        self.client_id = client_id
        self.data = data
        self.model = None
        self.scaler = StandardScaler()
        self.label_encoder = LabelEncoder()
        self.feature_columns = []
        self.is_trained = False
        
    def preprocess_data(self) -> Tuple[np.ndarray, np.ndarray]:
        """Preprocess the client's data for training"""
        # Define features for phantom inventory detection
        feature_cols = [
            'quantity', 'sales_last_30d', 'returns_last_30d',
            'stock_turnover', 'shelf_capacity', 'reorder_point',
            'lead_time_days', 'supplier_reliability', 'seasonality_factor',
            'price_elasticity'
        ]
        
        # Check if all required columns exist
        available_cols = [col for col in feature_cols if col in self.data.columns]
        self.feature_columns = available_cols
        
        if len(available_cols) < 3:
            # Generate synthetic features if data is limited
            self.data = self._generate_features()
            self.feature_columns = feature_cols
        
        X = self.data[feature_cols].values
        y = self.data['is_phantom'].values if 'is_phantom' in self.data.columns else np.zeros(len(X))
        
        # Handle missing values
        X = np.nan_to_num(X, nan=0.0)
        
        # Scale features
        X_scaled = self.scaler.fit_transform(X)
        
        return X_scaled, y
    
    def _generate_features(self) -> pd.DataFrame:
        """Generate synthetic features for demo purposes"""
        n = len(self.data)
        self.data['quantity'] = self.data.get('quantity', np.random.randint(0, 1000, n))
        self.data['sales_last_30d'] = np.random.randint(0, 500, n)
        self.data['returns_last_30d'] = np.random.randint(0, 50, n)
        self.data['stock_turnover'] = np.random.uniform(0.1, 10, n)
        self.data['shelf_capacity'] = np.random.randint(50, 500, n)
        self.data['reorder_point'] = np.random.randint(10, 100, n)
        self.data['lead_time_days'] = np.random.randint(1, 30, n)
        self.data['supplier_reliability'] = np.random.uniform(0.5, 1.0, n)
        self.data['seasonality_factor'] = np.random.uniform(0.5, 1.5, n)
        self.data['price_elasticity'] = np.random.uniform(0.1, 2.0, n)
        
        # Generate phantom inventory label (for supervised training)
        # Phantom inventory occurs when: high quantity + low sales + high returns
        self.data['is_phantom'] = (
            (self.data['quantity'] > self.data['quantity'].median()) &
            (self.data['sales_last_30d'] < self.data['sales_last_30d'].median()) &
            (self.data['returns_last_30d'] > self.data['returns_last_30d'].median())
        ).astype(int)
        
        return self.data
    
    def train_local(self, epochs: int = 5, batch_size: int = 32, learning_rate: float = 0.001) -> ModelWeights:
        """Train the model locally on client's data"""
        X, y = self.preprocess_data()
        
        # Initialize model if not exists
        if self.model is None:
            self.model = PhantomInventoryModel(input_dim=X.shape[1])
        
        # Prepare data loaders
        X_tensor = torch.tensor(X, dtype=torch.float32)
        y_tensor = torch.tensor(y, dtype=torch.float32).unsqueeze(1)
        
        dataset = TensorDataset(X_tensor, y_tensor)
        dataloader = DataLoader(dataset, batch_size=batch_size, shuffle=True)
        
        # Training setup
        criterion = nn.BCELoss()
        optimizer = optim.Adam(self.model.parameters(), lr=learning_rate)
        
        # Training loop
        self.model.train()
        total_loss = 0
        for epoch in range(epochs):
            epoch_loss = 0
            for batch_X, batch_y in dataloader:
                optimizer.zero_grad()
                outputs = self.model(batch_X)
                loss = criterion(outputs, batch_y)
                loss.backward()
                optimizer.step()
                epoch_loss += loss.item()
            
            total_loss += epoch_loss
        
        avg_loss = total_loss / (epochs * len(dataloader))
        
        # Calculate accuracy
        self.model.eval()
        with torch.no_grad():
            predictions = self.model(X_tensor)
            predicted_labels = (predictions > 0.5).float()
            accuracy = (predicted_labels == y_tensor).float().mean().item()
        
        self.is_trained = True
        
        # Return model weights
        return ModelWeights(
            client_id=self.client_id,
            round_number=0,
            num_samples=len(X),
            weights=self.model.get_weights(),
            timestamp=datetime.now().isoformat(),
            accuracy=accuracy,
            loss=avg_loss
        )
    
    def receive_global_model(self, weights: Dict[str, np.ndarray]):
        """Receive and apply global model weights from server"""
        if self.model is None:
            X, _ = self.preprocess_data()
            self.model = PhantomInventoryModel(input_dim=X.shape[1])
        
        self.model.set_weights(weights)
    
    def predict(self, X: np.ndarray) -> np.ndarray:
        """Make predictions using the current model"""
        if self.model is None:
            raise ValueError("Model not initialized. Train first.")
        
        X_scaled = self.scaler.transform(X)
        X_tensor = torch.tensor(X_scaled, dtype=torch.float32)
        
        self.model.eval()
        with torch.no_grad():
            predictions = self.model(X_tensor).numpy()
        
        return predictions

class FederatedServer:
    """
    Central server that coordinates federated learning.
    Aggregates model weights from clients using FedAvg.
    """
    def __init__(self):
        self.global_model = None
        self.client_weights: List[ModelWeights] = []
        self.current_round = 0
        self.history = []
        
    def initialize_global_model(self, input_dim: int = 10):
        """Initialize the global model"""
        self.global_model = PhantomInventoryModel(input_dim=input_dim)
        return self.global_model.get_weights()
    
    def receive_client_weights(self, weights: ModelWeights):
        """Receive weights from a client"""
        self.client_weights.append(weights)
        
    def federated_averaging(self) -> Dict[str, np.ndarray]:
        """
        Implement FedAvg: Aggregate model weights from multiple clients.
        Weighted average based on number of samples each client has.
        """
        if not self.client_weights:
            raise ValueError("No client weights to aggregate")
        
        # Calculate total samples
        total_samples = sum(w.num_samples for w in self.client_weights)
        
        # Initialize aggregated weights
        aggregated_weights = None
        total_accuracy = 0
        total_loss = 0
        
        for client_weight in self.client_weights:
            weight_factor = client_weight.num_samples / total_samples
            
            if aggregated_weights is None:
                aggregated_weights = {
                    k: v * weight_factor for k, v in client_weight.weights.items()
                }
            else:
                for k, v in client_weight.weights.items():
                    aggregated_weights[k] += v * weight_factor
            
            total_accuracy += client_weight.accuracy
            total_loss += client_weight.loss
        
        # Update global model
        if self.global_model is not None:
            self.global_model.set_weights(aggregated_weights)
        
        # Record history
        self.history.append({
            'round': self.current_round,
            'num_clients': len(self.client_weights),
            'avg_accuracy': total_accuracy / len(self.client_weights),
            'avg_loss': total_loss / len(self.client_weights),
            'timestamp': datetime.now().isoformat()
        })
        
        self.current_round += 1
        
        # Clear client weights for next round
        self.client_weights = []
        
        return aggregated_weights
    
    def detect_phantom_inventory(self, clients: List[LocalClient]) -> List[Dict[str, Any]]:
        """
        Use aggregated model to detect phantom inventory across all clients.
        """
        results = []
        
        for client in clients:
            X, y_true = client.preprocess_data()
            predictions = client.predict(X)
            
            # Identify phantom inventory items
            phantom_mask = predictions.flatten() > 0.5
            
            phantom_items = []
            for i, (is_phantom, prob) in enumerate(zip(phantom_mask, predictions.flatten())):
                if is_phantom:
                    item_data = {
                        'index': int(i),
                        'phantom_probability': float(prob),
                        'features': {col: float(X[i, j]) for j, col in enumerate(client.feature_columns)}
                    }
                    phantom_items.append(item_data)
            
            results.append({
                'client_id': client.client_id,
                'total_items': len(X),
                'phantom_items_count': len(phantom_items),
                'phantom_percentage': len(phantom_items) / len(X) * 100 if len(X) > 0 else 0,
                'phantom_items': phantom_items[:10]  # Top 10 for display
            })
        
        return results

def create_sample_data(num_stores: int = 5, items_per_store: int = 100) -> Dict[str, pd.DataFrame]:
    """
    Create sample retail inventory data for multiple stores.
    This simulates the distributed data that would exist in real FL setup.
    """
    store_data = {}
    
    store_names = [f"Store_{i:03d}" for i in range(1, num_stores + 1)]
    
    for store_name in store_names:
        np.random.seed(hash(store_name) % 2**32)
        
        data = {
            'sku': [f"SKU-{store_name}-{i:04d}" for i in range(items_per_store)],
            'product_name': [f"Product {i}" for i in range(items_per_store)],
            'quantity': np.random.randint(0, 1000, items_per_store),
            'sales_last_30d': np.random.randint(0, 500, items_per_store),
            'returns_last_30d': np.random.randint(0, 50, items_per_store),
            'stock_turnover': np.random.uniform(0.1, 10, items_per_store),
            'shelf_capacity': np.random.randint(50, 500, items_per_store),
            'reorder_point': np.random.randint(10, 100, items_per_store),
            'lead_time_days': np.random.randint(1, 30, items_per_store),
            'supplier_reliability': np.random.uniform(0.5, 1.0, items_per_store),
            'seasonality_factor': np.random.uniform(0.5, 1.5, items_per_store),
            'price_elasticity': np.random.uniform(0.1, 2.0, items_per_store),
            'category': np.random.choice(['Electronics', 'Clothing', 'Food', 'Home', 'Sports'], items_per_store),
        }
        
        # Create phantom inventory labels based on business rules
        # Phantom inventory: High stock + Low sales + High returns
        df = pd.DataFrame(data)
        df['is_phantom'] = (
            (df['quantity'] > df['quantity'].quantile(0.6)) &
            (df['sales_last_30d'] < df['sales_last_30d'].quantile(0.4)) &
            (df['returns_last_30d'] > df['returns_last_30d'].quantile(0.6))
        ).astype(int)
        
        store_data[store_name] = df
    
    return store_data

# Export for use in API
__all__ = [
    'PhantomInventoryModel',
    'LocalClient', 
    'FederatedServer',
    'ModelWeights',
    'create_sample_data'
]
