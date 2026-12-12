# stockroom

Order and inventory backend for a small online shop: catalog, orders with coupons, payment capture and refunds, and a daily sales report for the back office.

## Running

```
npm install
TOKEN_SECRET=... PAYMENT_URL=https://payments.example npm start
```

Requires Node 24 or later (TypeScript runs directly through Node's type stripping; `npm run typecheck` checks types).

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | HTTP port |
| `DB_PATH` | `stockroom.db` | SQLite database file |
| `TOKEN_SECRET` | (required) | HMAC key for access tokens |
| `PAYMENT_URL` | (required) | Base URL of the payment service |
| `STORE_TZ` | `Europe/Berlin` | Time zone of the store, used for business days |
| `AUDIT_LOG` | `audit.log` | Append-only audit log of stock movements |

## Deployment

The service runs as a single Node process behind nginx on one VM. The database is a local SQLite file in WAL mode. Next quarter we plan to run two instances on the same VM behind nginx to get zero-downtime deploys; both would share the database file.

Users are provisioned by the back office with a separate tool; this service only authenticates them.

## API

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/login` | none | exchange email and password for an access token |
| GET | `/products` | none | list active products; `q` searches name or SKU; `page`, `pageSize` |
| GET | `/products/:id` | none | one product |
| GET | `/orders` | customer | the caller's orders, newest first; `page`, `pageSize` |
| POST | `/orders` | customer | place an order: `{ lines: [{ productId, quantity }], couponCode? }`; optional `Idempotency-Key` header |
| GET | `/orders/:id` | customer | one order with its lines |
| POST | `/orders/:id/cancel` | customer | cancel a paid order and refund it |
| PUT | `/admin/products/:id/price` | admin | change a product's price |
| POST | `/admin/products/deactivate` | admin | deactivate products: `{ ids: [...] }` |
| GET | `/admin/reports/daily?date=YYYY-MM-DD` | admin | paid orders and revenue for one business day |

Pages are 1-based. Amounts are integer cents in EUR.
