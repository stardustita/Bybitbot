# Bybit Reversal Trading Bot

Bot di trading automatizzato per Bybit Futures che rileva reversal di mercato e opera su BTCUSDT con leva 50x.

## Caratteristiche

- **Rilevamento Reversal Avanzato**: Utilizza multipli indicatori tecnici (RSI, Bollinger Bands, MACD) per identificare reversal di tendenza
- **Trading Automatico**: Apre posizioni LONG quando rileva reversal rialzisti e SHORT quando rileva reversal ribassisti
- **TP/SL Dinamici**: Calcola automaticamente Take Profit e Stop Loss basati su ATR (Average True Range) e volatilità
- **Risk Management**: Gestione del rischio con limite di trade giornalieri e dimensioni di posizione controllate
- **Leva 50x**: Opera con leva massima per massimizzare i profitti (con rischio proporzionale)
- **Demo Account**: Configurato per operare in modalità testnet di Bybit

## Strategia di Trading

### Reversal Rialzista (LONG)
Il bot apre una posizione LONG quando rileva almeno 3 delle seguenti condizioni:
- Trend ribassista precedente (Lower Highs e Lower Lows)
- RSI < 30 (oversold)
- Prezzo che tocca o supera la Bollinger Band inferiore
- MACD histogram che diventa positivo
- Candela rialzista (close > open)
- Spike di volume (> 1.5x volume medio)

### Reversal Ribassista (SHORT)
Il bot apre una posizione SHORT quando rileva almeno 3 delle seguenti condizioni:
- Trend rialzista precedente (Higher Highs e Higher Lows)
- RSI > 70 (overbought)
- Prezzo che tocca o supera la Bollinger Band superiore
- MACD histogram che diventa negativo
- Candela ribassista (close < open)
- Spike di volume (> 1.5x volume medio)

### Take Profit e Stop Loss Dinamici
- **Stop Loss**: Calcolato come 1.5x ATR dal prezzo di entrata
- **Take Profit**: Rapporto risk/reward 2:1 (2x lo stop loss)

## Installazione

### Prerequisiti
- Node.js 18 o superiore
- Account Bybit (consigliato account demo/testnet)
- API Key e Secret di Bybit

### Setup

1. Clona il repository:
```bash
git clone <repository-url>
cd Bybitbot
```

2. Installa le dipendenze:
```bash
npm install
```

3. Crea il file `.env` dalla template:
```bash
cp .env.example .env
```

4. Configura le tue credenziali API in `.env`:
```env
BYBIT_API_KEY=your_api_key_here
BYBIT_API_SECRET=your_api_secret_here
BYBIT_TESTNET=true
```

### Come ottenere le API Key di Bybit

