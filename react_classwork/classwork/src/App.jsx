import { useEffect, useRef, useState } from 'react';
import Chart from './charts.jsx';
import './App.css';

// ==========================================
// CONFIGURATION
// ==========================================

// MARKET

const INITIAL_PRICE = 100;
const TICK_SIZE = 0.1;

// RNG TRADERS

const TRADER_COUNT = 1000000;

// BUY / SELL PROBABILITIES

const CHANCE_PERCENT_FOR_BUY = 50;
const CHANCE_PERCENT_FOR_SELL = 50;

// MAKER / TAKER PROBABILITIES

const CHANCE_PERCENT_FOR_MAKER = 10;
const CHANCE_PERCENT_FOR_TAKER = 90;

// RANDOM PRICE RANGE

const PRICE_RANGE_PERCENT = 1;

// SIMULATION SPEED

const SIMULATION_INTERVAL = 10;

// ORDER QUANTITY

const MIN_ORDER_QUANTITY = 1;
const MAX_ORDER_QUANTITY = 2000;

// ==========================================
// CONFIGURATION VALIDATION
// ==========================================

if (
  CHANCE_PERCENT_FOR_BUY + CHANCE_PERCENT_FOR_SELL !== 100
) {
  throw new Error('BUY and SELL probabilities must total 100%.');
}

if (
  CHANCE_PERCENT_FOR_MAKER + CHANCE_PERCENT_FOR_TAKER !== 100
) {
  throw new Error('MAKER and TAKER probabilities must total 100%.');
}

if (
  CHANCE_PERCENT_FOR_BUY < 0 ||
  CHANCE_PERCENT_FOR_SELL < 0 ||
  CHANCE_PERCENT_FOR_MAKER < 0 ||
  CHANCE_PERCENT_FOR_TAKER < 0 ||
  CHANCE_PERCENT_FOR_BUY > 100 ||
  CHANCE_PERCENT_FOR_SELL > 100 ||
  CHANCE_PERCENT_FOR_MAKER > 100 ||
  CHANCE_PERCENT_FOR_TAKER > 100
) {
  throw new Error('Probabilities must be between 0 and 100.');
}

if (
  TICK_SIZE <= 0 ||
  PRICE_RANGE_PERCENT < 0 ||
  TRADER_COUNT < 1 ||
  SIMULATION_INTERVAL < 1
) {
  throw new Error('Invalid simulation configuration.');
}

// ==========================================
// GLOBAL ORDER ID
// ==========================================

let orderId = 1;

// ==========================================
// ORDER BOOK HELPERS
// ==========================================

function sortBook(book) {

  // Highest bid first

  book.bids.sort(
    (a, b) => b.price - a.price || a.id - b.id
  );

  // Lowest ask first

  book.asks.sort(
    (a, b) => a.price - b.price || a.id - b.id
  );

}

// ==========================================
// INITIAL ORDER BOOK
// ==========================================

function createInitialBook() {

  return {

    bids: [
      {
        id: orderId++,
        trader: 'BOT_01',
        price: 99.9,
        quantity: 20,
        type: 'MAKER',
      },
      {
        id: orderId++,
        trader: 'BOT_02',
        price: 99.8,
        quantity: 30,
        type: 'MAKER',
      },
      {
        id: orderId++,
        trader: 'BOT_03',
        price: 99.7,
        quantity: 40,
        type: 'MAKER',
      },
    ],

    asks: [
      {
        id: orderId++,
        trader: 'BOT_04',
        price: 100.1,
        quantity: 20,
        type: 'MAKER',
      },
      {
        id: orderId++,
        trader: 'BOT_05',
        price: 100.2,
        quantity: 30,
        type: 'MAKER',
      },
      {
        id: orderId++,
        trader: 'BOT_06',
        price: 100.3,
        quantity: 40,
        type: 'MAKER',
      },
    ],

  };

}

// ==========================================
// RANDOM TICK-ALIGNED PRICE GENERATOR
// ==========================================

function randomPrice(minPrice, maxPrice) {

  const minTick = Math.ceil(
    minPrice / TICK_SIZE - 1e-9
  );

  const maxTick = Math.floor(
    maxPrice / TICK_SIZE + 1e-9
  );

  // No valid price available

  if (minTick > maxTick) {
    return null;
  }

  // Select random valid tick

  const randomTick =
    Math.floor(
      Math.random() * (maxTick - minTick + 1)
    ) + minTick;

  return Number(
    (randomTick * TICK_SIZE).toFixed(8)
  );

}

// ==========================================
// MATCHING ENGINE
// ==========================================

