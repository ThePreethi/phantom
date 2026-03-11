"use client";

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
}

interface ClientCardProps {
  client: Client;
  results?: DetectionResult;
}

export default function ClientCard({ client, results }: ClientCardProps) {
  const phantomPercentage = results?.phantom_percentage || 0;
  const isHighRisk = phantomPercentage > 15;

  return (
    <div className={`
      p-4 rounded-xl border transition-all
      ${client.is_trained 
        ? 'bg-green-500/10 border-green-500/30 hover:border-green-400' 
        : 'bg-gray-800/30 border-gray-700 hover:border-gray-600'}
    `}>
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className={`
            w-8 h-8 rounded-lg flex items-center justify-center
            ${client.is_trained ? 'bg-green-500/20' : 'bg-gray-700'}
          `}>
            <svg className={`w-4 h-4 ${client.is_trained ? 'text-green-400' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
          <div>
            <div className="font-medium text-white">{client.client_id}</div>
            <div className="text-xs text-gray-400">{client.records} inventory items</div>
          </div>
        </div>
        <div className={`
          px-2 py-1 rounded-full text-xs font-medium
          ${client.is_trained 
            ? 'bg-green-500/20 text-green-400' 
            : 'bg-gray-700 text-gray-400'}
        `}>
          {client.is_trained ? 'Trained' : 'Pending'}
        </div>
      </div>

      {results && (
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-gray-400">Phantom Items</span>
            <span className={`font-medium ${isHighRisk ? 'text-red-400' : 'text-white'}`}>
              {results.phantom_items_count}
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-400">Risk Level</span>
            <span className={`
              font-medium
              ${isHighRisk ? 'text-red-400' : phantomPercentage > 5 ? 'text-amber-400' : 'text-green-400'}
            `}>
              {isHighRisk ? 'High' : phantomPercentage > 5 ? 'Medium' : 'Low'}
            </span>
          </div>
          <div className="pt-2">
            <div className="flex justify-between text-xs text-gray-500 mb-1">
              <span>Phantom Rate</span>
              <span className={isHighRisk ? 'text-red-400' : 'text-gray-400'}>
                {phantomPercentage.toFixed(1)}%
              </span>
            </div>
            <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
              <div 
                className={`h-full rounded-full transition-all ${
                  isHighRisk ? 'bg-red-500' : phantomPercentage > 5 ? 'bg-amber-500' : 'bg-green-500'
                }`}
                style={{ width: `${Math.min(phantomPercentage, 100)}%` }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
