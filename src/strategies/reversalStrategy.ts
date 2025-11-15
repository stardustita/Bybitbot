import { Candle, TechnicalAnalysis, IndicatorResults } from '../utils/indicators';
import { BotConfig } from '../config/config';
import { logger } from '../utils/logger';

export enum SignalType {
  LONG = 'LONG',
  SHORT = 'SHORT',
  NONE = 'NONE',
}

export interface TradeSignal {
  type: SignalType;
  confidence: number;
  reason: string;
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
}

export class ReversalStrategy {
  private ta: TechnicalAnalysis;
  private config: BotConfig;

  constructor(config: BotConfig) {
    this.ta = new TechnicalAnalysis();
    this.config = config;
  }

  // Rileva trend rialzista (Higher Highs e Higher Lows)
  private detectUptrend(candles: Candle[], minCandles: number = 5): boolean {
    if (candles.length < minCandles) return false;

    const recentCandles = candles.slice(-minCandles);
    let higherHighs = 0;
    let higherLows = 0;

    for (let i = 1; i < recentCandles.length; i++) {
      if (recentCandles[i].high > recentCandles[i - 1].high) higherHighs++;
      if (recentCandles[i].low > recentCandles[i - 1].low) higherLows++;
    }

    return higherHighs >= minCandles * 0.6 && higherLows >= minCandles * 0.6;
  }

  // Rileva trend ribassista (Lower Highs e Lower Lows)
  private detectDowntrend(candles: Candle[], minCandles: number = 5): boolean {
    if (candles.length < minCandles) return false;

    const recentCandles = candles.slice(-minCandles);
    let lowerHighs = 0;
    let lowerLows = 0;

    for (let i = 1; i < recentCandles.length; i++) {
      if (recentCandles[i].high < recentCandles[i - 1].high) lowerHighs++;
      if (recentCandles[i].low < recentCandles[i - 1].low) lowerLows++;
    }

    return lowerHighs >= minCandles * 0.6 && lowerLows >= minCandles * 0.6;
  }

  // Rileva reversal rialzista (da downtrend a uptrend)
  private detectBullishReversal(candles: Candle[], indicators: IndicatorResults): boolean {
    const currentCandle = candles[candles.length - 1];
    const previousCandle = candles[candles.length - 2];

    // Condizioni per reversal rialzista:
    // 1. Era in downtrend
    const wasDowntrend = this.detectDowntrend(candles.slice(0, -1), this.config.reversal.minCandlesForTrend);

    // 2. RSI oversold e sta risalendo
    const rsiOversold = indicators.rsi < this.config.indicators.rsi.oversold;

    // 3. Prezzo tocca o supera la banda di Bollinger inferiore
    const touchedLowerBB = previousCandle.low <= indicators.bb.lower && currentCandle.close > indicators.bb.lower;

    // 4. MACD histogram sta per diventare positivo o è appena diventato positivo
    const macdCrossover = indicators.macd.histogram > 0 && indicators.macd.histogram < 0.01;

    // 5. Candela rialzista (close > open)
    const bullishCandle = currentCandle.close > currentCandle.open;

    // 6. Volume spike
    const volumeSpike = this.ta.detectVolumeSpike(candles, this.config.reversal.volumeSpikeThreshold);

    // Conta quante condizioni sono soddisfatte
    let signals = 0;
    if (wasDowntrend) signals++;
    if (rsiOversold) signals++;
    if (touchedLowerBB) signals++;
    if (macdCrossover) signals++;
    if (bullishCandle) signals++;
    if (volumeSpike) signals++;

    return signals >= 3; // Almeno 3 condizioni devono essere soddisfatte
  }

