
import { useEffect, useRef, useState } from 'react';

import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
} from 'lightweight-charts';

const TIMEFRAMES = [
  { label: '1S', seconds: 1 },
  { label: '5S', seconds: 5 },
  { label: '15S', seconds: 15 },
  { label: '1M', seconds: 60 },
  { label: '5M', seconds: 300 },
  { label: '15M', seconds: 900 },
];

function Chart({ tradeBatch }) {
  const containerRef = useRef(null);
  const chartRef = useRef(null);
  const candleSeriesRef = useRef(null);
  const volumeSeriesRef = useRef(null);

  const allTradesRef = useRef([]);
  const candleMapRef = useRef(new Map());
  const lastSequenceRef = useRef(0);
  const lastCandleTimeRef = useRef(-Infinity);
  const timeframeRef = useRef(1);

  const [timeframe, setTimeframe] = useState(1);
  const [lastTrade, setLastTrade] = useState(null);
  const [currentCandle, setCurrentCandle] = useState(null);

  // ----------------------------------
  // CHART INITIALIZATION
  // ----------------------------------

  useEffect(() => {
    if (!containerRef.current) return;

    const chart = createChart(containerRef.current, {
      width: containerRef.current.clientWidth,
      height: 450,

      layout: {
        background: { color: '#101418' },
        textColor: '#A7B0BA',
        fontSize: 12,
        fontFamily: 'Arial',
      },

      grid: {
        vertLines: { color: '#202830' },
        horzLines: { color: '#202830' },
      },

      rightPriceScale: {
        borderColor: '#303942',
      },

      timeScale: {
        borderColor: '#303942',
        timeVisible: true,
        secondsVisible: true,
        rightOffset: 5,
        barSpacing: 10,
      },

      crosshair: {
        vertLine: {
          color: '#FF9800',
          labelBackgroundColor: '#FF9800',
        },
        horzLine: {
          color: '#FF9800',
          labelBackgroundColor: '#FF9800',
        },
      },

      handleScroll: true,
      handleScale: true,
    });

    chartRef.current = chart;

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#00C087',
      downColor: '#FF5252',
      borderUpColor: '#00C087',
      borderDownColor: '#FF5252',
      wickUpColor: '#00C087',
      wickDownColor: '#FF5252',
    });

    candleSeriesRef.current = candleSeries;

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: '',
    });

    volumeSeriesRef.current = volumeSeries;

    volumeSeries.priceScale().applyOptions({
      scaleMargins: {
        top: 0.8,
        bottom: 0,
      },
    });

    const resizeObserver = new ResizeObserver(() => {
      if (containerRef.current) {
        chart.applyOptions({
          width: containerRef.current.clientWidth,
        });
      }
    });

    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      chart.remove();

      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
    };
  }, []);

  // ----------------------------------
  // BUILD HISTORICAL CANDLES
  // ----------------------------------

  function buildCandles(trades, interval) {
    const candles = new Map();

    const sortedTrades = [...trades].sort(
      (a, b) => a.time - b.time
    );

    for (const trade of sortedTrades) {
      const timestamp = Math.floor(trade.time / 1000);

      const candleTime =
        Math.floor(timestamp / interval) * interval;

      let candle = candles.get(candleTime);

      if (!candle) {
        candle = {
          time: candleTime,
          open: trade.price,
          high: trade.price,
          low: trade.price,
          close: trade.price,
          volume: trade.quantity,
        };
      } else {
        candle.high = Math.max(candle.high, trade.price);
        candle.low = Math.min(candle.low, trade.price);
        candle.close = trade.price;
        candle.volume += trade.quantity;
      }

      candles.set(candleTime, candle);
    }

    return Array.from(candles.values());
  }

  // ----------------------------------
  // REBUILD CHART ON TIMEFRAME CHANGE
  // ----------------------------------

  function rebuildChart(interval) {
    if (!candleSeriesRef.current || !volumeSeriesRef.current) {
      return;
    }

    const candles = buildCandles(
      allTradesRef.current,
      interval
    );

    candleMapRef.current = new Map(
      candles.map(candle => [candle.time, candle])
    );

    lastCandleTimeRef.current = candles.length
      ? candles[candles.length - 1].time
      : -Infinity;

    candleSeriesRef.current.setData(
      candles.map(candle => ({
        time: candle.time,
        open: candle.open,
        high: candle.high,
        low: candle.low,
        close: candle.close,
      }))
    );

    volumeSeriesRef.current.setData(
      candles.map(candle => ({
        time: candle.time,
        value: candle.volume,
        color:
          candle.close >= candle.open
            ? '#00C08780'
            : '#FF525280',
      }))
    );

    setCurrentCandle(
      candles.length
        ? { ...candles[candles.length - 1] }
        : null
    );

    chartRef.current?.timeScale().scrollToRealTime();
  }

  // ----------------------------------
  // TIMEFRAME SELECTION
  // ----------------------------------

  useEffect(() => {
    timeframeRef.current = timeframe;

    rebuildChart(timeframe);

    chartRef.current?.timeScale().applyOptions({
      timeVisible: true,
      secondsVisible: timeframe < 60,
    });
  }, [timeframe]);

  // ----------------------------------
  // PROCESS EXECUTED TRADES
  // ----------------------------------

  useEffect(() => {
    if (
      !tradeBatch ||
      tradeBatch.sequence === 0 ||
      tradeBatch.sequence === lastSequenceRef.current
    ) {
      return;
    }

    lastSequenceRef.current = tradeBatch.sequence;

    const newTrades = tradeBatch.trades;

    if (!newTrades?.length) return;

    allTradesRef.current.push(...newTrades);

    const interval = timeframeRef.current;

    let needsRebuild = false;

    for (const trade of newTrades) {
      const timestamp = Math.floor(trade.time / 1000);

      const candleTime =
        Math.floor(timestamp / interval) * interval;

      if (candleTime < lastCandleTimeRef.current) {
        needsRebuild = true;
        continue;
      }

      let candle = candleMapRef.current.get(candleTime);

      if (!candle) {
        candle = {
          time: candleTime,
          open: trade.price,
          high: trade.price,
          low: trade.price,
          close: trade.price,
          volume: trade.quantity,
        };
      } else {
        candle.high = Math.max(candle.high, trade.price);
        candle.low = Math.min(candle.low, trade.price);
        candle.close = trade.price;
        candle.volume += trade.quantity;
      }

      candleMapRef.current.set(candleTime, candle);

      lastCandleTimeRef.current = Math.max(
        lastCandleTimeRef.current,
        candleTime
      );

      candleSeriesRef.current?.update({
        time: candle.time,
        open: candle.open,
        high: candle.high,
        low: candle.low,
        close: candle.close,
      });

      volumeSeriesRef.current?.update({
        time: candle.time,
        value: candle.volume,
        color:
          candle.close >= candle.open
            ? '#00C08780'
            : '#FF525280',
      });

      setCurrentCandle({ ...candle });
    }

    if (needsRebuild) {
      rebuildChart(interval);
    }

    setLastTrade(newTrades[newTrades.length - 1]);

    chartRef.current?.timeScale().scrollToRealTime();
  }, [tradeBatch]);

  // ----------------------------------
  // UI
  // ----------------------------------

  return (
    <div style={styles.wrapper}>

      <div style={styles.header}>
        <div>
          <div style={styles.symbol}>
            RNG MARKET
            <span style={styles.exchange}>
              SIMULATED EXCHANGE
            </span>
          </div>

          <div style={styles.company}>
            LIMIT ORDER BOOK MARKET SIMULATOR
          </div>
        </div>

        <div>
          <div style={styles.price}>
            {lastTrade
              ? lastTrade.price.toFixed(2)
              : '--.--'}

            <span style={styles.marketStatus}>
              {lastTrade ? ' ● LIVE' : ' ● WAITING'}
            </span>
          </div>

          <div style={styles.company}>
            LAST EXECUTED TRADE
          </div>
        </div>
      </div>

      <div style={styles.toolbar}>
        {TIMEFRAMES.map(item => (
          <button
            key={item.seconds}
            onClick={() => setTimeframe(item.seconds)}
            style={
              timeframe === item.seconds
                ? styles.activeTab
                : styles.tab
            }
          >
            {item.label}
          </button>
        ))}

        <span style={styles.chartType}>
          CANDLESTICK
        </span>
      </div>

      <div
        ref={containerRef}
        style={{
          width: '100%',
          minHeight: '450px',
        }}
      />

      <div style={styles.footer}>
        <span>
          OPEN
          <b>
            {currentCandle
              ? currentCandle.open.toFixed(2)
              : '--'}
          </b>
        </span>

        <span>
          HIGH
          <b style={styles.positive}>
            {currentCandle
              ? currentCandle.high.toFixed(2)
              : '--'}
          </b>
        </span>

        <span>
          LOW
          <b style={styles.negative}>
            {currentCandle
              ? currentCandle.low.toFixed(2)
              : '--'}
          </b>
        </span>

        <span>
          CLOSE
          <b>
            {currentCandle
              ? currentCandle.close.toFixed(2)
              : '--'}
          </b>
        </span>

        <span>
          VOLUME
          <b>
            {currentCandle
              ? currentCandle.volume.toLocaleString()
              : '--'}
          </b>
        </span>

        <span>
          TIMEFRAME
          <b>
            {TIMEFRAMES.find(
              item => item.seconds === timeframe
            )?.label}
          </b>
        </span>
      </div>
    </div>
  );
}

