import dotenv from 'dotenv';

dotenv.config();

export interface BotConfig {
  bybit: {
    apiKey: string;
    apiSecret: string;
    testnet: boolean;
  };
  trading: {
    symbol: string;
    leverage: number;
    initialCapital: number;
    positionSizePercent: number;
  };
  risk: {
    stopLossPercent: number;
    takeProfitPercent: number;
    maxDailyTrades: number;
  };
  indicators: {
    rsi: {
      period: number;
      oversold: number;
      overbought: number;
    };
    bb: {
      period: number;
      stdDev: number;
    };
    macd: {
      fast: number;
      slow: number;
      signal: number;
    };
  };
  reversal: {
    minCandlesForTrend: number;
    volumeSpikeThreshold: number;
  };
}

export const config: BotConfig = {
  bybit: {
    apiKey: process.env.BYBIT_API_KEY || '',
    apiSecret: process.env.BYBIT_API_SECRET || '',
    testnet: process.env.BYBIT_TESTNET === 'true',
  },
  trading: {
    symbol: process.env.SYMBOL || 'BTCUSDT',
    leverage: parseInt(process.env.LEVERAGE || '50'),
    initialCapital: parseFloat(process.env.INITIAL_CAPITAL || '1000'),
    positionSizePercent: parseFloat(process.env.POSITION_SIZE_PERCENT || '10'),
  },
  risk: {
    stopLossPercent: parseFloat(process.env.STOP_LOSS_PERCENT || '2.0'),
    takeProfitPercent: parseFloat(process.env.TAKE_PROFIT_PERCENT || '4.0'),
    maxDailyTrades: parseInt(process.env.MAX_DAILY_TRADES || '10'),
  },
  indicators: {
    rsi: {
      period: parseInt(process.env.RSI_PERIOD || '14'),
      oversold: parseFloat(process.env.RSI_OVERSOLD || '30'),
      overbought: parseFloat(process.env.RSI_OVERBOUGHT || '70'),
    },
    bb: {
      period: parseInt(process.env.BB_PERIOD || '20'),
      stdDev: parseFloat(process.env.BB_STDDEV || '2'),
    },
    macd: {
      fast: parseInt(process.env.MACD_FAST || '12'),
      slow: parseInt(process.env.MACD_SLOW || '26'),
      signal: parseInt(process.env.MACD_SIGNAL || '9'),
    },
  },
  reversal: {
    minCandlesForTrend: parseInt(process.env.MIN_CANDLES_FOR_TREND || '5'),
    volumeSpikeThreshold: parseFloat(process.env.VOLUME_SPIKE_THRESHOLD || '1.5'),
  },
};