#### Per Testnet (Consigliato per iniziare)
1. Registrati su [Bybit Testnet](https://testnet.bybit.com/)
2. Vai su Account > API Management
3. Crea una nuova API Key
4. Assicurati di abilitare i permessi per:
   - Contract Trading
   - Position Reading
   - Wallet Reading
5. Copia API Key e Secret nel file `.env`
6. Imposta `BYBIT_TESTNET=true` nel file `.env`

#### Per Production (Solo dopo test su testnet!)
1. Registrati su [Bybit](https://www.bybit.com/)
2. Vai su Account > API Management
3. Crea una nuova API Key
4. Abilita SOLO i permessi necessari (NO Withdrawal)
5. Copia API Key e Secret nel file `.env`
6. Imposta `BYBIT_TESTNET=false` nel file `.env`

#### Ambienti Bybit Disponibili

| Ambiente | API Endpoint | WebSocket | Uso Consigliato |
|----------|-------------|-----------|------------------|
| **Testnet** | `api-testnet.bybit.com` | ✅ Supportato | Test e sviluppo |
| **Demo** | `api-demo.bybit.com` | ❌ Non supportato | Limitato (non usato dal bot) |
| **Production** | `api.bybit.com` | ✅ Supportato | Trading reale |

**Nota**: Il bot usa il testnet per default. L'ambiente Demo di Bybit non supporta WebSocket e non è compatibile con il SDK usato dal bot.

## Utilizzo

### Build del progetto
```bash
npm run build
```

### Avvia il bot in modalità sviluppo
```bash
npm run dev
```

### Avvia il bot in produzione
```bash
npm run build
npm start
```

### Fermare il bot
Premi `CTRL+C` per fermare il bot in modo sicuro.

## Configurazione

Tutti i parametri sono configurabili nel file `.env`:

### Trading
- `SYMBOL`: Coppia di trading (default: BTCUSDT)
- `LEVERAGE`: Leva finanziaria (default: 50)
- `INITIAL_CAPITAL`: Capitale iniziale in USDT (default: 1000)
- `POSITION_SIZE_PERCENT`: Percentuale del capitale per trade (default: 10%)

### Risk Management
- `STOP_LOSS_PERCENT`: Percentuale stop loss (default: 2%)
- `TAKE_PROFIT_PERCENT`: Percentuale take profit (default: 4%)
- `MAX_DAILY_TRADES`: Massimo numero di trade al giorno (default: 10)

### Indicatori Tecnici
- `RSI_PERIOD`: Periodo RSI (default: 14)
- `RSI_OVERSOLD`: Livello oversold RSI (default: 30)
- `RSI_OVERBOUGHT`: Livello overbought RSI (default: 70)
- `BB_PERIOD`: Periodo Bollinger Bands (default: 20)
- `BB_STDDEV`: Deviazione standard BB (default: 2)
- `MACD_FAST`: Periodo veloce MACD (default: 12)
- `MACD_SLOW`: Periodo lento MACD (default: 26)
- `MACD_SIGNAL`: Periodo signal MACD (default: 9)

### Reversal Detection
- `MIN_CANDLES_FOR_TREND`: Minimo candele per determinare trend (default: 5)
- `VOLUME_SPIKE_THRESHOLD`: Soglia per spike di volume (default: 1.5)

## Struttura del Progetto

```
Bybitbot/
├── src/
│   ├── config/
│   │   └── config.ts          # Configurazione bot
│   ├── services/
│   │   └── bybitService.ts    # Servizio API Bybit
│   ├── strategies/
│   │   └── reversalStrategy.ts # Strategia reversal
│   ├── utils/
│   │   ├── indicators.ts      # Indicatori tecnici
│   │   └── logger.ts          # Sistema di logging
│   └── index.ts               # Bot principale
├── .env.example               # Template configurazione
├── BYBIT_DEMO_API_GUIDE.md    # Guida completa API Bybit
├── package.json
├── tsconfig.json
└── README.md
```

## Documentazione API

Per informazioni dettagliate sulle API Bybit (v5), autenticazione, endpoints, rate limits e best practices, consulta la [Guida Bybit Demo API](./BYBIT_DEMO_API_GUIDE.md).

## Logging

Il bot genera due tipi di log:
- **Console**: Output in tempo reale con colori
- **trading.log**: Log completo di tutte le operazioni
- **error.log**: Solo errori

## Sicurezza

- **NON condividere mai** le tue API Key
- Usa sempre la modalità testnet per i test
- Il file `.env` è in `.gitignore` per evitare commit accidentali
- Inizia con capitale limitato anche in testnet
- Monitora sempre le operazioni del bot

## Avvertenze

- Il trading con leva è estremamente rischioso
- Questo bot è a scopo educativo/dimostrativo
- Testa sempre in ambiente testnet prima di usare fondi reali
- Non investire più di quanto puoi permetterti di perdere
- I risultati passati non garantiscono risultati futuri

## Risk Disclaimer

Questo software è fornito "così com'è" senza garanzie. L'utilizzo di questo bot comporta rischi finanziari significativi. L'autore non è responsabile per eventuali perdite finanziarie derivanti dall'uso di questo software.

## Licenza

MIT License - Vedi LICENSE file per dettagli

## Supporto

Per problemi o domande, apri un issue su GitHub.

## Roadmap

- [ ] Backtesting su dati storici
- [ ] Dashboard web per monitoraggio
- [ ] Notifiche Telegram
- [ ] Supporto per multiple coppie di trading
- [ ] Machine Learning per ottimizzazione parametri
- [ ] Trailing Stop Loss
