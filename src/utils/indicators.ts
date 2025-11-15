import { RSI, BollingerBands, MACD, EMA, SMA } from 'technicalindicators';

export interface Candle {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface IndicatorResults {
  rsi: number;
  bb: {
    upper: number;
    middle: number;
    lower: number;
  };
  macd: {
    macd: number;
    signal: number;
    histogram: number;
  };
  ema20: number;
  sma50: number;
}

export class TechnicalAnalysis {
  calculateRSI(closes: number[], period: number = 14): number {
    const rsiValues = RSI.calculate({ values: closes, period });
    return rsiValues[rsiValues.length - 1] || 50;
  }

  calculateBollingerBands(closes: number[], period: number = 20, stdDev: number = 2) {
    const bbValues = BollingerBands.calculate({
      values: closes,
      period,
      stdDev,
    });
    const latest = bbValues[bbValues.length - 1];
    return latest || { upper: 0, middle: 0, lower: 0 };
  }

  calculateMACD(closes: number[], fastPeriod: number = 12, slowPeriod: number = 26, signalPeriod: number = 9) {
    const macdValues = MACD.calculate({
      values: closes,
      fastPeriod,
      slowPeriod,
      signalPeriod,
      SimpleMAOscillator: false,
      SimpleMASignal: false,
    });
    const latest = macdValues[macdValues.length - 1];
    return latest || { MACD: 0, signal: 0, histogram: 0 };
  }

  calculateEMA(closes: number[], period: number = 20): number {
    const emaValues = EMA.calculate({ values: closes, period });
    return emaValues[emaValues.length - 1] || closes[closes.length - 1];
  }

  calculateSMA(closes: number[], period: number = 50): number {
    const smaValues = SMA.calculate({ values: closes, period });
    return smaValues[smaValues.length - 1] || closes[closes.length - 1];
  }

  getAllIndicators(candles: Candle[], config: any): IndicatorResults {
    const closes = candles.map(c => c.close);

    const rsi = this.calculateRSI(closes, config.indicators.rsi.period);
    const bb = this.calculateBollingerBands(closes, config.indicators.bb.period, config.indicators.bb.stdDev);
    const macdData = this.calculateMACD(
      closes,
      config.indicators.macd.fast,
      config.indicators.macd.slow,
      config.indicators.macd.signal
    );
    const ema20 = this.calculateEMA(closes, 20);
    const sma50 = this.calculateSMA(closes, 50);

    return {
      rsi,
      bb,
      macd: {
        macd: macdData.MACD || 0,
        signal: macdData.signal || 0,
        histogram: macdData.histogram || 0,
      },
      ema20,
      sma50,
    };
  }

  // Calcola la media del volume
  calculateAverageVolume(candles: Candle[], periods: number = 20): number {
    const volumes = candles.slice(-periods).map(c => c.volume);
    return volumes.reduce((a, b) => a + b, 0) / volumes.length;
  }

  // Rileva spike di volume
  detectVolumeSpike(candles: Candle[], threshold: number = 1.5): boolean {
    if (candles.length < 20) return false;
    const avgVolume = this.calculateAverageVolume(candles, 20);
    const currentVolume = candles[candles.length - 1].volume;
    return currentVolume > avgVolume * threshold;
  }
}
