# Guida alle Bybit Demo API (v5)

## Panoramica

Questa guida fornisce informazioni complete sull'utilizzo delle API Demo di Bybit per il trading bot.

## Ambienti Disponibili

### 1. Demo Trading Environment
- **REST API**: `https://api-demo.bybit.com`
- **WebSocket**: `wss://stream-demo.bybit.com`
- **Caratteristiche**:
  - Ambiente isolato separato dal testnet
  - Non supporta WebSocket API (limitazione 2025)
  - Utilizzare per testare strategie senza rischi
  - NON creare API keys dall'interfaccia testnet demo trading

### 2. Testnet Environment (Attualmente in uso)
- **REST API**: `https://api-testnet.bybit.com`
- **WebSocket**: `wss://stream-testnet.bybit.com`
- **Creazione API Keys**: https://testnet.bybit.com/
- **Caratteristiche**:
  - Supporta sia REST che WebSocket API
  - Ambiente di test completo
  - Denaro virtuale per testing

### 3. Production Environment
- **REST API**: `https://api.bybit.com`
- **WebSocket**: `wss://stream.bybit.com`
- **Caratteristiche**:
  - Ambiente live con denaro reale
  - Tutte le funzionalità disponibili

## Autenticazione

### Requisiti Headers HTTP

Tutte le richieste autenticate richiedono i seguenti headers:

```
X-BAPI-API-KEY: <your_api_key>
X-BAPI-SIGN: <signature>
X-BAPI-TIMESTAMP: <request_timestamp>
X-BAPI-RECV-WINDOW: <validity_window> (default: 5000ms)
```

### Tipi di API Keys

1. **System-generated keys (HMAC)**:
   - Bybit genera coppia di chiavi pubblica/privata
   - Utilizza crittografia HMAC

2. **Self-generated keys (RSA)**:
   - L'utente crea le proprie chiavi RSA
   - Fornisce solo la chiave pubblica a Bybit

### Generazione Signature

#### Per richieste GET:
```
signature_string = timestamp + api_key + recv_window + query_string
```

#### Per richieste POST:
```
signature_string = timestamp + api_key + recv_window + json_body_string
```

La signature viene generata usando HMAC-SHA256 per system-generated keys o RSA per self-generated keys.

## Configurazione nel Bot

### Variabili d'Ambiente

```bash
# API Configuration
BYBIT_API_KEY=your_api_key_here
BYBIT_API_SECRET=your_api_secret_here

# Environment Selection
BYBIT_TESTNET=true          # true per testnet, false per production
BYBIT_USE_DEMO=false        # true per demo environment (non ancora implementato)
```

### Configurazione bybit-api SDK

Il bot utilizza il package `bybit-api` (v3.10.23) che gestisce automaticamente:
- Autenticazione HMAC
- Generazione signatures
- Rate limiting
- Gestione errori

```typescript
// Esempio configurazione
const client = new RestClientV5({
  key: 'your_api_key',
  secret: 'your_api_secret',
  testnet: true,  // true = testnet, false = production
});
```

## API Endpoints Principali

### Market Data (Pubblici)

```typescript
// Ottieni candele storiche
client.getKline({
  category: 'linear',
  symbol: 'BTCUSDT',
  interval: '15',  // 1, 3, 5, 15, 30, 60, 120, 240, 360, 720, D, W, M
  limit: 200
});

// Ottieni ticker corrente
client.getTickers({
  category: 'linear',
  symbol: 'BTCUSDT'
});
```

### Account & Wallet (Autenticati)

```typescript
// Ottieni saldo wallet
client.getWalletBalance({
  accountType: 'CONTRACT'  // Per futures trading
});

// Ottieni informazioni posizione
client.getPositionInfo({
  category: 'linear',
  symbol: 'BTCUSDT'
});
```

### Trading (Autenticati)

```typescript
// Imposta leva
client.setLeverage({
  category: 'linear',
  symbol: 'BTCUSDT',
  buyLeverage: '50',
  sellLeverage: '50'
});

// Apri ordine Market con TP/SL
client.submitOrder({
  category: 'linear',
  symbol: 'BTCUSDT',
  side: 'Buy',  // 'Buy' o 'Sell'
  orderType: 'Market',
  qty: '0.001',
  stopLoss: '40000',
  takeProfit: '50000',
  positionIdx: 0  // 0 = One-way mode
});

// Chiudi posizione
client.submitOrder({
  category: 'linear',
  symbol: 'BTCUSDT',
  side: 'Sell',  // Opposto alla posizione aperta
  orderType: 'Market',
  qty: '0.001',
  reduceOnly: true,
  positionIdx: 0
});
```

## Rate Limits