// ----------------------------------
// STYLES
// ----------------------------------

const styles = {
  wrapper: {
    background: '#101418',
    color: '#E6EAF0',
    padding: '20px',
    border: '1px solid #28313A',
    borderRadius: '8px',
    fontFamily: 'Arial, sans-serif',
    width: '100%',
    boxSizing: 'border-box',
  },

  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '15px',
    paddingBottom: '18px',
    borderBottom: '1px solid #28313A',
  },

  symbol: {
    fontSize: '22px',
    fontWeight: 'bold',
    color: '#FFFFFF',
  },

  exchange: {
    fontSize: '10px',
    color: '#FF9800',
    marginLeft: '10px',
  },

  company: {
    color: '#84909C',
    fontSize: '11px',
    marginTop: '5px',
    letterSpacing: '1px',
  },

  price: {
    fontSize: '22px',
    fontWeight: 'bold',
  },

  marketStatus: {
    fontSize: '11px',
    color: '#00C087',
    marginLeft: '8px',
  },

  toolbar: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    flexWrap: 'wrap',
    padding: '18px 0',
    color: '#84909C',
    fontSize: '12px',
  },

  tab: {
    background: 'transparent',
    border: '1px solid #28313A',
    color: '#84909C',
    padding: '6px 12px',
    borderRadius: '3px',
    cursor: 'pointer',
  },

  activeTab: {
    background: '#FF9800',
    border: '1px solid #FF9800',
    color: '#101418',
    padding: '6px 12px',
    borderRadius: '3px',
    fontWeight: 'bold',
    cursor: 'pointer',
  },

  chartType: {
    marginLeft: 'auto',
    color: '#FF9800',
    fontWeight: 'bold',
  },

  footer: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '25px',
    paddingTop: '18px',
    borderTop: '1px solid #28313A',
    fontSize: '10px',
    color: '#84909C',
  },

  positive: {
    color: '#00C087',
  },

  negative: {
    color: '#FF5252',
  },
};

export default Chart;
