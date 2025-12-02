
import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import HotPickBanner from './components/HotPickBanner';
import ImageAnalyzer from './components/ImageAnalyzer';
import SymbolAnalyzer from './components/SymbolAnalyzer';
import MarketScanner from './components/MarketScanner';
import ChatBot from './components/ChatBot';
import Watchlist from './components/Watchlist';
import AlertManager from './components/AlertManager';
import MarketForecast from './components/MarketForecast';
import ScalpChartViewer from './components/ScalpChartViewer';
import OTCSection from './components/OTCSection';
import MarketMood from './components/MarketMood';
import { WatchlistItem, PriceAlert, AlertType } from './types';
import { updateWatchlistPrices } from './services/geminiService';
import { Bell, X, Camera, ChevronDown, ChevronUp, Search } from 'lucide-react';
import clsx from 'clsx';

const App: React.FC = () => {
  // --- STATE ---
  // Collapsible Section States
  const [isScreenshotExpanded, setIsScreenshotExpanded] = useState(false);
  const [isSymbolAnalysisExpanded, setIsSymbolAnalysisExpanded] = useState(false); // Default closed

  // Scalp Chart View State
  const [selectedScalpSymbol, setSelectedScalpSymbol] = useState<string | null>(null);

  // Watchlist State
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>(() => {
    try {
      const saved = localStorage.getItem('egx-watchlist');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  });

  // Alerts State
  const [alerts, setAlerts] = useState<PriceAlert[]>(() => {
    try {
      const saved = localStorage.getItem('egx-alerts');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  // Global Refresh State
  const [isGlobalRefreshing, setIsGlobalRefreshing] = useState(false);
  const [toastMessage, setToastMessage] = useState<{title: string, type: 'info' | 'success' | 'alert'} | null>(null);

  // --- PERSISTENCE EFFECTS ---
  useEffect(() => {
    localStorage.setItem('egx-watchlist', JSON.stringify(watchlist));
  }, [watchlist]);

  useEffect(() => {
    localStorage.setItem('egx-alerts', JSON.stringify(alerts));
  }, [alerts]);

  // --- HANDLERS ---

  const handleAddToWatchlist = (symbol: string) => {
    if (!watchlist.some(w => w.symbol === symbol)) {
      setWatchlist(prev => [...prev, { 
        symbol, 
        price: '---', 
        change: '0%', 
        lastUpdated: Date.now() 
      }]);
      // Trigger immediate price update for new item
      updateWatchlistPrices([symbol]).then(updated => {
        if (updated && updated.length > 0) {
          setWatchlist(prev => prev.map(item => 
            item.symbol === symbol ? updated[0] : item
          ));
        }
      });
    }
  };

  const handleRemoveFromWatchlist = (symbol: string) => {
    setWatchlist(prev => prev.filter(w => w.symbol !== symbol));
  };

  const handleAddAlert = (symbol: string, targetPrice: number, condition: 'above' | 'below', type: AlertType) => {
    const newAlert: PriceAlert = {
      id: Date.now().toString(),
      symbol,
      targetPrice,
      condition,
      isActive: true,
      type
    };
    setAlerts(prev => [...prev, newAlert]);
    
    // Show feedback
    let msg = `Alert set for ${symbol}`;
    if (type === 'ENTRY') msg = `Buy Alert set for ${symbol} @ ${targetPrice}`;
    if (type === 'EXIT') msg = `Sell Alert set for ${symbol} @ ${targetPrice}`;
    showToast(msg, 'success');
  };

  const handleRemoveAlert = (id: string) => {
    setAlerts(prev => prev.filter(a => a.id !== id));
  };

  const showToast = (title: string, type: 'info' | 'success' | 'alert') => {
    setToastMessage({ title, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Global Refresh Logic
  const handleGlobalRefresh = async () => {
    setIsGlobalRefreshing(true);
    
    try {
      // 1. Update Watchlist Prices
      if (watchlist.length > 0) {
        const symbols = watchlist.map(w => w.symbol);
        const updatedPrices = await updateWatchlistPrices(symbols);
        
        setWatchlist(prev => prev.map(item => {
          const newVal = updatedPrices.find(u => u.symbol === item.symbol);
          return newVal || item;
        }));

        // 2. Check Alerts against new prices
        checkAlerts(updatedPrices);
      }
    } catch (e) {
      console.error("Refresh failed", e);
    } finally {
      setIsGlobalRefreshing(false);
    }
  };

  const checkAlerts = (currentPrices: WatchlistItem[]) => {
    let triggeredAlertIds: string[] = [];

    alerts.forEach(alert => {
      const stock = currentPrices.find(p => p.symbol === alert.symbol);
      if (stock && stock.price !== '---') {
        const currentPrice = parseFloat(stock.price);
        if (isNaN(currentPrice)) return;

        let triggered = false;
        if (alert.condition === 'above' && currentPrice >= alert.targetPrice) triggered = true;
        if (alert.condition === 'below' && currentPrice <= alert.targetPrice) triggered = true;

        if (triggered) {
          triggeredAlertIds.push(alert.id);
          // Trigger Notification
          if (Notification.permission === 'granted') {
            new Notification(`EGX Tr@dePro Alert: ${alert.symbol}`, {
              body: `${alert.type === 'ENTRY' ? 'BUY' : alert.type === 'EXIT' ? 'SELL' : 'Price Alert'}: ${alert.symbol} reached ${currentPrice}`
            });
          }
          // Trigger In-App Toast
          const action = alert.type === 'ENTRY' ? 'BUY' : alert.type === 'EXIT' ? 'SELL' : 'ALERT';
          showToast(`${action} ${alert.symbol}: Target ${alert.targetPrice} hit!`, 'alert');
        }
      }
    });

    // Remove triggered alerts
    if (triggeredAlertIds.length > 0) {
      setAlerts(prev => prev.filter(a => !triggeredAlertIds.includes(a.id)));
    }
  };

  const handleOpenScalpChart = (symbol: string) => {
    setSelectedScalpSymbol(symbol);
    setIsSymbolAnalysisExpanded(true); // Auto-expand to show the chart
  };

  // Background Monitoring Effect
  useEffect(() => {
    if (Notification.permission === 'default') {
      Notification.requestPermission();
    }
    
    const interval = setInterval(() => {
      handleGlobalRefresh();
    }, 60000); // Check every 60s in background

    return () => clearInterval(interval);
  }, [watchlist, alerts]);

  // --- RENDER ---
  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 font-sans selection:bg-blue-500/30">
      
      {/* Toast Notification */}
      {toastMessage && (
        <div className={clsx(
          "fixed top-20 right-4 z-[100] px-6 py-4 rounded-xl shadow-2xl flex items-center gap-3 animate-in slide-in-from-right duration-300 border",
          toastMessage.type === 'alert' ? "bg-blue-600 text-white border-blue-500" : 
          toastMessage.type === 'success' ? "bg-emerald-600 text-white border-emerald-500" :
          "bg-slate-800 text-slate-200 border-slate-700"
        )}>
          {toastMessage.type === 'alert' && <Bell className="w-5 h-5 animate-bounce" />}
          <span className="font-bold">{toastMessage.title}</span>
          <button onClick={() => setToastMessage(null)} className="ml-2 opacity-70 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <Header />
      
      <HotPickBanner />

      {/* Main Content Container */}
      <main className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 relative">
        
        {/* Dashboard Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
          
          {/* LEFT COLUMN: Action Center */}
          <div className="xl:col-span-2 space-y-8">
            
            {/* 1. Market Pulse (Scanner) */}
            <MarketScanner 
              alerts={alerts}
              onAddAlert={handleAddAlert}
              onRemoveAlert={handleRemoveAlert}
              onRefresh={handleGlobalRefresh}
              isRefreshing={isGlobalRefreshing}
              onViewChart={handleOpenScalpChart}
            />

            {/* 2. Collapsible Symbol Analyzer / Scalp Chart */}
            <div className="bg-slate-800/30 border border-slate-700/50 rounded-2xl overflow-hidden">
               <button 
                  onClick={() => setIsSymbolAnalysisExpanded(!isSymbolAnalysisExpanded)}
                  className="w-full p-4 flex items-center justify-between hover:bg-slate-700/20 transition-colors text-left"
               >
                  <div className="flex items-center gap-2 text-blue-400 font-bold uppercase tracking-wider text-sm">
                     <Search className="w-5 h-5" />
                     Analyze Stock
                  </div>
                  <div className="flex items-center gap-2">
                     <div className="text-slate-400 bg-slate-800/50 p-1 rounded-lg border border-slate-700/50">
                        {isSymbolAnalysisExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                     </div>
                  </div>
               </button>

               {/* Content Section */}
               <div className={clsx("border-t border-slate-700/50 p-4 md:p-6", isSymbolAnalysisExpanded ? "block" : "hidden")}>
                  {/* Changed from flex-row to flex-col to stack items vertically */}
                  <div className="flex flex-col gap-6">
                    <div className="w-full transition-all duration-300">
                      <SymbolAnalyzer 
                        watchlist={watchlist}
                        onAddToWatchlist={handleAddToWatchlist}
                        alerts={alerts}
                        onAddAlert={handleAddAlert}
                      />
                    </div>
                    
                    {/* Scalp Chart Panel - Now full width below */}
                    {selectedScalpSymbol && (
                      <div className="w-full h-[500px] animate-in fade-in slide-in-from-bottom">
                        <ScalpChartViewer 
                          symbol={selectedScalpSymbol} 
                          onClose={() => setSelectedScalpSymbol(null)} 
                        />
                      </div>
                    )}
                  </div>
               </div>
            </div>

            {/* 3. Collapsible Screenshot Analysis */}
            <div className="bg-slate-800/30 border border-slate-700/50 rounded-2xl overflow-hidden">
               <button 
                  onClick={() => setIsScreenshotExpanded(!isScreenshotExpanded)}
                  className="w-full p-4 flex items-center justify-between hover:bg-slate-700/20 transition-colors text-left"
               >
                  <div className="flex items-center gap-2 text-blue-400 font-bold uppercase tracking-wider text-sm">
                     <Camera className="w-5 h-5" />
                     Analyze Candlestick Chart
                  </div>
                  <div className="flex items-center gap-2">
                     <div className="text-slate-400 bg-slate-800/50 p-1 rounded-lg border border-slate-700/50">
                        {isScreenshotExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                     </div>
                  </div>
               </button>
               
               {/* Persist content with display styling instead of unmounting */}
               <div className={clsx("border-t border-slate-700/50 p-4 md:p-6", isScreenshotExpanded ? "block" : "hidden")}>
                   <ImageAnalyzer />
               </div>
            </div>

          </div>

          {/* RIGHT COLUMN: Monitoring Station */}
          <div className="space-y-6">
            {/* 4. Market Forecast */}
            <MarketForecast onRefresh={isGlobalRefreshing} />
            
            {/* 4.5. Market Mood (NEW) */}
            <MarketMood watchlist={watchlist} />
            
            {/* 5. OTC Section */}
            <OTCSection />

            {/* 6. Watchlist & Alerts */}
            <Watchlist 
              items={watchlist}
              onRemove={handleRemoveFromWatchlist}
              onSelect={(sym) => { /* In standard usage, usually scrolls to analyzer */ }}
              onRefresh={handleGlobalRefresh}
              loading={isGlobalRefreshing}
            />

            <AlertManager 
              alerts={alerts}
              onAddAlert={handleAddAlert}
              onRemoveAlert={handleRemoveAlert}
              availableSymbols={watchlist.map(w => w.symbol)}
            />
          </div>
        </div>
      </main>

      <ChatBot />

      <footer className="border-t border-slate-800 mt-12 py-8 bg-slate-900">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <p className="text-slate-500 text-sm">
            &copy; {new Date().getFullYear()} EGX Tr@dePro. All rights reserved.
          </p>
          <p className="text-slate-600 text-xs mt-2">
            Not financial advice. Trading involves risk. Data provided by Gemini AI & Google Search.
          </p>
          <p className="text-white text-[10px] mt-4 font-mono opacity-80">
            Created and Developed by Amr Kamal
          </p>
        </div>
      </footer>
    </div>
  );
};

export default App;
