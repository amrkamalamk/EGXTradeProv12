
import React, { useState, useEffect } from 'react';
import { Search, Loader2, AlertCircle, List, ChevronDown, ChevronUp, RefreshCw } from 'lucide-react';
import { fetchOTCList } from '../services/geminiService';
import { OTCStock } from '../types';
import clsx from 'clsx';

const OTCSection: React.FC = () => {
  const [stocks, setStocks] = useState<OTCStock[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await fetchOTCList();
      setStocks(data);
      setHasLoaded(true);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  // Load data only when first opened to save resources
  useEffect(() => {
    if (isOpen && !hasLoaded && !loading) {
      loadData();
    }
  }, [isOpen]);

  const filteredStocks = stocks.filter(s => 
    s.symbol.toLowerCase().includes(search.toLowerCase()) || 
    s.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="bg-slate-800/30 border border-slate-700/50 rounded-2xl overflow-hidden mb-6">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="w-full p-4 flex items-center justify-between hover:bg-slate-700/20 transition-colors text-left"
      >
        <div className="flex items-center gap-2 text-amber-400 font-bold uppercase tracking-wider text-sm">
           <List className="w-4 h-4" />
           OTC Market Checker
        </div>
        <div className="flex items-center gap-2">
            <div className="text-slate-400 bg-slate-800/50 p-1 rounded-lg border border-slate-700/50">
                {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
        </div>
      </button>

      {/* Use hidden class to preserve state when collapsed */}
      <div className={clsx("border-t border-slate-700/50", isOpen ? "block" : "hidden")}>
         <div className="p-4">
            <div className="bg-blue-900/20 border border-blue-500/30 rounded-lg p-3 mb-4 flex gap-3 items-start">
                <AlertCircle className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
                <div className="text-xs text-blue-200">
                Trades <strong>Mon & Wed</strong> only (approx 11:30-12:00).
                </div>
            </div>

            <div className="relative mb-4">
                <Search className="absolute left-3 top-2.5 text-slate-500 w-4 h-4" />
                <input 
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Symbol..."
                className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-9 pr-4 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
                />
            </div>

            <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-900/50 min-h-[200px] max-h-[300px] relative">
                {loading ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-500">
                        <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
                        <span className="text-xs">Scanning List...</span>
                    </div>
                ) : filteredStocks.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-48 text-slate-500 text-xs gap-2">
                        <span>{search ? "No matches." : "List unavailable."}</span>
                        <button onClick={loadData} className="text-blue-400 flex items-center gap-1 hover:underline">
                            <RefreshCw className="w-3 h-3" /> Retry
                        </button>
                    </div>
                ) : (
                    <div className="overflow-y-auto max-h-[300px] custom-scrollbar">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-800 text-slate-400 sticky top-0">
                                <tr>
                                    <th className="px-3 py-2 font-medium">Symbol</th>
                                    <th className="px-3 py-2 font-medium">Name</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800">
                                {filteredStocks.map((stock, idx) => (
                                    <tr key={idx} className="hover:bg-slate-800/50 transition-colors">
                                        <td className="px-3 py-2 font-mono font-bold text-amber-400">{stock.symbol}</td>
                                        <td className="px-3 py-2 text-slate-300 truncate max-w-[120px]">{stock.name}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
         </div>
      </div>
    </div>
  );
};

export default OTCSection;
