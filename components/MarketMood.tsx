
import React from 'react';
import { WatchlistItem } from '../types';
import { BarChart2, TrendingUp, TrendingDown } from 'lucide-react';

interface MarketMoodProps {
  watchlist: WatchlistItem[];
}

const MarketMood: React.FC<MarketMoodProps> = ({ watchlist }) => {
  if (watchlist.length === 0) return null;

  // Calculate Breadth from Watchlist
  let advancing = 0;
  let declining = 0;
  let neutral = 0;

  watchlist.forEach(item => {
      if (item.change.includes('+')) advancing++;
      else if (item.change.includes('-')) declining++;
      else neutral++;
  });

  const total = advancing + declining + neutral;
  const advPercent = (advancing / total) * 100;
  const decPercent = (declining / total) * 100;

  return (
    <div className="bg-slate-800/30 border border-slate-700/50 rounded-2xl overflow-hidden mb-6">
       <div className="w-full p-4 flex items-center justify-between border-b border-slate-700/50">
          <div className="flex items-center gap-2 text-blue-400 font-bold uppercase tracking-wider text-sm">
             <BarChart2 className="w-4 h-4" />
             Watchlist Mood
          </div>
          <span className="text-[10px] text-slate-500 font-mono">{total} Stocks</span>
       </div>
       
       <div className="p-4">
          <div className="flex items-center justify-between text-xs font-medium mb-2">
             <div className="flex items-center gap-1 text-emerald-400">
                <TrendingUp className="w-3 h-3" /> {advancing} Up
             </div>
             <div className="flex items-center gap-1 text-rose-400">
                <TrendingDown className="w-3 h-3" /> {declining} Down
             </div>
          </div>
          
          {/* Breadth Bar */}
          <div className="w-full h-2 bg-slate-700 rounded-full overflow-hidden flex">
             <div style={{ width: `${advPercent}%` }} className="bg-emerald-500 h-full transition-all duration-500" />
             <div style={{ width: `${decPercent}%` }} className="bg-rose-500 h-full transition-all duration-500" />
          </div>
          
          <div className="mt-3 text-[10px] text-center text-slate-500">
             Based on your current watchlist performance.
          </div>
       </div>
    </div>
  );
};

export default MarketMood;
