"use client";

import { useEffect, useRef } from "react";

interface TrainingLogProps {
  logs: string[];
}

export default function TrainingLog({ logs }: TrainingLogProps) {
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className="bg-black/40 backdrop-blur-sm rounded-2xl p-4 border border-white/10">
      <h2 className="text-lg font-semibold text-white mb-3 flex items-center gap-2">
        <svg className="w-5 h-5 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        Training Log
      </h2>
      
      <div 
        ref={logRef}
        className="h-64 overflow-y-auto bg-gray-900/50 rounded-lg p-3 font-mono text-xs"
      >
        {logs.length === 0 ? (
          <div className="text-gray-500 italic">
            Waiting for actions...<br />
            Click a button to start federated learning
          </div>
        ) : (
          logs.map((log, index) => (
            <div 
              key={index} 
              className={`mb-1 ${
                log.includes('Error') ? 'text-red-400' :
                log.includes('complete') ? 'text-green-400' :
                log.includes('Training') ? 'text-purple-400' :
                'text-gray-300'
              }`}
            >
              {log}
            </div>
          ))
        )}
        {logs.length > 0 && (
          <div className="text-cyan-400 animate-pulse">▋</div>
        )}
      </div>
    </div>
  );
}
