
import React from 'react';
import { AnalysisResultData, GroundingChunk } from '../types';
import { ExternalLink, Info, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import SentimentGauge from './SentimentGauge';
import clsx from 'clsx';

interface AnalysisResultProps {
  result: AnalysisResultData;
}

const AnalysisResult: React.FC<AnalysisResultProps> = ({ result }) => {
  const paragraphs = result.text.split('\n').filter(p => p.trim() !== '');

  // Helper to highlight keywords
  const renderText = (text: string) => {
    const parts = text.split(/(\*\*.*?\*\*|BUY|SELL|WAIT|Target|Stop Loss)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={i} className="text-white font-bold">{part.slice(2, -2)}</strong>;
      }
      if (part === 'BUY') return <span key={i} className="text-emerald-400 font-bold bg-emerald-400/10 px-1 rounded">BUY</span>;
      if (part === 'SELL') return <span key={i} className="text-rose-400 font-bold bg-rose-400/10 px-1 rounded">SELL</span>;
      if (part === 'WAIT') return <span key={i} className="text-amber-400 font-bold bg-amber-400/10 px-1 rounded">WAIT</span>;
      return part;
    });
  };

  return (
    <div className="w-full animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-6">
      
      {/* Top Section: Stats Side-by-Side */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Sentiment */}
        <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6 backdrop-blur-sm flex flex-col items-center justify-center h-full">
           <SentimentGauge score={result.sentimentScore || 50} />
        </div>

        {/* Key Signals */}
        <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6 backdrop-blur-sm h-full">
          <h3 className="text-slate-400 text-xs uppercase tracking-wider mb-4 flex items-center gap-2">
             <AlertTriangle className="w-4 h-4" /> Key Signals
          </h3>
          <div className="space-y-4">
            <div className="flex items-center gap-3 text-sm bg-slate-900/50 p-3 rounded-lg border border-slate-700/30">
               <div className="p-2 rounded-full bg-emerald-500/10 text-emerald-500">
                  <CheckCircle2 className="w-4 h-4" />
               </div>
               <span className="text-slate-300">Entry conditions identified</span>
            </div>
            <div className="flex items-center gap-3 text-sm bg-slate-900/50 p-3 rounded-lg border border-slate-700/30">
               <div className="p-2 rounded-full bg-amber-500/10 text-amber-500">
                  <AlertTriangle className="w-4 h-4" />
               </div>
               <span className="text-slate-300">Review Stop Loss levels</span>
            </div>
            <div className="flex items-center gap-3 text-sm bg-slate-900/50 p-3 rounded-lg border border-slate-700/30">
               <div className="p-2 rounded-full bg-rose-500/10 text-rose-500">
                  <XCircle className="w-4 h-4" />
               </div>
               <span className="text-slate-300">Check volume confirmation</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Section: Full Width Analysis Report */}
      <div className="w-full">
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6 backdrop-blur-sm">
            <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
              <Info className="w-5 h-5 text-blue-400" />
              Detailed Analysis Report
            </h2>
            <div className="text-slate-300 leading-relaxed text-sm md:text-base flex flex-col gap-3">
              {paragraphs.map((p, idx) => {
                const isTableLine = p.trim().startsWith('|');
                return (
                  <p 
                    key={idx} 
                    className={clsx(
                      p.startsWith('-') ? 'ml-4' : '',
                      isTableLine ? 'font-mono text-xs md:text-sm whitespace-pre overflow-x-auto bg-slate-900/50 py-2 px-4 w-full rounded border-l-2 border-blue-500/50' : ''
                    )}
                  >
                    {renderText(p)}
                  </p>
                );
              })}
            </div>
          </div>

          {/* Grounding Sources (if any) */}
          {result.groundingMetadata?.groundingChunks && result.groundingMetadata.groundingChunks.length > 0 && (
             <div className="mt-4 bg-slate-800/30 border border-slate-700/50 rounded-xl p-4">
               <h3 className="text-sm font-medium text-slate-400 mb-3 uppercase tracking-wider">Sources</h3>
               <ul className="flex flex-wrap gap-4">
                 {result.groundingMetadata.groundingChunks.map((chunk: GroundingChunk, idx: number) => (
                   chunk.web?.uri && (
                     <li key={idx}>
                       <a 
                         href={chunk.web.uri} 
                         target="_blank" 
                         rel="noopener noreferrer"
                         className="flex items-center gap-2 text-blue-400 hover:text-blue-300 text-xs transition-colors truncate bg-slate-900/50 px-3 py-1.5 rounded-lg border border-slate-700/50"
                       >
                         <ExternalLink className="w-3 h-3 flex-shrink-0" />
                         {chunk.web.title || chunk.web.uri}
                       </a>
                     </li>
                   )
                 ))}
               </ul>
             </div>
          )}
      </div>
    </div>
  );
};

export default AnalysisResult;