I rate limits variano per endpoint:
- Market data: ~120 richieste/minuto
- Trading: ~50 richieste/minuto
- Account: ~120 richieste/minuto

Il SDK `bybit-api` gestisce automaticamente i rate limits.

## Gestione Errori

### Codici di Risposta Comuni

```typescript
{
  retCode: 0,        // 0 = successo, altri = errore
  retMsg: "OK",      // Messaggio descrittivo
  result: { ... }    // Dati della risposta
}
```

### Errori Comuni

- `10001`: Parametro richiesto mancante
- `10002`: Parametro invalido
- `10003`: API key non valida
- `10004`: Signature non valida
- `10005`: Permessi insufficienti
- `10006`: Troppo frequente (rate limit)

## WebSocket API

**IMPORTANTE**: Demo environment NON supporta WebSocket (2025).

Per testnet e production:

```typescript
const wsClient = new WebsocketClient({
  key: 'your_api_key',
  secret: 'your_api_secret',
  market: 'v5',
  testnet: true
});

// Sottoscrivi a ticker in tempo reale
wsClient.subscribe('tickers.BTCUSDT');

// Sottoscrivi a posizioni
wsClient.subscribe('position');
```

## Best Practices

### Sicurezza
- Non committare mai API keys nel repository
- Usa file `.env` per credenziali (già in `.gitignore`)
- Limita permessi API keys solo a necessari:
  - Contract Trading
  - Position Reading
  - Wallet Reading
- Non abilitare Withdrawal permission per bot automatici

### Testing
1. **Prima fase**: Testa su testnet
2. **Seconda fase**: Verifica con capitale limitato in production
3. **Terza fase**: Scala gradualmente il capitale

### Monitoring
- Monitora sempre i log del bot
- Imposta alert per errori critici
- Controlla regolarmente le posizioni aperte
- Verifica il saldo wallet periodicamente

## Differenze Demo vs Testnet vs Production

| Caratteristica | Demo | Testnet | Production |
|----------------|------|---------|------------|
| REST API | ✅ | ✅ | ✅ |
| WebSocket API | ❌ | ✅ | ✅ |
| Denaro Reale | ❌ | ❌ | ✅ |
| Liquidità | Simulata | Simulata | Reale |
| Slippage | Minimo | Minimo | Variabile |
| API Keys | Demo | Testnet | Production |
| Rate Limits | Standard | Standard | Standard |

## Migrazione tra Ambienti

### Da Testnet a Production

1. Crea API keys su https://www.bybit.com
2. Aggiorna `.env`:
   ```bash
   BYBIT_API_KEY=<new_production_key>
   BYBIT_API_SECRET=<new_production_secret>
   BYBIT_TESTNET=false
   ```
3. Riduci inizialmente:
   - LEVERAGE (es: da 50x a 10x)
   - POSITION_SIZE_PERCENT (es: da 10% a 2%)
   - INITIAL_CAPITAL
4. Monitora attentamente i primi trade
5. Scala gradualmente i parametri

### Da Demo a Testnet

1. Crea API keys su https://testnet.bybit.com
2. Aggiorna `.env`:
   ```bash
   BYBIT_TESTNET=true
   BYBIT_USE_DEMO=false
   ```
3. Il bot userà automaticamente testnet endpoints

## Risorse Aggiuntive

- **Documentazione Ufficiale**: https://bybit-exchange.github.io/docs/v5/intro
- **API Explorer**: https://bybit-exchange.github.io/docs/api-explorer/v5/trade/order
- **SDK Github**: https://github.com/tiagosiebler/bybit-api
- **Status Page**: https://bybit-status.com
- **Rate Limits**: https://bybit-exchange.github.io/docs/v5/rate-limit

## Supporto

Per problemi con le API Bybit:
- Telegram: https://t.me/BybitAPI
- Email: api@bybit.com

## Note Importanti per Futures Trading

### Margin Mode
- **Cross Margin**: Tutto il saldo viene usato come margine
- **Isolated Margin**: Solo il margine allocato per la posizione

Il bot usa Cross Margin per default.

### Position Mode
- **One-Way Mode**: Una posizione per symbol (positionIdx: 0)
- **Hedge Mode**: Long e Short simultanei (positionIdx: 1/2)

Il bot usa One-Way Mode (`positionIdx: 0`).

### Order Types
- **Market**: Eseguito immediatamente al prezzo corrente
- **Limit**: Eseguito al prezzo specificato o migliore
- **Conditional**: Attivato quando il prezzo raggiunge trigger

Il bot usa principalmente Market orders.

## Changelog delle API

### 2025
- Demo environment non supporta WebSocket API
- Supporto completo per V5 API
- Miglioramenti rate limiting

### 2024
- Introduzione V5 API
- Unificazione endpoints
- Nuova struttura autenticazione
