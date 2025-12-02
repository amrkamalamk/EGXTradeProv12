
import React, { useState, useEffect } from 'react';
import { X, Search, Loader2, AlertCircle } from 'lucide-react';
import { fetchOTCList } from '../services/geminiService';
import { OTCStock } from '../types';

interface OTCViewerProps {
  onClose: () => void;
}

const OTCViewer: React.FC<OTCViewerProps> = ({ onClose }) => {
  const [stocks, setStocks] = useState<OTCStock[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const data = await fetchOTCList();
        setStocks(data);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  const filteredStocks = stocks.filter(s => 
    s.symbol.toLowerCase().includes(search.toLowerCase()) || 
    s.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="bg-slate-900 rounded-2xl border border-slate-700 shadow-2xl w-full max-w-3xl mx-auto overflow-hidden flex flex-col max-h-[80vh]">
      <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-800/50">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <span className="bg-amber-500/20 text-amber-400 px-2 py-0.5 rounded text-xs border border-amber-500/30">OTC</span> 
            Market Checker
        </h2>
        <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-4">
         <div className="bg-blue-900/20 border border-blue-500/30 rounded-lg p-3 mb-4 flex gap-3 items-start">
            <AlertCircle className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-blue-200">
               <strong>Trading Warning:</strong> OTC (Over-The-Counter) stocks on EGX typically trade only on 
               <span className="text-white font-bold"> Mondays & Wednesdays</span>, often for just 30 minutes (e.g., 11:30 AM - 12:00 PM). 
               Check orders carefully.
            </div>
         </div>

         <div className="relative mb-4">
            <Search className="absolute left-3 top-2.5 text-slate-500 w-4 h-4" />
            <input 
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Symbol or Company Name..."
              className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-4 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
            />
         </div>

         <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950/50 min-h-[300px] relative">
            {loading ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
                    <span className="text-xs">Scanning EGX OTC List...</span>
                </div>
            ) : filteredStocks.length === 0 ? (
                <div className="flex items-center justify-center h-64 text-slate-500 text-sm">
                    {search ? "No stocks found matching search." : "OTC list currently unavailable."}
                </div>
            ) : (
                <div className="overflow-y-auto max-h-[400px]">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-900 text-slate-400 sticky top-0">
                            <tr>
                                <th className="px-4 py-3 font-medium">Symbol</th>
                                <th className="px-4 py-3 font-medium">Company Name</th>
                                <th className="px-4 py-3 font-medium hidden sm:table-cell">Sector</th>
                                <th className="px-4 py-3 font-medium text-right">Session</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                            {filteredStocks.map((stock, idx) => (
                                <tr key={idx} className="hover:bg-slate-800/50 transition-colors">
                                    <td className="px-4 py-3 font-mono font-bold text-amber-400">{stock.symbol}</td>
                                    <td className="px-4 py-3 text-slate-200">{stock.name}</td>
                                    <td className="px-4 py-3 text-slate-500 hidden sm:table-cell">{stock.sector || 'General'}</td>
                                    <td className="px-4 py-3 text-right text-slate-400 text-xs">Mon/Wed</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
         </div>
      </div>
    </div>
  );
};

export default OTCViewer;