function processOrder(book, incomingOrder) {

  const trades = [];

  const oppositeBook =
    incomingOrder.side === 'BUY'
      ? book.asks
      : book.bids;

  // ========================================
  // MATCH ORDERS
  // ========================================

  while (
    incomingOrder.quantity > 0 &&
    oppositeBook.length > 0
  ) {

    const bestOrder = oppositeBook[0];

    // Check price compatibility

    const canMatch =
      incomingOrder.side === 'BUY'
        ? incomingOrder.price >= bestOrder.price
        : incomingOrder.price <= bestOrder.price;

    if (!canMatch) break;

    // Calculate executable quantity

    const executedQuantity = Math.min(
      incomingOrder.quantity,
      bestOrder.quantity
    );

    // Resting order determines execution price

    trades.push({

      price: bestOrder.price,

      quantity: executedQuantity,

      buyer:
        incomingOrder.side === 'BUY'
          ? incomingOrder.trader
          : bestOrder.trader,

      seller:
        incomingOrder.side === 'SELL'
          ? incomingOrder.trader
          : bestOrder.trader,

      time: Date.now(),

    });

    // Update quantities

    incomingOrder.quantity -= executedQuantity;

    bestOrder.quantity -= executedQuantity;

    // Remove completely filled orders

    if (bestOrder.quantity === 0) {
      oppositeBook.shift();
    }

  }

  // ========================================
  // REMAINING QUANTITY
  // ========================================

  // MAKER orders can rest in the book.
  // Unfilled TAKER quantities are cancelled.

  if (
    incomingOrder.quantity > 0 &&
    incomingOrder.type === 'MAKER'
  ) {

    if (incomingOrder.side === 'BUY') {

      book.bids.push(incomingOrder);

    } else {

      book.asks.push(incomingOrder);

    }

  }

  sortBook(book);

  return trades;

}

// ==========================================
// RNG TRADER GENERATOR
// ==========================================

function generateRandomOrder(
  midPrice,
  traderId,
  bestBid,
  bestAsk
) {

  // ========================================
  // BUY / SELL SELECTION
  // ========================================

  const side =
    Math.random() * 100 < CHANCE_PERCENT_FOR_BUY
      ? 'BUY'
      : 'SELL';

  // ========================================
  // MAKER / TAKER SELECTION
  // ========================================

  const type =
    Math.random() * 100 < CHANCE_PERCENT_FOR_MAKER
      ? 'MAKER'
      : 'TAKER';

  // ========================================
  // RANDOM QUANTITY
  // ========================================

  const quantity =
    Math.floor(
      Math.random() *
      (MAX_ORDER_QUANTITY - MIN_ORDER_QUANTITY + 1)
    ) + MIN_ORDER_QUANTITY;

  // ========================================
  // PRICE RANGE: CURRENT MID +/- 1%
  // ========================================

  const lowerPrice =
    midPrice * (1 - PRICE_RANGE_PERCENT / 100);

  const upperPrice =
    midPrice * (1 + PRICE_RANGE_PERCENT / 100);

  let minPrice;
  let maxPrice;

  // ========================================
  // MAKER ORDERS
  // ========================================

  if (type === 'MAKER') {

    if (side === 'BUY') {

      // Random buy price.
      // Cannot cross best ask.

      minPrice = lowerPrice;

      maxPrice = Math.min(
        upperPrice,
        bestAsk - TICK_SIZE
      );

    } else {

      // Random sell price.
      // Cannot cross best bid.

      minPrice = Math.max(
        lowerPrice,
        bestBid + TICK_SIZE
      );

      maxPrice = upperPrice;

    }

  }

  // ========================================
  // TAKER ORDERS
  // ========================================

  else {

    if (side === 'BUY') {

      // Buy must reach or exceed best ask.

      minPrice = Math.max(
        lowerPrice,
        bestAsk
      );

      maxPrice = upperPrice;

    } else {

      // Sell must reach or go below best bid.

      minPrice = lowerPrice;

      maxPrice = Math.min(
        upperPrice,
        bestBid
      );

    }

  }

  // ========================================
  // GENERATE RANDOM PRICE
  // ========================================

  const price = randomPrice(
    minPrice,
    maxPrice
  );

  // Skip invalid orders

  if (price === null) {
    return null;
  }

  // ========================================
  // RETURN ORDER
  // ========================================

  return {

    id: orderId++,

    trader: `BOT_${String(traderId).padStart(6, '0')}`,

    side,

    type,

    price,

    quantity,

  };

}

// ==========================================
// MAIN APPLICATION
// ==========================================

