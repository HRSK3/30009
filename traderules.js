/* =====================================================================
   HRSK3 / 30009 — SINGLE SOURCE OF TRUTH: TRADERULES.JS
   Modify ONLY this file whenever you want to adjust strategy rules,
   time windows, SL/TP/BE/TSL levels, or the U13 stock whitelist.
   ===================================================================== */

window.RULEBOOK = {
  EOD_EXIT_IST: '15:15',
  EOD_EXIT_MINS: 915, // 15 * 60 + 15

  /* -------------------------------------------------------------------
     1. 5 DAYS UNIVERSE (NIFTY 50 — ORB TRAP REVERSAL)
     ------------------------------------------------------------------- */
  NIFTY: {
    symbol: 'NIFTY',
    instrumentKey: 'NSE_INDEX|Nifty 50',
    lotSize: 65,
    maxTradesPerDay: 1,
    strikeStep: 50,
    monthlyLossPauseINR: -4200,
    consecutiveSlPauseDays: 5,
    consecutiveSlCount: 3,
    recommendedBufferINR: '₹35,000–₹40,000',

    days: {
      Mon: {
        orbBars: 6,                 // 30-min ORB (09:15–09:45)
        windows: [[585, 690]],      // 09:45–11:30 IST
        minScore: 3,                // ≥ 3 / 4
        deltaFloor: null,           // None (N/A)
        strikeMode: '1-OTM',        // ATM ± 50
        slPts: 20,
        tpPts: 60,
        beTriggerPts: 30,
        bePts: 6,
        windowLabel: '09:45–11:30 IST • ≥3/4 Filters'
      },
      Tue: {
        orbBars: 3,                 // 15-min ORB (09:15–09:30)
        windows: [[675, 750]],      // 11:15–12:30 IST only (skip PM)
        minScore: 4,                // 4 / 4 strict
        deltaFloor: 0.48,           // |Delta| ≥ 0.48
        strikeMode: 'ATM',          // round(Spot / 50) * 50
        slPts: 30,
        tpPts: 90,
        beTriggerPts: 45,
        bePts: 10,
        windowLabel: '11:15–12:30 IST (0DTE • Skip PM)'
      },
      WedFri: {
        orbBars: 3,                 // 15-min ORB (09:15–09:30)
        windows: [[675, 750], [795, 905]], // 11:15–12:30 & 13:15–15:05 IST
        minScore: 4,                // 4 / 4 strict
        deltaFloor: 0.42,           // |Delta| ≥ 0.42
        strikeMode: '1-OTM',        // ATM ± 50
        slPts: 20,
        tpPts: 60,
        beTriggerPts: 30,
        bePts: 6,
        windowLabel: '11:15–12:30 & 13:15–15:05 IST'
      }
    }
  },

  /* -------------------------------------------------------------------
     2. 13 STOCK UNIVERSE (FINAL STRANGER — MORNING BREAKOUT)
     ------------------------------------------------------------------- */
  U13: {
    maxTradesPerDay: 1,
    orbBars: 3,                     // 15-min ORB (09:15–09:30)
    activeWindow: [570, 690],       // 09:30–11:30 IST
    minRvol: 1.10,
    minBodyRangeRatio: 0.60,
    minAdx: 25.0,
    slINR: -2000,
    spotSlCapPct: 0.008,            // 0.8% spot move cap
    tpINR: 5000,
    tsl1TriggerINR: 2000,
    tsl1LockINR: 300,
    tsl2TriggerINR: 4000,
    tsl2LockINR: 1000,
    thetaAtmDaysThreshold: 7,       // ≤ 7 days to expiry -> ATM
    rollSkipDaysThreshold: 3,       // Final 2–3 days -> skip/roll to next month

    // Strictly excludes BEL, TATAMOTORS, TCS
    whitelist: [
      { sym: 'SUNPHARMA',  lot: 350 },
      { sym: 'HDFCBANK',   lot: 550 },
      { sym: 'ICICIBANK',  lot: 700 },
      { sym: 'AXISBANK',   lot: 625 },
      { sym: 'SBIN',       lot: 750 },
      { sym: 'RELIANCE',   lot: 500 },
      { sym: 'BHARTIARTL', lot: 475 },
      { sym: 'INFY',       lot: 400 },
      { sym: 'M&M',        lot: 175 },
      { sym: 'BAJFINANCE', lot: 125 },
      { sym: 'HAL',        lot: 150 },
      { sym: 'LT',         lot: 150 },
      { sym: 'TRENT',      lot: 100 }
    ]
  }
};

/* Helper: Return today's Nifty rule config */
window.getNiftyDayConfig = function (weekdayShort) {
  const wd = weekdayShort || new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short'
  }).format(new Date());

  if (wd === 'Mon') return { weekday: wd, ...window.RULEBOOK.NIFTY.days.Mon };
  if (wd === 'Tue') return { weekday: wd, ...window.RULEBOOK.NIFTY.days.Tue };
  return { weekday: wd, ...window.RULEBOOK.NIFTY.days.WedFri };
};

