import { RestClientV5, WebsocketClient } from 'bybit-api';
import { BotConfig } from '../config/config';
import { logger } from '../utils/logger';
import { Candle } from '../utils/indicators';

export interface Position {
  symbol: string;
  side: 'Buy' | 'Sell';
  size: number;
  entryPrice: number;
  leverage: number;
  unrealisedPnl: number;
  stopLoss?: number;
  takeProfit?: number;
}

export interface OrderResult {
  orderId: string;
  symbol: string;
  side: string;
  price: number;
  qty: number;
  status: string;
}

export class BybitService {
  private client: RestClientV5;
  private wsClient: WebsocketClient;
  private config: BotConfig;

  constructor(config: BotConfig) {
    this.config = config;

    // Inizializza il client REST API V5
    // testnet: true  -> https://api-testnet.bybit.com
    // testnet: false -> https://api.bybit.com
    // Nota: Demo environment (https://api-demo.bybit.com) non supportato dal SDK
    this.client = new RestClientV5({
      key: config.bybit.apiKey,
      secret: config.bybit.apiSecret,
      testnet: config.bybit.testnet,
    });

    // Inizializza il client WebSocket
    // Nota: Demo environment NON supporta WebSocket (limitazione 2025)
    this.wsClient = new WebsocketClient({
      key: config.bybit.apiKey,
      secret: config.bybit.apiSecret,
      market: 'v5',
      testnet: config.bybit.testnet,
    });

    const environment = config.bybit.testnet ? 'TESTNET' : 'PRODUCTION';
    const apiEndpoint = config.bybit.testnet
      ? 'https://api-testnet.bybit.com'
      : 'https://api.bybit.com';

    logger.info('Bybit Service inizializzato', {
      environment,
      apiEndpoint,
      symbol: config.trading.symbol,
    });
  }

  // Ottiene le candele storiche
  async getKlines(interval: string = '15', limit: number = 200): Promise<Candle[]> {
    try {
      const response = await this.client.getKline({
        category: 'linear',
        symbol: this.config.trading.symbol,
        interval: interval as any,
        limit: limit,
      });

      if (response.retCode !== 0) {
        throw new Error(`Errore API Bybit: ${response.retMsg}`);
      }

      const candles: Candle[] = response.result.list.map((kline: any) => ({
        timestamp: parseInt(kline[0]),
        open: parseFloat(kline[1]),
        high: parseFloat(kline[2]),
        low: parseFloat(kline[3]),
        close: parseFloat(kline[4]),
        volume: parseFloat(kline[5]),
      }));

      // Bybit restituisce le candele in ordine inverso (più recenti prima)
      return candles.reverse();
    } catch (error: any) {
      logger.error('Errore nel recupero delle candele:', error.message);
      throw error;
    }
  }

  // Imposta la leva
  async setLeverage(leverage: number): Promise<void> {
    try {
      const response = await this.client.setLeverage({
        category: 'linear',
        symbol: this.config.trading.symbol,
        buyLeverage: leverage.toString(),
        sellLeverage: leverage.toString(),
      });

      if (response.retCode !== 0) {
        throw new Error(`Errore impostazione leva: ${response.retMsg}`);
      }

      logger.info(`Leva impostata a ${leverage}x per ${this.config.trading.symbol}`);
    } catch (error: any) {
      logger.error('Errore nell\'impostazione della leva:', error.message);
      throw error;
    }
  }

  // Ottiene il saldo del wallet
  async getWalletBalance(): Promise<number> {
    try {
      const response = await this.client.getWalletBalance({
        accountType: 'CONTRACT',
      });

      if (response.retCode !== 0) {
        throw new Error(`Errore recupero saldo: ${response.retMsg}`);
      }

      const usdtBalance = response.result.list[0]?.coin?.find(
        (c: any) => c.coin === 'USDT'
      );

      return parseFloat(usdtBalance?.walletBalance || '0');
    } catch (error: any) {
      logger.error('Errore nel recupero del saldo:', error.message);
      throw error;
    }
  }

  // Ottiene la posizione corrente
  async getPosition(): Promise<Position | null> {
    try {
      const response = await this.client.getPositionInfo({
        category: 'linear',
        symbol: this.config.trading.symbol,
      });

      if (response.retCode !== 0) {
        throw new Error(`Errore recupero posizione: ${response.retMsg}`);
      }

      const positionData = response.result.list[0];

      if (!positionData || parseFloat(positionData.size) === 0) {
        return null;
      }

      return {
        symbol: positionData.symbol,
        side: positionData.side as 'Buy' | 'Sell',
        size: parseFloat(positionData.size),
        entryPrice: parseFloat(positionData.avgPrice),
        leverage: parseFloat(positionData.leverage || '1'),
        unrealisedPnl: parseFloat(positionData.unrealisedPnl || '0'),
        stopLoss: positionData.stopLoss ? parseFloat(positionData.stopLoss) : undefined,
        takeProfit: positionData.takeProfit ? parseFloat(positionData.takeProfit) : undefined,
      };
    } catch (error: any) {
      logger.error('Errore nel recupero della posizione:', error.message);
      throw error;
    }
  }

