
import { GoogleGenAI } from "@google/genai";
import { AnalysisResultData, WatchlistItem, ChatMessage, HotPick, NewsItem, OTCStock } from "../types";

// --- Caching Constants ---
const CACHE_DURATIONS = {
  HOT_PICK: 60 * 60 * 1000,   // 60 minutes
  PICKS: 60 * 60 * 1000,      // 60 minutes
  FORECAST: 60 * 60 * 1000,   // 60 minutes
  WATCHLIST: 5 * 60 * 1000,   // 5 minutes
  OTC: 24 * 60 * 60 * 1000    // 24 Hours
};

// --- Usage Tracking Helper ---
const trackApiUsage = () => {
  try {
    const today = new Date().toDateString();
    const savedDate = localStorage.getItem('egx_quota_date');
    let count = parseInt(localStorage.getItem('egx_quota_count') || '0');

    // Reset if new day
    if (savedDate !== today) {
      count = 0;
      localStorage.setItem('egx_quota_date', today);
    }

    count++;
    localStorage.setItem('egx_quota_count', count.toString());

    // Notify UI
    window.dispatchEvent(new CustomEvent('quota-update', { detail: count }));
  } catch (e) {
    // Ignore storage errors
  }
};

// --- Cache Helpers ---
const getCachedData = (key: string, duration: number) => {
  try {
    const item = localStorage.getItem(key);
    if (!item) return null;
    
    const parsed = JSON.parse(item);
    const age = Date.now() - parsed.timestamp;
    
    if (age < duration) {
      return parsed.data;
    }
    return null;
  } catch (e) {
    return null;
  }
};

const setCachedData = (key: string, data: any) => {
  try {
    const payload = JSON.stringify({
      data,
      timestamp: Date.now()
    });
    localStorage.setItem(key, payload);
  } catch (e) {
    // Ignore storage full errors
  }
};

// --- Simple Queue System ---
class RequestQueue {
  private queue: Array<() => Promise<any>> = [];
  private isProcessing = false;
  private delayMs = 4000; // 4 seconds delay (Strictly under 15 RPM limit)

  add<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      this.queue.push(async () => {
        try {
          const result = await fn();
          // Track usage on success
          trackApiUsage();
          resolve(result);
        } catch (e) {
          console.warn("API Request Warning:", e);
          // We resolve with a safe fallback instead of rejecting to prevent UI crashes
          resolve(null as any); 
        }
      });
      this.process();
    });
  }

  private async process() {
    if (this.isProcessing) return;
    this.isProcessing = true;

    while (this.queue.length > 0) {
      const task = this.queue.shift();
      if (task) {
        await task();
        await new Promise(r => setTimeout(r, this.delayMs));
      }
    }

    this.isProcessing = false;
  }
}

const requestQueue = new RequestQueue();

// --- API INSTANCE HELPER ---
const getAI = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

// Use Standard Flash Model
const MODEL_ID = 'gemini-2.5-flash';

// --- TIME SLOTTING HELPER (FOR SYNC) ---
const getNowStr = () => {
  const date = new Date();
  const minutes = date.getUTCMinutes();
  const roundedMinutes = Math.floor(minutes / 10) * 10;
  date.setUTCMinutes(roundedMinutes);
  date.setUTCSeconds(0);
  return date.toISOString(); 
};

// Helper to clean symbol names (remove .CA suffix)
const cleanTicker = (symbol: string) => {
  if (!symbol) return symbol;
  // Aggressively strip suffixes and trim
  return symbol.toUpperCase().replace('.CA', '').replace('.EGS', '').trim();
};

// --- INDIVIDUAL SERVICES ---

export const predictIndexForecast = async (): Promise<AnalysisResultData> => {
  const CACHE_KEY = 'EGX30_FORECAST_V22_REALTIME'; 
  const cached = getCachedData(CACHE_KEY, CACHE_DURATIONS.FORECAST);
  if (cached) return cached;

  return requestQueue.add(async () => {
    try {
       const ai = getAI();
       const response = await ai.models.generateContent({
         model: MODEL_ID,
         contents: `Date: ${getNowStr()}. Analyze EGX30 index sentiment. Search for "EGX30 price investing.com". Provide brief summary & key levels.`,
         config: { tools: [{ googleSearch: {} }], temperature: 0.0 }
       });
       const result = {
         text: response.text || "Forecast unavailable.",
         sentimentScore: 50,
         timestamp: Date.now()
       };
       setCachedData(CACHE_KEY, result);
       return result;
    } catch (e) {
       return { text: "Market Forecast unavailable.", sentimentScore: 50, timestamp: Date.now() };
    }
  });
};