/* Helper: Compute RSI-14 array from candle closes */
function calcRsi14(closes) {
  const rsi = new Array(closes.length).fill(50);
  if (closes.length < 15) return rsi;
  let gainSum = 0, lossSum = 0;
  for (let i = 1; i <= 14; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gainSum += diff;
    else lossSum -= diff;
  }
  let avgGain = gainSum / 14;
  let avgLoss = lossSum / 14;
  rsi[14] = avgLoss === 0 ? 100 : 100 - (100 / (1 + avgGain / avgLoss));

  for (let i = 15; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff >= 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = ((avgGain * 13) + gain) / 14;
    avgLoss = ((avgLoss * 13) + loss) / 14;
    rsi[i] = avgLoss === 0 ? 100 : 100 - (100 / (1 + avgGain / avgLoss));
  }
  return rsi;
}

/* Helper: Epoch seconds -> IST minutes from midnight */
function epochSecToIstMins(sec) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23'
  }).formatToParts(new Date(sec * 1000));
  const h = Number((parts.find(p => p.type === 'hour') || {}).value || 0);
  const m = Number((parts.find(p => p.type === 'minute') || {}).value || 0);
  return h * 60 + m;
}

/* =====================================================================
   SINGLE EVALUATOR: window.evaluateNiftySignal(candles, weekdayShort)
   candles format: [[epochSec, open, high, low, close, volume], ...]
   Returns the #1 earliest valid signal object, or null if none.
   ===================================================================== */
window.evaluateNiftySignal = function (candles, weekdayShort) {
  const cfg = window.getNiftyDayConfig(weekdayShort);
  if (!Array.isArray(candles) || candles.length <= cfg.orbBars + 1) return null;

  const orbSlice = candles.slice(0, cfg.orbBars);
  const oh = Math.max(...orbSlice.map(c => Number(c[2])));
  const ol = Math.min(...orbSlice.map(c => Number(c[3])));
  if (!(oh > ol)) return null;

  const closes = candles.map(c => Number(c[4]));
  const rsiArr = calcRsi14(closes);
  const ranges = candles.map(c => Number(c[2]) - Number(c[3]));

  let runningTpv = 0;

  for (let i = 0; i < candles.length; i++) {
    const [ts, o, h, l, c] = candles[i].map(Number);
    const typical = (h + l + c) / 3;
    runningTpv += typical;
    const twap = runningTpv / (i + 1); // Equal-weight TWAP labelled VWAP

    if (i <= cfg.orbBars) continue;

    const cMins = epochSecToIstMins(ts);
    const inWindow = cfg.windows.some(([start, end]) => cMins >= start && cMins <= end);
    if (!inWindow) continue;

    const [, pO, pH, pL, pC] = candles[i - 1].map(Number);

    // STRICT 2-BAR BODY-CLOSE TRAP (Wicks alone ignored)
    const isPeTrap = pC > oh && c < oh; // Prior closed above ORH, curr closed back below ORH
    const isCeTrap = pC < ol && c > ol; // Prior closed below ORL, curr closed back above ORL
    if (!isPeTrap && !isCeTrap) continue;

    const side = isPeTrap ? 'PE' : 'CE';

    // 4 Spot Confirmation Filters
    let score = 0;

    // 1. TWAP (labelled VWAP)
    const fTwap = side === 'PE' ? c < twap : c > twap;
    if (fTwap) score++;

    // 2. RVOL > 1.2 (Range-proxy vs 20-bar rolling average)
    const lookbackStart = Math.max(0, i - 20);
    const avgRangeSlice = ranges.slice(lookbackStart, i);
    const avgRange = avgRangeSlice.length
      ? avgRangeSlice.reduce((a, b) => a + b, 0) / avgRangeSlice.length
      : ranges[i];
    const fRvol = avgRange > 0 && ranges[i] > 1.2 * avgRange;
    if (fRvol) score++;

    // 3. Candle Structure (rejection wick > body OR close breaks prior high/low)
    const body = Math.abs(c - o);
    const upperWick = h - Math.max(o, c);
    const lowerWick = Math.min(o, c) - l;
    const fStruct = side === 'PE'
      ? (upperWick > body || c < pL)
      : (lowerWick > body || c > pH);
    if (fStruct) score++;

    // 4. RSI-14 Divergence (≥ 3 pts pull away from breakout peak/trough)
    const fRsi = side === 'PE'
      ? (rsiArr[i - 1] - rsiArr[i]) >= 3
      : (rsiArr[i] - rsiArr[i - 1]) >= 3;
    if (fRsi) score++;

    if (score >= cfg.minScore) {
      return {
        index: i,
        ts,
        spotPrice: c,
        side,
        score,
        twap,
        orbHigh: oh,
        orbLow: ol,
        config: cfg,
        filters: { fTwap, fRvol, fStruct, fRsi }
      };
    }
  }

  return null;
};

/* Helper: Determine U13 Monthly Expiry Strike Mode (Theta Protection) */
window.getU13StrikeMode = function (expiryDateStr) {
  const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  const dToday = new Date(todayStr + 'T00:00:00+05:30');
  const dExp = new Date(expiryDateStr + 'T00:00:00+05:30');
  const diffDays = Math.ceil((dExp - dToday) / (1000 * 60 * 60 * 24));

  if (diffDays <= window.RULEBOOK.U13.rollSkipDaysThreshold) {
    return { mode: 'ROLL_NEXT_MONTH', daysToExpiry: diffDays, strikeType: '1-OTM' };
  }
  if (diffDays <= window.RULEBOOK.U13.thetaAtmDaysThreshold) {
    return { mode: 'CURRENT_MONTH', daysToExpiry: diffDays, strikeType: 'ATM' };
  }
  return { mode: 'CURRENT_MONTH', daysToExpiry: diffDays, strikeType: '1-OTM' };
};