  // Calcola la quantità da ordinare in base al capitale e alla percentuale
  async calculateOrderQty(currentPrice: number): Promise<number> {
    const balance = await this.getWalletBalance();
    const leverage = this.config.trading.leverage;
    const positionSizePercent = this.config.trading.positionSizePercent;

    // Capitale da usare per questo trade
    const capitalForTrade = (balance * positionSizePercent) / 100;

    // Quantità con leva
    const qtyInUsdt = capitalForTrade * leverage;

    // Quantità in BTC
    const qty = qtyInUsdt / currentPrice;

    // Arrotonda a 3 decimali (Bybit richiede precisione specifica)
    return Math.floor(qty * 1000) / 1000;
  }

  // Apre un ordine LONG con TP e SL
  async openLongPosition(
    entryPrice: number,
    stopLoss: number,
    takeProfit: number
  ): Promise<OrderResult> {
    try {
      const qty = await this.calculateOrderQty(entryPrice);

      logger.info('Apertura posizione LONG:', {
        qty,
        entryPrice,
        stopLoss,
        takeProfit,
      });

      const response = await this.client.submitOrder({
        category: 'linear',
        symbol: this.config.trading.symbol,
        side: 'Buy',
        orderType: 'Market',
        qty: qty.toString(),
        stopLoss: stopLoss.toString(),
        takeProfit: takeProfit.toString(),
        positionIdx: 0, // One-way mode
      });

      if (response.retCode !== 0) {
        throw new Error(`Errore apertura LONG: ${response.retMsg}`);
      }

      logger.info('Posizione LONG aperta con successo:', response.result);

      return {
        orderId: response.result.orderId,
        symbol: this.config.trading.symbol,
        side: 'Buy',
        price: entryPrice,
        qty,
        status: 'Filled',
      };
    } catch (error: any) {
      logger.error('Errore nell\'apertura della posizione LONG:', error.message);
      throw error;
    }
  }

  // Apre un ordine SHORT con TP e SL
  async openShortPosition(
    entryPrice: number,
    stopLoss: number,
    takeProfit: number
  ): Promise<OrderResult> {
    try {
      const qty = await this.calculateOrderQty(entryPrice);

      logger.info('Apertura posizione SHORT:', {
        qty,
        entryPrice,
        stopLoss,
        takeProfit,
      });

      const response = await this.client.submitOrder({
        category: 'linear',
        symbol: this.config.trading.symbol,
        side: 'Sell',
        orderType: 'Market',
        qty: qty.toString(),
        stopLoss: stopLoss.toString(),
        takeProfit: takeProfit.toString(),
        positionIdx: 0, // One-way mode
      });

      if (response.retCode !== 0) {
        throw new Error(`Errore apertura SHORT: ${response.retMsg}`);
      }

      logger.info('Posizione SHORT aperta con successo:', response.result);

      return {
        orderId: response.result.orderId,
        symbol: this.config.trading.symbol,
        side: 'Sell',
        price: entryPrice,
        qty,
        status: 'Filled',
      };
    } catch (error: any) {
      logger.error('Errore nell\'apertura della posizione SHORT:', error.message);
      throw error;
    }
  }

  // Chiude la posizione corrente
  async closePosition(): Promise<void> {
    try {
      const position = await this.getPosition();

      if (!position) {
        logger.info('Nessuna posizione da chiudere');
        return;
      }

      const closeSide = position.side === 'Buy' ? 'Sell' : 'Buy';

      const response = await this.client.submitOrder({
        category: 'linear',
        symbol: this.config.trading.symbol,
        side: closeSide,
        orderType: 'Market',
        qty: position.size.toString(),
        reduceOnly: true,
        positionIdx: 0,
      });

      if (response.retCode !== 0) {
        throw new Error(`Errore chiusura posizione: ${response.retMsg}`);
      }

      logger.info('Posizione chiusa con successo', {
        pnl: position.unrealisedPnl,
      });
    } catch (error: any) {
      logger.error('Errore nella chiusura della posizione:', error.message);
      throw error;
    }
  }

  // Ottiene il prezzo corrente
  async getCurrentPrice(): Promise<number> {
    try {
      const response = await this.client.getTickers({
        category: 'linear',
        symbol: this.config.trading.symbol,
      });

      if (response.retCode !== 0) {
        throw new Error(`Errore recupero prezzo: ${response.retMsg}`);
      }

      return parseFloat(response.result.list[0].lastPrice);
    } catch (error: any) {
      logger.error('Errore nel recupero del prezzo:', error.message);
      throw error;
    }
  }
}