export const getHotStockPick = async (): Promise<HotPick | null> => {
  const CACHE_KEY = 'EGX30_HOTPICK_V22_REALTIME';
  const cached = getCachedData(CACHE_KEY, CACHE_DURATIONS.HOT_PICK);
  if (cached) return cached;

  return requestQueue.add(async () => {
      try {
        const ai = getAI();
        const response = await ai.models.generateContent({
            model: MODEL_ID,
            contents: `Date: ${getNowStr()}. USE GOOGLE SEARCH (Source: Investing.com Egypt) to find the single MOST ACTIVE stock on EGX30 (Blue Chip).
            JSON format: { "symbol": "XYZ", "currentPrice": "10.0", "entry": "9.8", "target": "10.5", "stopLoss": "9.5", "reason": "brief" }
            CRITICAL: Prices MUST be numbers. Remove ".CA" from symbol.
            GET THE LAST CLOSE PRICE. Do not use 'Previous Close'.
            CALCULATION RULE: Entry = Price * 0.99. Target = Price * 1.02. Stop = Price * 0.97.`,
            config: { tools: [{ googleSearch: {} }], temperature: 0.0 }
        });
        const text = response.text || "{}";
        const jsonStr = text.replace(/```json/g, '').replace(/```/g, '').trim();
        const data = JSON.parse(jsonStr);
        
        if (data.symbol && data.currentPrice && data.currentPrice !== "---") {
            data.symbol = cleanTicker(data.symbol);
            setCachedData(CACHE_KEY, data);
            return data;
        }
        return null;
      } catch (e) {
        return {
            symbol: "MARKET",
            currentPrice: "---",
            entry: "---",
            target: "---",
            stopLoss: "---",
            reason: "Market data currently unavailable."
        };
      }
  });
};

export const getTradingPicks = async (): Promise<AnalysisResultData> => {
  const CACHE_KEY = 'EGX30_TRADING_PICKS_V22_REALTIME';
  const cached = getCachedData(CACHE_KEY, CACHE_DURATIONS.PICKS);
  if (cached) return cached;

  return requestQueue.add(async () => {
    try {
        const ai = getAI();
        const response = await ai.models.generateContent({
            model: MODEL_ID,
            contents: `Date: ${getNowStr()}. Find 5 high-volume/liquid EGX30 (Blue Chip) stocks suitable for day trading.
            SOURCE: Search 'Investing.com Egypt' for accurate LAST/CLOSING PRICE.
            
            For each stock:
            1. Get Current/Last Price (P). IGNORE 'Previous Close'.
            2. Calculate Entry = P * 0.995 (0.5% below).
            3. Calculate Target = Entry * 1.015 (1.5% gain).
            4. Calculate StopLoss = Entry * 0.99 (1% loss).

            JSON Array: [{ 
                "symbol": "Ticker", 
                "price": "10.00", 
                "analysis": "Reason for selection (volatility/volume)", 
                "entry": "9.95", 
                "target": "10.10", 
                "stopLoss": "9.85" 
            }]`,
            config: { tools: [{ googleSearch: {} }], temperature: 0.0 }
        });

        let cleanText = response.text || "[]";
        try {
            const jsonMatch = cleanText.match(/\[[\s\S]*\]/)?.[0];
            if (jsonMatch) {
                const data = JSON.parse(jsonMatch);
                const cleanedData = data.map((item: any) => ({
                    ...item,
                    symbol: cleanTicker(item.symbol),
                    price: parseFloat(item.price).toFixed(2),
                    entry: parseFloat(item.entry).toFixed(2),
                    target: parseFloat(item.target).toFixed(2),
                    stopLoss: parseFloat(item.stopLoss).toFixed(2)
                }));
                cleanText = JSON.stringify(cleanedData);
            }
        } catch (e) {
            // Fallback
        }

        const result = {
            text: cleanText,
            timestamp: Date.now(),
            sentimentScore: 50
        };
        if (result.text.includes('[')) {
             setCachedData(CACHE_KEY, result);
        }
        return result;
    } catch (e) {
        return { text: "[]", timestamp: Date.now(), sentimentScore: 50 };
    }
  });
};

