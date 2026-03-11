"use client";

import { useEffect, useRef } from "react";

interface DetectionResult {
  client_id: string;
  total_items: number;
  phantom_items_count: number;
  phantom_percentage: number;
}

interface Summary {
  total_stores: number;
  total_items: number;
  total_phantom_inventory: number;
  phantom_percentage: number;
}

interface ResultsChartProps {
  results: DetectionResult[];
  summary: Summary | null;
}

export default function ResultsChart({ results, summary }: ResultsChartProps) {
  const barRef = useRef<HTMLDivElement>(null);

  if (!results.length) return null;

  const maxItems = Math.max(...results.map(r => r.total_items));
  const maxPhantom = Math.max(...results.map(r => r.phantom_items_count));

  return (
    <div className="space-y-6">
      {/* Bar Chart */}
      <div ref={barRef} className="space-y-3">
        {results.map((result) => (
          <div key={result.client_id} className="space-y-1">
            <div className="flex justify-between text-sm">
              <span className="text-gray-300 font-medium">{result.client_id}</span>
              <span className="text-gray-400">
                {result.phantom_items_count} / {result.total_items} ({result.phantom_percentage.toFixed(1)}%)
              </span>
            </div>
            <div className="h-6 bg-gray-700/50 rounded-full overflow-hidden flex">
              {/* Total items bar */}
              <div 
                className="h-full bg-gray-600/50"
                style={{ width: `${(result.total_items / maxItems) * 100}%` }}
              />
              {/* Phantom items overlay */}
              <div 
                className="h-full bg-red-500/80"
                style={{ width: `${(result.phantom_items_count / maxItems) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Distribution Chart */}
      <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/10">
        <div className="text-center p-4 bg-gray-800/30 rounded-xl">
          <div className="text-3xl font-bold text-white mb-1">
            {results.length}
          </div>
          <div className="text-sm text-gray-400">Stores Analyzed</div>
        </div>
        <div className="text-center p-4 bg-gray-800/30 rounded-xl">
          <div className="text-3xl font-bold text-red-400 mb-1">
            {summary?.total_phantom_inventory || 0}
          </div>
          <div className="text-sm text-gray-400">Phantom Items</div>
        </div>
      </div>

      {/* Risk Distribution */}
      <div className="pt-4 border-t border-white/10">
        <h3 className="text-sm font-medium text-gray-400 mb-3">Risk Distribution</h3>
        <div className="flex gap-2">
          {results.map((result) => (
            <div 
              key={result.client_id}
              className="flex-1 p-2 rounded-lg text-center"
              style={{ 
                backgroundColor: result.phantom_percentage > 15 
                  ? 'rgba(239, 68, 68, 0.2)' 
                  : result.phantom_percentage > 5 
                    ? 'rgba(245, 158, 11, 0.2)' 
                    : 'rgba(34, 197, 94, 0.2)'
              }}
            >
              <div className="text-xs text-gray-400 truncate">{result.client_id.replace('Store_', 'S')}</div>
              <div className={`
                text-lg font-bold
                ${result.phantom_percentage > 15 ? 'text-red-400' : result.phantom_percentage > 5 ? 'text-amber-400' : 'text-green-400'}
              `}>
                {result.phantom_percentage.toFixed(0)}%
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