export default function App() {

  // ========================================
  // REFS
  // ========================================

  const bookRef = useRef(createInitialBook());

  const lastPriceRef = useRef(INITIAL_PRICE);

  const tradeSequenceRef = useRef(0);

  // ========================================
  // STATE
  // ========================================

  const [book, setBook] = useState(bookRef.current);

  const [trades, setTrades] = useState([]);

  const [tradeBatch, setTradeBatch] = useState({
    sequence: 0,
    trades: [],
  });

  const [lastPrice, setLastPrice] = useState(INITIAL_PRICE);

  const [volume, setVolume] = useState(0);

  const [totalTrades, setTotalTrades] = useState(0);

  const [totalOrders, setTotalOrders] = useState(0);

  const [makerOrders, setMakerOrders] = useState(0);

  const [takerOrders, setTakerOrders] = useState(0);

  const [running, setRunning] = useState(true);

  // ========================================
  // SIMULATION ENGINE
  // ========================================

  useEffect(() => {

    if (!running) return;

    const interval = setInterval(() => {

      const currentBook = bookRef.current;

      // ======================================
      // BEST BID / ASK
      // ======================================

      const bestBid =
        currentBook.bids[0]?.price ??
        lastPriceRef.current - TICK_SIZE;

      const bestAsk =
        currentBook.asks[0]?.price ??
        lastPriceRef.current + TICK_SIZE;

      // ======================================
      // MID PRICE
      // ======================================

      const midPrice = (bestBid + bestAsk) / 2;

      // ======================================
      // RANDOM TRADER
      // ======================================

      const traderId =
        Math.floor(Math.random() * TRADER_COUNT) + 1;

      // ======================================
      // GENERATE RANDOM ORDER
      // ======================================

      const order = generateRandomOrder(
        midPrice,
        traderId,
        bestBid,
        bestAsk
      );

      // Skip invalid orders

      if (!order) return;

      // ======================================
      // ORDER STATISTICS
      // ======================================

      setTotalOrders(prev => prev + 1);

      if (order.type === 'MAKER') {

        setMakerOrders(prev => prev + 1);

      } else {

        setTakerOrders(prev => prev + 1);

      }

      // ======================================
      // MATCHING ENGINE
      // ======================================

      const executedTrades = processOrder(
        currentBook,
        order
      );

      // ======================================
      // UPDATE ORDER BOOK
      // ======================================

      setBook({

        bids: [...currentBook.bids],

        asks: [...currentBook.asks],

      });

      // ======================================
      // PROCESS EXECUTED TRADES
      // ======================================

      if (executedTrades.length > 0) {

        const latestTrade =
          executedTrades[executedTrades.length - 1];

        // Update last traded price

        lastPriceRef.current = latestTrade.price;

        setLastPrice(latestTrade.price);

        // Calculate executed volume

        const executedVolume = executedTrades.reduce(
          (sum, trade) => sum + trade.quantity,
          0
        );

        setVolume(prev => prev + executedVolume);

        // Count executed trades

        setTotalTrades(
          prev => prev + executedTrades.length
        );

        // ====================================
        // SEND TRADES TO CHART
        // ====================================

        tradeSequenceRef.current += 1;

        setTradeBatch({

          sequence: tradeSequenceRef.current,

          trades: executedTrades,

        });

        // ====================================
        // TRADE HISTORY
        // ====================================

        const sequence = tradeSequenceRef.current;

        setTrades(prev => [

          ...executedTrades.map((trade, index) => ({

            ...trade,

            id: `${sequence}-${index}`,

          })),

          ...prev,

        ].slice(0, 12));

      }

    }, SIMULATION_INTERVAL);

    return () => clearInterval(interval);

  }, [running]);

  // ==========================================
  // MARKET STATISTICS
  // ==========================================

  const bestBid = book.bids[0]?.price ?? '-';

  const bestAsk = book.asks[0]?.price ?? '-';

  const spread =
    typeof bestBid === 'number' &&
    typeof bestAsk === 'number'
      ? (bestAsk - bestBid).toFixed(2)
      : '-';

  const makerPercentage =
    totalOrders > 0
      ? ((makerOrders / totalOrders) * 100).toFixed(1)
      : '0.0';

  const takerPercentage =
    totalOrders > 0
      ? ((takerOrders / totalOrders) * 100).toFixed(1)
      : '0.0';

  // ==========================================
  // UI
  // ==========================================

  return (

    <div className="terminal">

      {/* HEADER */}

      <header className="topbar">

        <div>

          <h2>MARKET TERMINAL</h2>

          <span>LOB SIMULATOR / RNG MARKET</span>

        </div>

        <button
          className={running ? 'stop' : 'start'}
          onClick={() => setRunning(prev => !prev)}
        >

          {running
            ? 'PAUSE SIMULATION'
            : 'START SIMULATION'}

        </button>

      </header>

      {/* MARKET STATISTICS */}

      <section className="stats">

        <div className="stat">
          <label>LAST TRADED PRICE</label>
          <strong>{lastPrice.toFixed(2)}</strong>
        </div>

        <div className="stat">
          <label>BEST BID</label>
          <strong className="green">{bestBid}</strong>
        </div>

        <div className="stat">
          <label>BEST ASK</label>
          <strong className="red">{bestAsk}</strong>
        </div>

        <div className="stat">
          <label>BID-ASK SPREAD</label>
          <strong>{spread}</strong>
        </div>

        <div className="stat">
          <label>TOTAL VOLUME</label>
          <strong>{volume.toLocaleString()}</strong>
        </div>

        <div className="stat">
          <label>EXECUTED TRADES</label>
          <strong>{totalTrades.toLocaleString()}</strong>
        </div>

      </section>

      {/* MAKER / TAKER STATISTICS */}

      <section className="stats">

        <div className="stat">
          <label>TOTAL INCOMING ORDERS</label>
          <strong>{totalOrders.toLocaleString()}</strong>
        </div>

        <div className="stat">
          <label>MAKER ORDERS</label>
          <strong className="green">
            {makerOrders.toLocaleString()}
          </strong>
        </div>

        <div className="stat">
          <label>TAKER ORDERS</label>
          <strong className="red">
            {takerOrders.toLocaleString()}
          </strong>
        </div>

        <div className="stat">
          <label>MAKER RATIO</label>
          <strong className="green">
            {makerPercentage}%
          </strong>
        </div>

        <div className="stat">
          <label>TAKER RATIO</label>
          <strong className="red">
            {takerPercentage}%
          </strong>
        </div>

      </section>

      {/* LIVE CHART */}

      <section className="panel">

        <Chart tradeBatch={tradeBatch} />

      </section>

      {/* LIMIT ORDER BOOK */}

      <section className="panel">

        <div className="panel-heading">

          <h3>LIMIT ORDER BOOK</h3>

          <span>PRICE / QUANTITY</span>

        </div>

        <div className="orderbook">

          {/* ASK SIDE */}

          <div className="book-side">

            <h4 className="red">ASK ORDERS</h4>

            <div className="book-header">
              <span>PRICE</span>
              <span>QUANTITY</span>
            </div>

            {book.asks.slice(0, 8).map(order => (

              <div className="book-row" key={order.id}>

                <span className="red">
                  {order.price.toFixed(2)}
                </span>

                <span>{order.quantity}</span>

              </div>

            ))}

          </div>

          {/* BID SIDE */}

          <div className="book-side">

            <h4 className="green">BID ORDERS</h4>

            <div className="book-header">
              <span>PRICE</span>
              <span>QUANTITY</span>
            </div>

            {book.bids.slice(0, 8).map(order => (

              <div className="book-row" key={order.id}>

                <span className="green">
                  {order.price.toFixed(2)}
                </span>

                <span>{order.quantity}</span>

              </div>

            ))}

          </div>

        </div>

      </section>

      {/* RECENT EXECUTED TRADES */}

      <section className="panel">

        <div className="panel-heading">

          <h3>RECENT EXECUTED TRADES</h3>

          <span>TRADE TAPE</span>

        </div>

        <div className="trade-header">

          <span>PRICE</span>
          <span>QUANTITY</span>
          <span>BUYER</span>
          <span>SELLER</span>

        </div>

        {trades.map(trade => (

          <div className="trade-row" key={trade.id}>

            <span className="green">
              {trade.price.toFixed(2)}
            </span>

            <span>{trade.quantity}</span>

            <span>{trade.buyer}</span>

            <span>{trade.seller}</span>

          </div>

        ))}

        {trades.length === 0 && (

          <p className="empty">
            Waiting for executions...
          </p>

        )}

      </section>

      {/* FOOTER */}

      <footer>

        SIMULATED MARKET DATA
        {' · '}
        RANDOM TRADER POOL: {TRADER_COUNT.toLocaleString()}
        {' · '}
        ORDER INTERVAL: {SIMULATION_INTERVAL}ms
        {' · '}
        PRICE RANGE: ±{PRICE_RANGE_PERCENT}%
        {' · '}
        BUY: {CHANCE_PERCENT_FOR_BUY}%
        {' · '}
        SELL: {CHANCE_PERCENT_FOR_SELL}%
        {' · '}
        MAKER: {CHANCE_PERCENT_FOR_MAKER}%
        {' · '}
        TAKER: {CHANCE_PERCENT_FOR_TAKER}%

      </footer>

    </div>

  );

}