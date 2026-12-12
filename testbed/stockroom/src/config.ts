function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value;
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  dbPath: process.env.DB_PATH ?? 'stockroom.db',
  auditLogPath: process.env.AUDIT_LOG ?? 'audit.log',
  tokenSecret: required('TOKEN_SECRET'),
  tokenTtlSeconds: 60 * 60,
  clockSkewSeconds: 5 * 60,
  defaultPageSize: 20,
  maxPageSize: 100,
  productCacheTtlMs: 5 * 60 * 1000,
  storeTimeZone: process.env.STORE_TZ ?? 'Europe/Berlin',
  paymentBaseUrl: required('PAYMENT_URL'),
  paymentTimeoutMs: 5000,
};