  // Rileva reversal ribassista (da uptrend a downtrend)
  private detectBearishReversal(candles: Candle[], indicators: IndicatorResults): boolean {
    const currentCandle = candles[candles.length - 1];
    const previousCandle = candles[candles.length - 2];

    // Condizioni per reversal ribassista:
    // 1. Era in uptrend
    const wasUptrend = this.detectUptrend(candles.slice(0, -1), this.config.reversal.minCandlesForTrend);

    // 2. RSI overbought e sta scendendo
    const rsiOverbought = indicators.rsi > this.config.indicators.rsi.overbought;

    // 3. Prezzo tocca o supera la banda di Bollinger superiore
    const touchedUpperBB = previousCandle.high >= indicators.bb.upper && currentCandle.close < indicators.bb.upper;

    // 4. MACD histogram sta per diventare negativo o è appena diventato negativo
    const macdCrossover = indicators.macd.histogram < 0 && indicators.macd.histogram > -0.01;

    // 5. Candela ribassista (close < open)
    const bearishCandle = currentCandle.close < currentCandle.open;

    // 6. Volume spike
    const volumeSpike = this.ta.detectVolumeSpike(candles, this.config.reversal.volumeSpikeThreshold);

    // Conta quante condizioni sono soddisfatte
    let signals = 0;
    if (wasUptrend) signals++;
    if (rsiOverbought) signals++;
    if (touchedUpperBB) signals++;
    if (macdCrossover) signals++;
    if (bearishCandle) signals++;
    if (volumeSpike) signals++;

    return signals >= 3; // Almeno 3 condizioni devono essere soddisfatte
  }

  // Calcola stop loss e take profit dinamici basati su ATR e volatilità
  private calculateDynamicTPSL(candles: Candle[], entryPrice: number, isLong: boolean) {
    // Calcola ATR (Average True Range) semplificato
    const atr = this.calculateATR(candles, 14);
    const currentPrice = candles[candles.length - 1].close;

    // Stop Loss: basato su ATR e percentuale configurata
    const slDistance = Math.max(atr * 1.5, (entryPrice * this.config.risk.stopLossPercent) / 100);
    const stopLoss = isLong ? entryPrice - slDistance : entryPrice + slDistance;

    // Take Profit: rapporto risk/reward 2:1
    const tpDistance = slDistance * 2;
    const takeProfit = isLong ? entryPrice + tpDistance : entryPrice - tpDistance;

    return {
      stopLoss: Number(stopLoss.toFixed(2)),
      takeProfit: Number(takeProfit.toFixed(2)),
    };
  }

  // Calcola ATR semplificato
  private calculateATR(candles: Candle[], period: number = 14): number {
    const trueRanges = [];

    for (let i = 1; i < candles.length; i++) {
      const high = candles[i].high;
      const low = candles[i].low;
      const prevClose = candles[i - 1].close;

      const tr = Math.max(
        high - low,
        Math.abs(high - prevClose),
        Math.abs(low - prevClose)
      );
      trueRanges.push(tr);
    }

    const recentTR = trueRanges.slice(-period);
    return recentTR.reduce((a, b) => a + b, 0) / recentTR.length;
  }

  // Analizza il mercato e genera segnali di trading
  analyzeMarket(candles: Candle[]): TradeSignal {
    if (candles.length < 50) {
      return {
        type: SignalType.NONE,
        confidence: 0,
        reason: 'Dati insufficienti per l\'analisi',
        entryPrice: 0,
        stopLoss: 0,
        takeProfit: 0,
      };
    }

    const indicators = this.ta.getAllIndicators(candles, this.config);
    const currentPrice = candles[candles.length - 1].close;

    logger.info('Indicatori calcolati:', {
      rsi: indicators.rsi.toFixed(2),
      price: currentPrice,
      bbUpper: indicators.bb.upper.toFixed(2),
      bbLower: indicators.bb.lower.toFixed(2),
      macdHistogram: indicators.macd.histogram.toFixed(4),
    });

    // Verifica segnale LONG (reversal rialzista)
    if (this.detectBullishReversal(candles, indicators)) {
      const { stopLoss, takeProfit } = this.calculateDynamicTPSL(candles, currentPrice, true);

      return {
        type: SignalType.LONG,
        confidence: 0.75,
        reason: 'Reversal rialzista rilevato - RSI oversold, prezzo vicino a BB inferiore, MACD crossover',
        entryPrice: currentPrice,
        stopLoss,
        takeProfit,
      };
    }

    // Verifica segnale SHORT (reversal ribassista)
    if (this.detectBearishReversal(candles, indicators)) {
      const { stopLoss, takeProfit } = this.calculateDynamicTPSL(candles, currentPrice, false);

      return {
        type: SignalType.SHORT,
        confidence: 0.75,
        reason: 'Reversal ribassista rilevato - RSI overbought, prezzo vicino a BB superiore, MACD crossover',
        entryPrice: currentPrice,
        stopLoss,
        takeProfit,
      };
    }

    return {
      type: SignalType.NONE,
      confidence: 0,
      reason: 'Nessun segnale di reversal chiaro',
      entryPrice: currentPrice,
      stopLoss: 0,
      takeProfit: 0,
    };
  }
}
