
import React from 'react';
import { X, Activity } from 'lucide-react';
import StockChart from './StockChart';

interface ScalpChartViewerProps {
  symbol: string;
  onClose: () => void;
}

const ScalpChartViewer: React.FC<ScalpChartViewerProps> = ({ symbol, onClose }) => {
  return (
    <div className="bg-slate-800/50 border border-blue-500/30 rounded-2xl p-4 h-full flex flex-col shadow-xl relative overflow-hidden animate-in fade-in slide-in-from-right-4">
      {/* Header */}
      <div className="flex justify-between items-center mb-4">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-blue-400" />
            {symbol} <span className="text-xs font-normal text-slate-400 bg-slate-800 px-2 py-1 rounded-full border border-slate-700">Scalp View</span>
          </h3>
        </div>
        
        <button 
          onClick={onClose}
          className="p-1.5 text-slate-400 hover:text-rose-500 bg-slate-900 hover:bg-slate-800 rounded-lg border border-slate-700 transition-colors"
          title="Close View"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-grow relative min-h-[350px] bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
         <StockChart symbol={symbol} />
      </div>
      
      <div className="mt-3 text-xs text-slate-500 flex items-center gap-2">
         <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></div>
         <span>Real-time TradingView data with active indicators.</span>
      </div>
    </div>
  );
};

export default ScalpChartViewer;