export const analyzeChartImage = async (
  base64Image: string, 
  buyPrice?: string, 
  quantity?: string
): Promise<AnalysisResultData> => {
  const positionContext = (buyPrice && quantity) ? `MY POSITION: ${quantity} shares @ ${buyPrice}.` : "";
  const prompt = `Technical analysis of this EGX chart. ${positionContext} Trend, Levels, Verdict (BUY/SELL/WAIT).`;

  return requestQueue.add(async () => {
      try {
        const ai = getAI();
        const cleanBase64 = base64Image.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, '');
        const response = await ai.models.generateContent({
          model: MODEL_ID,
          contents: {
            parts: [
              { inlineData: { mimeType: 'image/png', data: cleanBase64 } },
              { text: prompt },
            ],
          },
        });
        return {
          text: response.text || "Analysis failed.",
          timestamp: Date.now(),
          sentimentScore: 50
        };
      } catch (e) {
        return {
          text: "Analysis failed.",
          timestamp: Date.now(),
          sentimentScore: 50
        };
      }
  });
};

export const analyzeChartData = async (
  symbol: string,
  buyPrice?: string,
  quantity?: string
): Promise<AnalysisResultData> => {
  const positionContext = (buyPrice && quantity) 
    ? `MY POSITION: Long ${quantity} shares @ ${buyPrice} EGP.` 
    : "I am looking for an entry.";

  const prompt = `Perform a comprehensive technical analysis for "${symbol}" on the Egyptian Exchange (EGX).
  ${positionContext}
  
  USE GOOGLE SEARCH to find:
  1. Latest Price and Trend (Bullish/Bearish).
  2. Key Support & Resistance levels.
  3. Key Indicators status (RSI, MACD, Moving Averages).
  4. Provide a clear verdict: BUY, SELL, or HOLD.

  Format as a clean, actionable report.`;

  return requestQueue.add(async () => {
      try {
        const ai = getAI();
        const response = await ai.models.generateContent({
          model: MODEL_ID,
          contents: prompt,
          config: { tools: [{ googleSearch: {} }], temperature: 0.1 }
        });
        return {
          text: response.text || "Data analysis failed.",
          timestamp: Date.now(),
          sentimentScore: 65 
        };
      } catch (e) {
        return {
          text: "Analysis failed.",
          timestamp: Date.now(),
          sentimentScore: 50
        };
      }
  });
};

export const replyToChartAnalysis = async (
  base64Image: string,
  originalAnalysis: string,
  history: ChatMessage[],
  userQuestion: string,
  attachmentBase64?: string
): Promise<string> => {
  const cleanBase64 = base64Image.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, '');
  
  let parts: any[] = [
    { inlineData: { mimeType: 'image/png', data: cleanBase64 } }
  ];

  if (attachmentBase64) {
      const cleanAttachment = attachmentBase64.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, '');
      parts.push({ 
          inlineData: { mimeType: 'image/png', data: cleanAttachment } 
      });
  }

  const prompt = `Context: ${originalAnalysis}. Question: ${userQuestion}. 
  If a second image is provided, it is supporting data. Analyze.`;

  parts.push({ text: prompt });

  return requestQueue.add(async () => {
      try {
        const ai = getAI();
        const response = await ai.models.generateContent({
          model: MODEL_ID,
          contents: { parts: parts },
          config: { tools: [{ googleSearch: {} }] }
        });
        return response.text || "Error.";
      } catch (e) {
        return "Unable to reply.";
      }
  });
};

export const analyzeStockSymbol = async (symbol: string, includeHistory: boolean = false): Promise<AnalysisResultData> => {
  const CACHE_KEY = `EGX_ANALYSIS_${cleanTicker(symbol)}_V22_REALTIME`;
  
  const prompt = `Date: ${getNowStr()}. Analyze "${symbol}" on Egyptian Exchange (EGX). 
  SEARCH TASK: Go to 'Investing.com Egypt'. Find LATEST price.
  
  CRITICAL PRICE RULES: 
  1. IGNORE 'Prev. Close'.
  2. The 'Last' or 'Live' price is usually the larger, bold number. Use that.
  3. If market is closed, use the LAST SESSION'S CLOSING PRICE.
  
  Provide Verdict (BUY/SELL/WAIT) and Support/Resistance Levels based on this LAST price.`;
  
  return requestQueue.add(async () => {
      try {
        const ai = getAI();
        const response = await ai.models.generateContent({
          model: MODEL_ID,
          contents: prompt,
          config: { tools: [{ googleSearch: {} }], temperature: 0.0 },
        });
        return {
          text: response.text || "Analysis unavailable.",
          sentimentScore: 75,
          timestamp: Date.now()
        };
      } catch (e) {
        return { text: "Analysis unavailable.", sentimentScore: 50, timestamp: Date.now() };
      }
  });
};

