
import React, { useState, useEffect } from 'react';
import { TrendingUp, Download, BarChart3 } from 'lucide-react';
import clsx from 'clsx';

const Header: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstallable, setIsInstallable] = useState(false);
  const [usageCount, setUsageCount] = useState(0);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsInstallable(true);
    };

    window.addEventListener('beforeinstallprompt', handler);

    // Usage Tracking Init
    const savedCount = parseInt(localStorage.getItem('egx_quota_count') || '0');
    setUsageCount(savedCount);

    const updateHandler = (e: any) => {
      setUsageCount(e.detail);
    };
    window.addEventListener('quota-update', updateHandler);

    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      window.removeEventListener('quota-update', updateHandler);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
      setIsInstallable(false);
    }
  };

  const usagePercent = Math.min((usageCount / 1500) * 100, 100);
  let usageColor = 'bg-emerald-500';
  if (usageCount > 1000) usageColor = 'bg-amber-500';
  if (usageCount > 1400) usageColor = 'bg-rose-500';

  return (
    <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur-md sticky top-0 z-50 shadow-sm">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl flex items-center justify-center shadow-lg shadow-blue-600/20">
              <TrendingUp className="text-white w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white tracking-tight">EGX <span className="text-blue-500">Tr@dePro</span></h1>
              <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wider -mt-1">AI Trading Assistant</p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
             {/* Usage Pill */}
             <div className="hidden md:flex items-center gap-2 bg-slate-800 px-2 py-1 rounded-lg border border-slate-700" title="API Requests from THIS device only. Limit: 1500/day">
                <BarChart3 className="w-3 h-3 text-slate-400" />
                <div className="flex flex-col">
                   <div className="w-16 h-1 bg-slate-700 rounded-full overflow-hidden">
                      <div style={{ width: `${usagePercent}%` }} className={clsx("h-full transition-all duration-500", usageColor)}></div>
                   </div>
                   <span className="text-[8px] text-slate-400 font-mono text-right mt-0.5">{usageCount} / 1500</span>
                </div>
             </div>

             {isInstallable && (
               <button 
                 onClick={handleInstallClick}
                 className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-blue-400 px-3 py-2 rounded-lg text-xs font-medium border border-slate-700 transition-colors"
               >
                 <Download className="w-4 h-4" />
                 <span className="hidden sm:inline">Install App</span>
               </button>
             )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
