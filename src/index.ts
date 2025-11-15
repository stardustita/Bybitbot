import { config } from './config/config';
import { logger } from './utils/logger';
import { BybitService } from './services/bybitService';
import { ReversalStrategy, SignalType } from './strategies/reversalStrategy';

class TradingBot {
  private bybitService: BybitService;
  private strategy: ReversalStrategy;
  private isRunning: boolean = false;
  private dailyTradeCount: number = 0;
  private lastTradeDate: string = '';

  constructor() {
    this.bybitService = new BybitService(config);
    this.strategy = new ReversalStrategy(config);
  }

  // Inizializza il bot
  async initialize(): Promise<void> {
    try {
      logger.info('=== Inizializzazione Trading Bot ===');

      // Verifica connessione e saldo
      const balance = await this.bybitService.getWalletBalance();
      logger.info(`Saldo wallet: ${balance.toFixed(2)} USDT`);

      if (balance < 100) {
        throw new Error('Saldo insufficiente per il trading (minimo 100 USDT)');
      }

      // Imposta la leva
      await this.bybitService.setLeverage(config.trading.leverage);

      // Verifica posizioni esistenti
      const position = await this.bybitService.getPosition();
      if (position) {
        logger.info('Posizione esistente rilevata:', {
          side: position.side,
          size: position.size,
          entryPrice: position.entryPrice,
          unrealisedPnl: position.unrealisedPnl,
        });
      }

      logger.info('=== Bot inizializzato con successo ===');
      logger.info(`Simbolo: ${config.trading.symbol}`);
      logger.info(`Leva: ${config.trading.leverage}x`);
      logger.info(`Capitale per trade: ${config.trading.positionSizePercent}% del saldo`);
      logger.info(`Max trade giornalieri: ${config.risk.maxDailyTrades}`);
    } catch (error: any) {
      logger.error('Errore durante l\'inizializzazione:', error.message);
      throw error;
    }
  }

  // Verifica se possiamo aprire un nuovo trade oggi
  private canTradeToday(): boolean {
    const today = new Date().toISOString().split('T')[0];

    if (this.lastTradeDate !== today) {
      this.dailyTradeCount = 0;
      this.lastTradeDate = today;
    }

    if (this.dailyTradeCount >= config.risk.maxDailyTrades) {
      logger.warn(`Limite giornaliero di ${config.risk.maxDailyTrades} trade raggiunto`);
      return false;
    }

    return true;
  }

  // Esegue l'analisi e apre posizioni se necessario
  private async executeTradingCycle(): Promise<void> {
    try {
      // Verifica se abbiamo già una posizione aperta
      const existingPosition = await this.bybitService.getPosition();

      if (existingPosition) {
        logger.info('Posizione già aperta, monitoraggio in corso...', {
          side: existingPosition.side,
          pnl: existingPosition.unrealisedPnl.toFixed(2),
        });
        return;
      }

      // Verifica limite trade giornalieri
      if (!this.canTradeToday()) {
        return;
      }

      // Ottiene i dati di mercato
      logger.info('Recupero dati di mercato...');
      const candles = await this.bybitService.getKlines('15', 200);

      if (!candles || candles.length < 50) {
        logger.warn('Dati insufficienti per l\'analisi');
        return;
      }

      const currentPrice = candles[candles.length - 1].close;
      logger.info(`Prezzo corrente ${config.trading.symbol}: ${currentPrice.toFixed(2)} USDT`);

      // Analizza il mercato
      logger.info('Analisi del mercato in corso...');
      const signal = this.strategy.analyzeMarket(candles);

      logger.info('Risultato analisi:', {
        segnale: signal.type,
        confidenza: (signal.confidence * 100).toFixed(0) + '%',
        motivo: signal.reason,
      });

      // Esegue il trade se c'è un segnale
      if (signal.type === SignalType.LONG) {
        logger.info('🟢 SEGNALE LONG RILEVATO!');
        await this.bybitService.openLongPosition(
          signal.entryPrice,
          signal.stopLoss,
          signal.takeProfit
        );
        this.dailyTradeCount++;
        logger.info(`Trade aperto (${this.dailyTradeCount}/${config.risk.maxDailyTrades} oggi)`);
      } else if (signal.type === SignalType.SHORT) {
        logger.info('🔴 SEGNALE SHORT RILEVATO!');
        await this.bybitService.openShortPosition(
          signal.entryPrice,
          signal.stopLoss,
          signal.takeProfit
        );
        this.dailyTradeCount++;
        logger.info(`Trade aperto (${this.dailyTradeCount}/${config.risk.maxDailyTrades} oggi)`);
      }
    } catch (error: any) {
      logger.error('Errore durante il ciclo di trading:', error.message);
    }
  }

  // Avvia il bot
  async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn('Il bot è già in esecuzione');
      return;
    }

    try {
      await this.initialize();
      this.isRunning = true;

      logger.info('=== Bot avviato ===');
      logger.info('Il bot analizza il mercato ogni 60 secondi...');
      logger.info('Premi CTRL+C per fermare il bot');

      // Loop principale - analizza ogni 60 secondi
      while (this.isRunning) {
        await this.executeTradingCycle();

        // Aspetta 60 secondi prima del prossimo ciclo
        await this.sleep(60000);
      }
    } catch (error: any) {
      logger.error('Errore critico:', error.message);
      this.isRunning = false;
    }
  }

  // Ferma il bot
  async stop(): Promise<void> {
    logger.info('Arresto del bot...');
    this.isRunning = false;

    // Mostra statistiche finali
    const balance = await this.bybitService.getWalletBalance();
    logger.info('=== Statistiche finali ===');
    logger.info(`Saldo finale: ${balance.toFixed(2)} USDT`);
    logger.info(`Trade eseguiti oggi: ${this.dailyTradeCount}`);
  }

  // Utility per aspettare
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Avvia il bot
const bot = new TradingBot();

// Gestione dei segnali di terminazione
process.on('SIGINT', async () => {
  logger.info('\nRicevuto segnale di interruzione (CTRL+C)');
  await bot.stop();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  logger.info('\nRicevuto segnale di terminazione');
  await bot.stop();
  process.exit(0);
});

// Gestione errori non catturati
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  process.exit(1);
});

// Avvia il bot
bot.start().catch((error) => {
  logger.error('Errore fatale durante l\'avvio del bot:', error);
  process.exit(1);
});
