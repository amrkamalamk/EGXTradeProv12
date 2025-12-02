
import React, { useEffect, useRef } from 'react';

interface StockChartProps {
  symbol: string;
}

const StockChart: React.FC<StockChartProps> = ({ symbol }) => {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!container.current) return;

    // Clean up previous script if any
    container.current.innerHTML = '';

    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
    script.type = "text/javascript";
    script.async = true;
    script.innerHTML = JSON.stringify({
      "autosize": true,
      "symbol": `EGX:${symbol}`,
      "interval": "D",
      "timezone": "Africa/Cairo",
      "theme": "dark",
      "style": "1",
      "locale": "en",
      "enable_publishing": false,
      "backgroundColor": "rgba(15, 23, 42, 1)", // Match Slate 900
      "gridColor": "rgba(30, 41, 59, 1)",
      "hide_top_toolbar": false,
      "hide_legend": false,
      "save_image": false,
      "calendar": false,
      "hide_volume": false,
      "support_host": "https://www.tradingview.com",
      "studies": [
        "MACD@tv-basicstudies",
        "VWAP@tv-basicstudies",
        "Moving Average Exponential@tv-basicstudies", // We add multiple instances for 9, 20, 200
        "Moving Average Exponential@tv-basicstudies",
        "Moving Average Exponential@tv-basicstudies"
      ]
    });

    container.current.appendChild(script);
  }, [symbol]);

  return (
    <div className="w-full h-[500px] bg-slate-900 rounded-xl overflow-hidden border border-slate-700 relative z-0" ref={container}>
      {/* Widget injected here */}
    </div>
  );
};

export default StockChart;
