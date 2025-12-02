
import React, { useState, useEffect, useRef } from 'react';
import { Loader2, Target, RefreshCw, Clock, LineChart, AlertTriangle, Bell, Calculator, Info, Lightbulb } from 'lucide-react';
import { getTradingPicks } from '../services/geminiService';
import { AnalysisResultData, PriceAlert, AlertType } from '../types';
import clsx from 'clsx';

interface MarketScannerProps {
  alerts: PriceAlert[];
  onAddAlert: (symbol: string, price: number, condition: 'above' | 'below', type: AlertType) => void;
  onRemoveAlert: (id: string) => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  onViewChart?: (symbol: string) => void;
}

const MarketScanner: React.FC<MarketScannerProps> = ({ alerts, onAddAlert, onRemoveAlert, onRefresh, isRefreshing = false, onViewChart }) => {
  const [data, setData] = useState<AnalysisResultData | null>(null);
  const [loading, setLoading] = useState(true);
  const refreshInterval = useRef<any>(null);

  const fetchPicks = async () => {
    setLoading(true);
    try {
      const result = await getTradingPicks();
      setData(result);
    } catch (e) {
      console.error("Trading picks error", e);
    } finally {
      setLoading(false);
    }
  };

  const refreshAll = () => {
    fetchPicks();
    if (onRefresh) onRefresh();
  };

  useEffect(() => {
    refreshAll();
    refreshInterval.current = setInterval(() => {
      refreshAll();
    }, 300000); // 5 minutes

    return () => {
      if (refreshInterval.current) clearInterval(refreshInterval.current);
    };
  }, []);

  const handleToggleAlert = (symbol: string, targetPriceStr: string, currentPriceStr: string, type: AlertType) => {
    const targetPrice = parseFloat(targetPriceStr);
    const currentPrice = parseFloat(currentPriceStr);

    if (isNaN(targetPrice)) return;

    let condition: 'above' | 'below' = 'above';
    
    if (type === 'ENTRY') {
      condition = !isNaN(currentPrice) && targetPrice < currentPrice ? 'below' : 'below';
    } else if (type === 'EXIT') {
      condition = 'above';
    } else if (type === 'STOP_LOSS') {
      condition = 'below';
    }

    const existingAlert = alerts.find(a => 
       a.symbol === symbol && 
       Math.abs(a.targetPrice - targetPrice) < 0.01 && 
       a.condition === condition
    );

    if (existingAlert) {
       onRemoveAlert(existingAlert.id);
    } else {
       onAddAlert(symbol, targetPrice, condition, type);
    }
  };

  const isAlertActive = (symbol: string, priceStr: string) => {
      const targetPrice = parseFloat(priceStr);
      if (isNaN(targetPrice)) return false;
      return alerts.some(a => a.symbol === symbol && Math.abs(a.targetPrice - targetPrice) < 0.01);
  };

  const parseJsonData = (result: AnalysisResultData | null) => {
    if (!result) return [];
    const jsonMatch = result.text.match(/\[[\s\S]*\]/)?.[0];
    if (jsonMatch) {
       try {
         return JSON.parse(jsonMatch);
       } catch (e) { return []; }
    }
    return [];
  };

  const calculateRR = (entryStr: string, targetStr: string, stopStr: string) => {
      const entry = parseFloat(entryStr);
      const target = parseFloat(targetStr);
      const stop = parseFloat(stopStr);
      
      if (isNaN(entry) || isNaN(target) || isNaN(stop)) return null;
      
      const profit = Math.abs(target - entry);
      const risk = Math.abs(entry - stop);
      
      if (risk === 0) return 0;
      return (profit / risk).toFixed(1);
  };

  const renderTradingPicks = () => {
    if (loading) {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
          {[1, 2, 3, 4, 5].map(i => (
            <div key={i} className="space-y-3">
               <div className="h-48 bg-slate-800/30 rounded-xl animate-pulse w-full"></div>
               <div className="h-32 bg-slate-800/20 rounded-xl animate-pulse w-full"></div>
            </div>
          ))}
        </div>
      );
    }

    const items = parseJsonData(data);

    if (items.length === 0) {
        return (
            <div className="mb-8">
                <div className="bg-slate-800/30 border border-slate-700/50 rounded-xl p-6 flex flex-col items-center justify-center text-slate-500 text-sm gap-2">
                    <AlertTriangle className="w-6 h-6 opacity-20" />
                    <span>No trading picks found or API busy.</span>
                    <button onClick={fetchPicks} className="text-blue-400 text-xs hover:underline flex items-center gap-1">
                       <RefreshCw className="w-3 h-3" /> Retry Scan
                    </button>
                </div>
            </div>
        );
    }

    return (
      <div className="mb-8 animate-in fade-in slide-in-from-bottom-4">
         {/* DASHBOARD GRID: Force 5 columns on Large Screens */}
         <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {items.map((item: any, idx: number) => {
                const rrRatio = calculateRR(item.entry, item.target, item.stopLoss);
                
                return (
                <div key={idx} className="flex flex-col h-full gap-2">
                    
                    {/* 1. METRICS CARD */}
                    <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-3 hover:bg-slate-800 transition-all group shadow-lg flex flex-col relative">
                        
                        {/* Header: Stock, Close, Chart */}
                        <div className="flex justify-between items-center mb-2 border-b border-slate-700/50 pb-2">
                            <div className="flex items-center gap-2">
                                <div className="bg-blue-600/20 w-5 h-5 flex items-center justify-center rounded text-blue-400 font-bold text-xs">
                                    {idx + 1}
                                </div>
                                <div className="flex flex-col">
                                    <h3 className="text-sm font-bold text-white leading-none group-hover:text-blue-400 transition-colors">{item.symbol}</h3>
                                    <span className="text-[10px] text-slate-400">{item.price}</span>
                                </div>
                            </div>
                            
                            {onViewChart && (
                                <button 
                                    onClick={() => onViewChart(item.symbol)}
                                    className="bg-slate-700 hover:bg-blue-600 text-slate-300 hover:text-white p-1.5 rounded-lg transition-colors"
                                    title="View Chart"
                                >
                                    <LineChart className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>

                        {/* R:R Badge */}
                        {rrRatio && (
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-[9px] text-slate-500 uppercase font-bold">R:R Ratio</span>
                                <span className={clsx(
                                    "font-mono font-bold text-[10px] px-1.5 py-0.5 rounded",
                                    parseFloat(rrRatio) >= 2 ? "text-emerald-400 bg-emerald-400/10" : "text-amber-400 bg-amber-400/10"
                                )}>1:{rrRatio}</span>
                            </div>
                        )}
                        
                        {/* Levels Grid - Tighter Layout */}
                        <div className="space-y-1.5">
                            {/* ENTRY */}
                            <div className="grid grid-cols-3 items-center gap-1 bg-slate-900/30 p-1 rounded border border-slate-700/20">
                                <div className="col-span-1 text-[9px] font-bold text-emerald-500 uppercase">Entry</div>
                                <div className="col-span-1 text-center font-mono text-xs text-emerald-400 font-bold">{item.entry}</div>
                                <div className="col-span-1 flex justify-end">
                                    <button onClick={() => handleToggleAlert(item.symbol, item.entry, item.price, 'ENTRY')}>
                                        <Bell className={clsx("w-3 h-3", isAlertActive(item.symbol, item.entry) ? "text-emerald-500 fill-current" : "text-slate-600 hover:text-emerald-400")} />
                                    </button>
                                </div>
                            </div>

                            {/* TARGET */}
                            <div className="grid grid-cols-3 items-center gap-1 bg-slate-900/30 p-1 rounded border border-slate-700/20">
                                <div className="col-span-1 text-[9px] font-bold text-blue-500 uppercase">Target</div>
                                <div className="col-span-1 text-center font-mono text-xs text-blue-400 font-bold">{item.target}</div>
                                <div className="col-span-1 flex justify-end">
                                    <button onClick={() => handleToggleAlert(item.symbol, item.target, item.price, 'EXIT')}>
                                        <Bell className={clsx("w-3 h-3", isAlertActive(item.symbol, item.target) ? "text-blue-500 fill-current" : "text-slate-600 hover:text-blue-400")} />
                                    </button>
                                </div>
                            </div>

                            {/* STOP */}
                            <div className="grid grid-cols-3 items-center gap-1 bg-slate-900/30 p-1 rounded border border-slate-700/20">
                                <div className="col-span-1 text-[9px] font-bold text-rose-500 uppercase">Stop</div>
                                <div className="col-span-1 text-center font-mono text-xs text-rose-400 font-bold">{item.stopLoss}</div>
                                <div className="col-span-1 flex justify-end">
                                    <button onClick={() => handleToggleAlert(item.symbol, item.stopLoss, item.price, 'STOP_LOSS')}>
                                        <Bell className={clsx("w-3 h-3", isAlertActive(item.symbol, item.stopLoss) ? "text-rose-500 fill-current" : "text-slate-600 hover:text-rose-400")} />
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* 2. ANALYSIS TEXT BOX (Below the Card) */}
                    <div className="flex-grow bg-slate-800/30 border border-slate-700/50 rounded-xl p-3 h-40 overflow-y-auto custom-scrollbar">
                       <div className="flex items-center gap-1.5 mb-2 sticky top-0 bg-slate-900/0 backdrop-blur-sm pb-1">
                          <Lightbulb className="w-3 h-3 text-amber-400" />
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">AI Strategy</span>
                       </div>
                       <p className="text-xs text-slate-300 leading-relaxed">
                          {item.analysis || "Analysis details loading..."}
                       </p>
                    </div>
                </div>
            )})}
         </div>
      </div>
    );
  };

  const isAnyLoading = loading || isRefreshing;

  return (
    <div className="w-full">
       <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-bold text-white">Live Market Pulse</h2>
            <p className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
               <Clock className="w-3 h-3" /> 
               Auto-refresh: 5m
            </p>
          </div>
          <button 
            onClick={refreshAll} 
            disabled={isAnyLoading}
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white px-3 py-1.5 rounded-lg text-xs transition-colors border border-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw className={clsx("w-3.5 h-3.5", isAnyLoading && "animate-spin")} />
            Refresh
          </button>
      </div>

      <div className="flex items-center gap-2 mb-3 text-blue-400 font-bold uppercase tracking-wider text-xs">
         <Target className="w-3.5 h-3.5" /> Today's 5 Trading/Scalping Picks
      </div>
      {renderTradingPicks()}

    </div>
  );
};

export default MarketScanner;
