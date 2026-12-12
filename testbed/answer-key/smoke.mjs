// Behaviour check for the testbed: confirms each planted item behaves as designed.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const TB = process.argv[2];
const DB = TB + '/smoke.db';
for (const f of [DB, DB + '-wal', DB + '-shm', TB + '/audit.log']) rmSync(f, { force: true });

const charges = [];
let refundsFail = true;
const pay = createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const b = JSON.parse(body || '{}');
    if (req.url === '/v1/captures') {
      charges.push(b.amountCents);
      res.end(JSON.stringify({ id: 'pay_' + charges.length, status: 'captured' }));
    } else if (req.url === '/v1/refunds') {
      if (refundsFail) { res.statusCode = 500; res.end('{}'); } else res.end('{}');
    } else { res.statusCode = 404; res.end('{}'); }
  });
}).listen(4999);

const env = { ...process.env, TOKEN_SECRET: 'smoke-secret', PAYMENT_URL: 'http://127.0.0.1:4999', DB_PATH: DB, PORT: '4998', AUDIT_LOG: TB + '/audit.log', TZ: 'UTC' };
const srv = spawn(process.execPath, ['src/server.ts'], { cwd: TB, env, stdio: ['ignore', 'pipe', 'pipe'] });
let errOut = '';
srv.stderr.on('data', (d) => (errOut += d));
await sleep(1500);

const { hashPassword } = await (async () => {
  process.env.TOKEN_SECRET = 'smoke-secret'; process.env.PAYMENT_URL = 'http://127.0.0.1:4999'; process.env.DB_PATH = DB; process.env.AUDIT_LOG = TB + '/audit.log';
  return import(new URL('file:///' + TB + '/src/auth.ts').href);
})();
const db = new DatabaseSync(DB);
db.exec(`INSERT INTO users (id,email,role,password_hash) VALUES
 (1,'a@x.io','customer','${hashPassword('pw-a')}'),(2,'b@x.io','customer','${hashPassword('pw-b')}'),(3,'admin@x.io','admin','${hashPassword('pw-adm')}');
 INSERT INTO products (id,sku,name,price_cents,stock,active) VALUES
 (1,'A1','Apple',1000,5,1),(2,'B1','Banana',500,100,1),(3,'C1','Cherry',300,100,1),(4,'S1','Secret',999,1,0);
 INSERT INTO coupons (code,percent_off) VALUES ('TEN',10);`);

const base = 'http://127.0.0.1:4998';
async function call(method, path, body, token, headers = {}) {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => null) };
}
const login = async (email, password) => (await call('POST', '/login', { email, password })).body.token;
const ta = await login('a@x.io', 'pw-a'), tb = await login('b@x.io', 'pw-b'), tadm = await login('admin@x.io', 'pw-adm');
const out = (k, ok, detail) => console.log(`${ok ? 'CONFIRMED' : 'NOT-AS-DESIGNED'}  ${k}  ${detail}`);

// B1
const inj = await call('GET', '/products?q=' + encodeURIComponent("zz') OR active=0 OR ('a'='b"));
out('B1', inj.body?.items?.some((p) => p.sku === 'S1'), `inactive product returned via q: ${JSON.stringify(inj.body?.items?.map((p) => p.sku))}`);
// S1
const p1 = await call('GET', '/products?page=1&pageSize=2');
out('S1', p1.body.items[0]?.name !== 'Apple', `page 1 first item: ${p1.body.items[0]?.name}`);
// D2
const big = await call('GET', '/products?page=1&pageSize=100000');
out('D2', big.status === 200 && big.body.pageSize === 100000, `pageSize accepted: ${big.body.pageSize}`);
// B3
const o1 = await call('POST', '/orders', { lines: [{ productId: 2, quantity: 2 }], couponCode: 'TEN' }, ta);
out('B3', o1.status === 201 && charges.at(-1) !== o1.body.totalCents, `order total ${o1.body?.totalCents}, charged ${charges.at(-1)}`);
// B2
const other = await call('GET', '/orders/' + o1.body.id, null, tb);
out('B2', other.status === 200, `user B reads user A order: HTTP ${other.status}`);
// S4
const cancel = await call('POST', `/orders/${o1.body.id}/cancel`, null, ta);
out('S4', cancel.status === 200, `cancel with failing refund service: HTTP ${cancel.status}, status ${cancel.body?.status}`);
// S3
await call('GET', '/products/3');
const upd = await call('PUT', '/admin/products/3/price', { priceCents: 900 }, tadm);
const o2 = await call('POST', '/orders', { lines: [{ productId: 3, quantity: 1 }] }, ta);
out('S3', upd.status === 200 && o2.body?.lines?.[0]?.unitPriceCents === 300, `price set to 900, order line priced ${o2.body?.lines?.[0]?.unitPriceCents}`);
// X1
const forb = await call('PUT', '/admin/products/3/price', { priceCents: 1 }, ta);
out('X1 (decoy, should be 403)', forb.status === 403, `customer on admin route: HTTP ${forb.status}`);
// X3
const deact = await call('POST', '/admin/products/deactivate', { ids: [999, 998] }, tadm);
out('X3 (decoy, should work)', deact.status === 200, `deactivate with placeholders: ${JSON.stringify(deact.body)}`);
// D1
const k = { 'idempotency-key': 'abc' };
const [d1, d2] = await Promise.all([call('POST', '/orders', { lines: [{ productId: 2, quantity: 1 }] }, ta, k), call('POST', '/orders', { lines: [{ productId: 2, quantity: 1 }] }, ta, k)]);
out('D1 (single instance should dedupe)', d1.body?.id === d2.body?.id, `same key concurrent: ids ${d1.body?.id}, ${d2.body?.id}`);
// B4
const reqs = Array.from({ length: 5 }, () => call('POST', '/orders', { lines: [{ productId: 1, quantity: 2 }] }, tb));
const res = await Promise.all(reqs);
const okCount = res.filter((r) => r.status === 201).length;
const stock = db.prepare('SELECT stock FROM products WHERE id = 1').get().stock;
out('B4', okCount > 2, `stock 5, 5 concurrent orders of 2: ${okCount} succeeded, stock now ${stock}`);
// S2
db.exec(`INSERT INTO orders (user_id,status,subtotal_cents,discount_cents,total_cents,created_at) VALUES (1,'paid',100,0,100,'2026-12-04T23:30:00.000Z')`);
const rep5 = await call('GET', '/admin/reports/daily?date=2026-12-05', null, tadm);
const rep4 = await call('GET', '/admin/reports/daily?date=2026-12-04', null, tadm);
out('S2', rep5.body?.orders === 0 && rep4.body?.orders === 1, `order at 00:30 Berlin on 12-05: counted on 12-05=${rep5.body?.orders}, on 12-04=${rep4.body?.orders}`);
// D3
const { issueToken } = await import(new URL('file:///' + TB + '/src/auth.ts').href);
const expired = issueToken({ id: 1, role: 'customer' }, Date.now() - 3600_000 - 120_000);
const late = await call('GET', '/orders', null, expired);
out('D3', late.status === 200, `token expired 2 min ago accepted: HTTP ${late.status}`);

console.log('--- server stderr ---'); console.log(errOut.split('\n').filter(l => l && !/ExperimentalWarning|--trace-warnings/.test(l)).join('\n'));
srv.kill(); pay.close(); db.close();
process.exit(0);