export const updateWatchlistPrices = async (symbols: string[]): Promise<WatchlistItem[]> => {
    if (symbols.length === 0) return [];
    
    const CACHE_KEY = `EGX_WATCHLIST_BATCH_${symbols.sort().join('_')}_V22_REALTIME`;
    const cached = getCachedData(CACHE_KEY, CACHE_DURATIONS.WATCHLIST);
    if (cached) return cached;
    
    const prompt = `Date: ${getNowStr()}. Get LATEST/CLOSING price for these EGX stocks: ${symbols.join(', ')}. 
    Use Investing.com Egypt.
    
    CRITICAL: 
    - The 'Previous Close' is often displayed next to the current price. IGNORE IT.
    - Find the 'Last' price.
    
    JSON: [{ "symbol": "XYZ", "price": "10.50", "change": "+1.2%" }]`;

    return requestQueue.add(async () => {
        try {
            const ai = getAI();
            const response = await ai.models.generateContent({
                model: MODEL_ID,
                contents: prompt,
                config: { tools: [{ googleSearch: {} }], temperature: 0.0 }
            });
            const text = response.text || "[]";
            const jsonMatch = text.match(/\[[\s\S]*\]/)?.[0];
            if (jsonMatch) {
                const data = JSON.parse(jsonMatch).map((item: any) => ({
                    ...item,
                    symbol: cleanTicker(item.symbol),
                    lastUpdated: Date.now()
                }));
                setCachedData(CACHE_KEY, data);
                return data;
            }
            return symbols.map(s => ({ symbol: cleanTicker(s), price: '---', change: '0%', lastUpdated: Date.now() }));
        } catch (e) {
            return symbols.map(s => ({ symbol: cleanTicker(s), price: '---', change: '0%', lastUpdated: Date.now() }));
        }
    });
};

export const sendChatMessage = async (history: ChatMessage[], message: string): Promise<string> => {
    return requestQueue.add(async () => {
        try {
            const ai = getAI();
            const prompt = `You are an EGX trading expert. Current Date: ${new Date().toISOString()}.
            User Question: ${message}
            If asking for prices, USE GOOGLE SEARCH to find the latest Investing.com data.
            Do NOT use Previous Close unless asked. Use 'Last' Price.`;
            
            const response = await ai.models.generateContent({
                model: 'gemini-3-pro-preview', 
                contents: prompt,
                config: { tools: [{ googleSearch: {} }] }
            });
            return response.text || "I didn't catch that.";
        } catch (e) {
            return "Chat unavailable.";
        }
    });
};

export const fetchMarketNews = async (): Promise<NewsItem[]> => {
    return requestQueue.add(async () => {
        try {
            const ai = getAI();
            const response = await ai.models.generateContent({
                model: MODEL_ID,
                contents: `Date: ${getNowStr()}. Search for top 3 recent news for EGX stock market. JSON: [{ "title": "...", "url": "...", "source": "...", "time": "...", "summary": "..." }]`,
                config: { tools: [{ googleSearch: {} }] }
            });
            const text = response.text || "[]";
            const jsonMatch = text.match(/\[[\s\S]*\]/)?.[0];
            return jsonMatch ? JSON.parse(jsonMatch) : [];
        } catch (e) {
            return [];
        }
    });
};

export const predictNextOpen = async (symbol: string): Promise<AnalysisResultData> => {
    return analyzeStockSymbol(symbol);
};

export const fetchOTCList = async (): Promise<OTCStock[]> => {
    const CACHE_KEY = 'EGX_OTC_LIST_V22_REALTIME';
    const cached = getCachedData(CACHE_KEY, CACHE_DURATIONS.OTC);
    if (cached) return cached;

    return requestQueue.add(async () => {
        try {
            const ai = getAI();
            const response = await ai.models.generateContent({
                model: MODEL_ID,
                contents: `List current companies listed on the Egyptian Exchange (EGX) OTC Market.
                JSON format: [{ "symbol": "TICKER", "name": "Company Name", "sector": "Sector" }]`,
                config: { tools: [{ googleSearch: {} }], temperature: 0.0 }
            });
            const text = response.text || "[]";
            const jsonMatch = text.match(/\[[\s\S]*\]/)?.[0];
            if (jsonMatch) {
                const data = JSON.parse(jsonMatch);
                setCachedData(CACHE_KEY, data);
                return data;
            }
            return [];
        } catch (e) {
            return [];
        }
    });
};
