"use client";

import { useState, useEffect, useCallback } from "react";
import FederationDiagram from "@/components/FederationDiagram";
import ClientCard from "@/components/ClientCard";
import ResultsChart from "@/components/ResultsChart";
import UploadModal from "@/components/UploadModal";
import TrainingLog from "@/components/TrainingLog";

interface Client {
  client_id: string;
  records: number;
  is_trained: boolean;
}

interface DetectionResult {
  client_id: string;
  total_items: number;
  phantom_items_count: number;
  phantom_percentage: number;
  phantom_items: any[];
}

interface Summary {
  total_stores: number;
  total_items: number;
  total_phantom_inventory: number;
  phantom_percentage: number;
}

interface HistoryEntry {
  round: number;
  num_clients: number;
  avg_accuracy: number;
  avg_loss: number;
  timestamp: string;
}

export default function Home() {
  const [clients, setClients] = useState<Client[]>([]);
  const [results, setResults] = useState<DetectionResult[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [currentRound, setCurrentRound] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [trainingLogs, setTrainingLogs] = useState<string[]>([]);

  const addLog = (message: string) => {
    setTrainingLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${message}`]);
  };

  const fetchClients = async () => {
    try {
      const res = await fetch("http://localhost:5000/api/clients");
      const data = await res.json();
      setClients(data.clients);
    } catch (error) {
      console.error("Error fetching clients:", error);
    }
  };

  const fetchResults = async () => {
    try {
      const res = await fetch("http://localhost:5000/api/results");
      const data = await res.json();
      setCurrentRound(data.current_round);
      setHistory(data.history);
    } catch (error) {
      console.error("Error fetching results:", error);
    }
  };

  const createSampleData = async () => {
    setIsLoading(true);
    addLog("Creating sample data for demonstration...");
    try {
      const res = await fetch("http://localhost:5000/api/sample", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ num_stores: 5, items_per_store: 100 }),
      });
      const data = await res.json();
      addLog(`Created ${data.num_clients} client stores with ${data.items_per_store} items each`);
      await fetchClients();
      await fetchResults();
    } catch (error) {
      addLog(`Error: ${error}`);
    }
    setIsLoading(false);
  };

  const runLocalTraining = async () => {
    setIsLoading(true);
    addLog("Starting local model training for all clients...");
    
    for (const client of clients) {
      addLog(`Training local model for ${client.client_id}...`);
      try {
        await fetch(`http://localhost:5000/api/train/local/${client.client_id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ epochs: 5 }),
        });
        addLog(`${client.client_id}: Training complete, weights sent to server`);
      } catch (error) {
        addLog(`Error training ${client.client_id}: ${error}`);
      }
    }
    
    await fetchClients();
    addLog("All local training completed. Weights aggregated using FedAvg.");
    setIsLoading(false);
  };

  const runFederatedRound = async () => {
    setIsLoading(true);
    addLog("Executing federated averaging (FedAvg)...");
    try {
      const res = await fetch("http://localhost:5000/api/federated/round", {
        method: "POST",
      });
      const data = await res.json();
      addLog(`Federated round ${data.round} completed`);
      addLog(`Global model accuracy: ${data.history?.[0]?.avg_accuracy?.toFixed(4) || "N/A"}`);
      await fetchResults();
    } catch (error) {
      addLog(`Error: ${error}`);
    }
    setIsLoading(false);
  };

  const runDetection = async () => {
    setIsLoading(true);
    addLog("Running phantom inventory detection across all stores...");
    try {
      const res = await fetch("http://localhost:5000/api/detect", {
        method: "POST",
      });
      const data = await res.json();
      setResults(data.detection_results);
      setSummary(data.summary);
      addLog(`Detection complete: Found ${data.summary.total_phantom_inventory} phantom items`);
    } catch (error) {
      addLog(`Error: ${error}`);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    const loadData = async () => {
      await fetchClients();
      await fetchResults();
    };
    loadData();
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      {/* Header */}
      <header className="border-b border-white/10 bg-black/20 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-cyan-400 to-purple-500 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z" />
                </svg>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white">Phantom Inventory Detection</h1>
                <p className="text-sm text-cyan-400">Federated Learning with FedAvg</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className="text-2xl font-bold text-white">{currentRound}</div>
                <div className="text-xs text-gray-400">Federated Rounds</div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold text-white">{clients.length}</div>
                <div className="text-xs text-gray-400">Active Clients</div>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Control Panel */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <button
            onClick={createSampleData}
            disabled={isLoading}
            className="p-4 bg-gradient-to-r from-cyan-500 to-blue-600 rounded-xl text-white font-medium hover:from-cyan-600 hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Create Sample Data
            </div>
          </button>
          
          <button
            onClick={runLocalTraining}
            disabled={isLoading || clients.length === 0}
            className="p-4 bg-gradient-to-r from-purple-500 to-pink-600 rounded-xl text-white font-medium hover:from-purple-600 hover:to-pink-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              Train Local Models
            </div>
          </button>
          
          <button
            onClick={runFederatedRound}
            disabled={isLoading || clients.length === 0}
            className="p-4 bg-gradient-to-r from-amber-500 to-orange-600 rounded-xl text-white font-medium hover:from-amber-600 hover:to-orange-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Run FedAvg
            </div>
          </button>
          
          <button
            onClick={runDetection}
            disabled={isLoading || clients.length === 0}
            className="p-4 bg-gradient-to-r from-green-500 to-emerald-600 rounded-xl text-white font-medium hover:from-green-600 hover:to-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              Detect Phantom
            </div>
          </button>
        </div>

        {/* Federation Diagram */}
        <div className="mb-8">
          <FederationDiagram clients={clients} currentRound={currentRound} />
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column - Clients */}
          <div className="lg:col-span-2 space-y-6">
            {/* Client Cards */}
            <div className="bg-white/5 backdrop-blur-sm rounded-2xl p-6 border border-white/10">
              <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
                <svg className="w-5 h-5 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
                Store Clients
              </h2>
              {clients.length === 0 ? (
                <div className="text-center py-12 text-gray-400">
                  <svg className="w-16 h-16 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                  </svg>
                  <p>No clients connected</p>
                  <p className="text-sm">Upload datasets or create sample data to begin</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {clients.map((client) => (
                    <ClientCard key={client.client_id} client={client} results={results.find(r => r.client_id === client.client_id)} />
                  ))}
                </div>
              )}
            </div>

            {/* Results Chart */}
            {results.length > 0 && (
              <div className="bg-white/5 backdrop-blur-sm rounded-2xl p-6 border border-white/10">
                <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                  Detection Results
                </h2>
                <ResultsChart results={results} summary={summary} />
              </div>
            )}
          </div>

          {/* Right Column - Training Logs */}
          <div className="space-y-6">
            <TrainingLog logs={trainingLogs} />
            
            {/* Summary Stats */}
            {summary && (
              <div className="bg-white/5 backdrop-blur-sm rounded-2xl p-6 border border-white/10">
                <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Summary
                </h2>
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-400">Total Stores</span>
                    <span className="text-2xl font-bold text-white">{summary.total_stores}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-400">Total Items</span>
                    <span className="text-2xl font-bold text-white">{summary.total_items.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-400">Phantom Inventory</span>
                    <span className="text-2xl font-bold text-red-400">{summary.total_phantom_inventory}</span>
                  </div>
                  <div className="pt-4 border-t border-white/10">
                    <div className="flex justify-between items-center">
                      <span className="text-gray-400">Phantom Rate</span>
                      <span className="text-3xl font-bold text-amber-400">{summary.phantom_percentage.toFixed(1)}%</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
