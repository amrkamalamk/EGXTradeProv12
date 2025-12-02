
import React, { useState, useRef } from 'react';
import { Upload, Image as ImageIcon, X, Loader2, Wallet, MessageCircle, Send, User, Bot, Paperclip, BarChart3, LineChart } from 'lucide-react';
import { analyzeChartImage, replyToChartAnalysis, analyzeChartData } from '../services/geminiService';
import AnalysisResult from './AnalysisResult';
import StockChart from './StockChart';
import { AnalysisResultData, ChatMessage } from '../types';
import clsx from 'clsx';

const ImageAnalyzer: React.FC = () => {
  // Mode Switch
  const [mode, setMode] = useState<'screenshot' | 'live'>('live');

  // Common State
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResultData | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  // Screenshot Mode State
  const [image, setImage] = useState<string | null>(null);
  
  // Live Mode State
  const [symbol, setSymbol] = useState('');

  // Portfolio Context
  const [buyPrice, setBuyPrice] = useState('');
  const [quantity, setQuantity] = useState('');

  // Chat State
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [attachment, setAttachment] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);

  // --- Handlers for Screenshot Mode ---
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onloadend = () => {
          setImage(reader.result as string);
          setResult(null);
          setError(null);
          setChatMessages([]);
          setAttachment(null);
        };
        reader.readAsDataURL(file);
      } else {
        setError("Please upload a valid image file.");
      }
    }
  };

  const handleAnalyzeImage = async () => {
    if (!image) return;
    setLoading(true);
    setError(null);
    setChatMessages([]);

    try {
      const data = await analyzeChartImage(image, buyPrice, quantity);
      setResult(data);
    } catch (err: any) {
      setError(err.message || "Analysis failed.");
    } finally {
      setLoading(false);
    }
  };

  // --- Handlers for Live Mode ---
  const handleAnalyzeLive = async () => {
    if (!symbol.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    setChatMessages([]);

    try {
      // Analyze Symbol using text service (since we can't get raw data from widget)
      const analysis = await analyzeChartData(symbol, buyPrice, quantity);
      setResult(analysis);
      
    } catch (err: any) {
      setError(err.message || "Live analysis failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setImage(null);
    setResult(null);
    setError(null);
    setBuyPrice('');
    setQuantity('');
    setChatMessages([]);
    setAttachment(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (attachmentInputRef.current) attachmentInputRef.current.value = '';
  };

  // --- Chat Handlers ---
  const handleAttachmentSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file && file.type.startsWith('image/')) {
          const reader = new FileReader();
          reader.onloadend = () => {
              setAttachment(reader.result as string);
          };
          reader.readAsDataURL(file);
      }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!chatInput.trim() && !attachment) || !result) return;
    // Allow chat if we have EITHER an image (screenshot mode) OR symbol (live mode)
    if (mode === 'screenshot' && !image) return;
    if (mode === 'live' && !symbol) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: chatInput,
      timestamp: Date.now()
    };

    if (attachment) userMsg.text += " [Attached Image]";

    setChatMessages(prev => [...prev, userMsg]);
    setChatInput('');
    const currentAttachment = attachment;
    setAttachment(null);
    if (attachmentInputRef.current) attachmentInputRef.current.value = '';
    
    setChatLoading(true);
    setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);

    try {
      let responseText = '';
      if (mode === 'screenshot' && image) {
         responseText = await replyToChartAnalysis(image, result.text, chatMessages, userMsg.text, currentAttachment || undefined);
      } else {
         // Use the same logic but without the main screenshot context, relying on the text analysis context
         // We pass a placeholder string or similar if the service demands base64
         // Actually we can use a generic text chat service.
         // For now, we reuse the replyToChartAnalysis but pass a blank image or update service.
         // To stay consistent with service signature:
         // We'll pass a 1x1 pixel transparent gif base64 as placeholder.
         const placeholder = "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
         responseText = await replyToChartAnalysis(placeholder, result.text, chatMessages, userMsg.text, currentAttachment || undefined);
      }

      const botMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: responseText,
        timestamp: Date.now()
      };
      setChatMessages(prev => [...prev, botMsg]);
    } catch (err) {
       // Error handling
    } finally {
      setChatLoading(false);
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    }
  };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-6 text-center">
        <h2 className="text-3xl font-bold text-white mb-2">Technical Chart Analysis</h2>
        <p className="text-slate-400">Identify trends and entry points using advanced charting and AI.</p>
      </div>

      {/* Mode Toggles */}
      <div className="flex justify-center gap-4 mb-6">
         <button
            onClick={() => { setMode('live'); handleClear(); }}
            className={clsx(
                "flex items-center gap-2 px-6 py-3 rounded-xl font-medium transition-all",
                mode === 'live' ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20" : "bg-slate-800 text-slate-400 hover:bg-slate-700"
            )}
         >
            <BarChart3 className="w-5 h-5" />
            Live Chart Mode
         </button>
         <button
            onClick={() => { setMode('screenshot'); handleClear(); }}
            className={clsx(
                "flex items-center gap-2 px-6 py-3 rounded-xl font-medium transition-all",
                mode === 'screenshot' ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20" : "bg-slate-800 text-slate-400 hover:bg-slate-700"
            )}
         >
            <Upload className="w-5 h-5" />
            Screenshot Mode
         </button>
      </div>

      <div className="bg-slate-800 rounded-2xl p-4 md:p-6 border border-slate-700 relative">
        <button 
            onClick={handleClear}
            className="absolute top-4 right-4 p-2 bg-slate-900/80 hover:bg-rose-500 text-white rounded-full transition-colors z-20"
            title="Clear Analysis"
        >
            <X className="w-5 h-5" />
        </button>

        {/* --- LIVE MODE UI --- */}
        {mode === 'live' && (
           <div className="space-y-6">
              {/* Inputs */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                 <div className="md:col-span-2">
                    <label className="block text-xs text-slate-400 mb-1 font-bold uppercase">Stock Symbol</label>
                    <input
                       type="text"
                       value={symbol}
                       onChange={(e) => setSymbol(e.target.value)}
                       placeholder="e.g. COMI, ESRS"
                       className="w-full bg-slate-900 border border-slate-600 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500 font-bold text-lg"
                    />
                 </div>
              </div>

              {/* Chart Display Area */}
              <div className="bg-slate-900 rounded-xl border border-slate-700 min-h-[500px] flex items-center justify-center overflow-hidden relative">
                 {symbol ? (
                    <div className="w-full h-full">
                        <StockChart symbol={symbol} />
                    </div>
                 ) : (
                    <div className="text-center text-slate-500">
                        <LineChart className="w-12 h-12 mx-auto mb-2 opacity-20" />
                        <p className="text-sm">Enter a symbol to load the TradingView chart.</p>
                    </div>
                 )}
              </div>
           </div>
        )}

        {/* --- SCREENSHOT MODE UI --- */}
        {mode === 'screenshot' && (
           <>
             {!image ? (
                <div 
                className="border-2 border-dashed border-slate-700 rounded-xl p-12 flex flex-col items-center justify-center bg-slate-900/50 hover:bg-slate-900 transition-all cursor-pointer group mb-6"
                onClick={() => fileInputRef.current?.click()}
                >
                <input 
                    type="file" 
                    ref={fileInputRef} 
                    className="hidden" 
                    accept="image/*"
                    onChange={handleFileChange}
                />
                <div className="w-16 h-16 bg-slate-700 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <Upload className="w-8 h-8 text-blue-400" />
                </div>
                <h3 className="text-xl font-medium text-white mb-2">Drop chart screenshot</h3>
                <p className="text-slate-400 text-sm">or click to browse</p>
                </div>
             ) : (
                <div className="relative h-64 md:h-96 w-full rounded-xl overflow-hidden bg-slate-900 flex items-center justify-center mb-6">
                    <img src={image} alt="Chart Analysis" className="max-w-full max-h-full object-contain" />
                </div>
             )}
           </>
        )}

        {/* Portfolio Context (Shared) */}
        <div className="mt-6 p-4 bg-slate-900/50 rounded-xl border border-slate-700/50">
            <div className="flex items-center gap-2 mb-3 text-slate-300 text-sm font-semibold uppercase tracking-wider">
            <Wallet className="w-4 h-4 text-blue-400" />
            My Position (Optional)
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
                <label className="block text-xs text-slate-400 mb-1">Avg Buy Price</label>
                <input
                type="number"
                value={buyPrice}
                onChange={(e) => setBuyPrice(e.target.value)}
                placeholder="e.g. 52.50"
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                />
            </div>
            <div>
                <label className="block text-xs text-slate-400 mb-1">Quantity</label>
                <input
                type="number"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="e.g. 1000"
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                />
            </div>
            </div>
        </div>

        {/* Action Button */}
        {((mode === 'live' && symbol && !loading) || (mode === 'screenshot' && image && !loading)) && (
            <div className="mt-6 flex justify-center">
                <button
                onClick={mode === 'live' ? handleAnalyzeLive : handleAnalyzeImage}
                disabled={loading || (mode === 'live' && !symbol)}
                className="bg-blue-600 hover:bg-blue-500 text-white px-8 py-3 rounded-lg font-semibold flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-blue-600/20 w-full md:w-auto justify-center"
                >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <BarChart3 className="w-5 h-5" />}
                {loading ? "Analyzing..." : "Analyze Chart Context"}
                </button>
            </div>
        )}

        {error && (
            <div className="mt-6 p-4 bg-rose-900/20 border border-rose-900/50 rounded-lg text-rose-200 text-center">
            {error}
            </div>
        )}

        {/* Results */}
        {result && (
            <div className="mt-8 pt-8 border-t border-slate-700">
                <AnalysisResult result={result} />
                
                {/* Chat Section */}
                <div className="mt-8 bg-slate-800/50 border border-slate-700 rounded-xl overflow-hidden animate-in fade-in slide-in-from-bottom-4">
                    <div className="p-4 border-b border-slate-700/50 bg-slate-800 flex items-center gap-2">
                        <MessageCircle className="w-5 h-5 text-blue-400" />
                        <h3 className="font-semibold text-white">Ask about this Analysis</h3>
                    </div>
                    
                    <div className="p-4 space-y-4 max-h-[300px] overflow-y-auto bg-slate-900/50 min-h-[150px]">
                        {chatMessages.map((msg) => (
                            <div 
                                key={msg.id} 
                                className={clsx("flex gap-3 max-w-[90%]", msg.role === 'user' ? "ml-auto flex-row-reverse" : "")}
                            >
                                <div className={clsx("w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0", msg.role === 'user' ? "bg-slate-700" : "bg-blue-600/20")}>
                                    {msg.role === 'user' ? <User className="w-4 h-4 text-white" /> : <Bot className="w-4 h-4 text-blue-400" />}
                                </div>
                                <div className={clsx("p-3 rounded-2xl text-sm leading-relaxed", msg.role === 'user' ? "bg-blue-600 text-white rounded-tr-none" : "bg-slate-800 text-slate-200 rounded-tl-none border border-slate-700")}>
                                    {msg.text}
                                </div>
                            </div>
                        ))}
                        {chatLoading && <Loader2 className="w-5 h-5 animate-spin text-blue-500 mx-auto" />}
                        <div ref={chatEndRef} />
                    </div>

                    <form onSubmit={handleSendChat} className="p-4 bg-slate-800 border-t border-slate-700 flex flex-col gap-2">
                         {attachment && (
                             <div className="bg-slate-900 p-2 rounded-lg flex items-center justify-between border border-blue-500/30">
                                 <span className="text-xs text-blue-300 flex items-center gap-1">
                                     <ImageIcon className="w-3 h-3" /> Image attached
                                 </span>
                                 <button type="button" onClick={() => setAttachment(null)} className="text-slate-500 hover:text-white"><X className="w-3 h-3"/></button>
                             </div>
                         )}
                         <div className="flex gap-2">
                            <label className="p-2 text-slate-400 hover:text-white cursor-pointer hover:bg-slate-700 rounded-xl transition-colors">
                                <Paperclip className="w-5 h-5" />
                                <input type="file" ref={attachmentInputRef} className="hidden" accept="image/*" onChange={handleAttachmentSelect} />
                            </label>
                            <input
                                type="text"
                                value={chatInput}
                                onChange={(e) => setChatInput(e.target.value)}
                                placeholder="Ask follow-up questions..."
                                className="flex-grow bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-2 focus:outline-none focus:border-blue-500"
                            />
                            <button type="submit" className="bg-blue-600 text-white p-2 rounded-xl hover:bg-blue-500">
                                <Send className="w-5 h-5" />
                            </button>
                         </div>
                    </form>
                </div>
            </div>
        )}
      </div>
    </div>
  );
};

export default ImageAnalyzer;
