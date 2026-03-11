"use client";

import { useState } from "react";

interface Client {
  client_id: string;
  records: number;
  is_trained: boolean;
}

interface FederationDiagramProps {
  clients: Client[];
  currentRound: number;
}

export default function FederationDiagram({ clients, currentRound }: FederationDiagramProps) {
  const [activeFlow, setActiveFlow] = useState<string | null>(null);

  return (
    <div className="bg-white/5 backdrop-blur-sm rounded-2xl p-6 border border-white/10">
      <h2 className="text-xl font-semibold text-white mb-6 flex items-center gap-2">
        <svg className="w-5 h-5 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
        </svg>
        Federated Learning Architecture
      </h2>
      
      <div className="relative">
        {/* Central Server */}
        <div className="flex justify-center mb-8">
          <div className={`
            relative p-6 rounded-2xl border-2 transition-all duration-500
            ${currentRound > 0 
              ? 'bg-gradient-to-br from-purple-600 to-cyan-600 border-purple-400 shadow-lg shadow-purple-500/30' 
              : 'bg-gray-800/50 border-gray-600'}
          `}>
            <div className="text-center">
              <div className="w-16 h-16 mx-auto mb-2 bg-white/20 rounded-full flex items-center justify-center">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01" />
                </svg>
              </div>
              <div className="text-white font-semibold">Federated Server</div>
              <div className="text-xs text-gray-300">FedAvg Aggregation</div>
              {currentRound > 0 && (
                <div className="mt-2 px-3 py-1 bg-white/20 rounded-full text-xs text-white">
                  Round {currentRound}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Connection Lines */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ top: '120px', height: 'calc(100% - 120px)' }}>
          {clients.slice(0, 5).map((_, index) => {
            const angle = (index / Math.min(clients.length, 5)) * Math.PI - Math.PI / 2;
            const x = 50 + 40 * Math.cos(angle);
            const y = 100;
            return (
              <line
                key={index}
                x1="50%"
                y1="0%"
                x2={`${x}%`}
                y2={`${y}%`}
                stroke={currentRound > 0 ? "#8b5cf6" : "#4b5563"}
                strokeWidth="2"
                strokeDasharray="5,5"
                className="opacity-50"
              />
            );
          })}
        </svg>

        {/* Client Nodes */}
        <div className="grid grid-cols-5 gap-4">
          {clients.slice(0, 5).map((client, index) => (
            <div
              key={client.client_id}
              className={`
                p-4 rounded-xl border-2 transition-all duration-500
                ${client.is_trained 
                  ? 'bg-gradient-to-br from-green-600/50 to-emerald-600/50 border-green-400' 
                  : 'bg-gray-800/30 border-gray-600'}
              `}
            >
              <div className="text-center">
                <div className={`
                  w-10 h-10 mx-auto mb-2 rounded-full flex items-center justify-center
                  ${client.is_trained ? 'bg-green-500/30' : 'bg-gray-700'}
                `}>
                  {client.is_trained ? (
                    <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  )}
                </div>
                <div className="text-white text-sm font-medium truncate">{client.client_id}</div>
                <div className="text-xs text-gray-400">{client.records} items</div>
              </div>
            </div>
          ))}
        </div>

        {/* Flow Animation */}
        {currentRound > 0 && (
          <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-2xl">
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 bg-cyan-400 rounded-full animate-ping" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 bg-purple-400 rounded-full animate-pulse" />
          </div>
        )}

        {/* Legend */}
        <div className="flex justify-center gap-6 mt-6 text-xs">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-green-400 rounded-full" />
            <span className="text-gray-400">Trained</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-gray-500 rounded-full" />
            <span className="text-gray-400">Pending</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-purple-400 rounded-full" />
            <span className="text-gray-400">Aggregated</span>
          </div>
        </div>
      </div>
    </div>
  );
}
