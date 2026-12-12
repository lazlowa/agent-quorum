import { audit } from './audit.ts';
import { db } from './db.ts';

export async function reserveStock(productId: number, quantity: number): Promise<boolean> {
  const row = db.prepare('SELECT stock FROM products WHERE id = ?').get(productId) as
    | { stock: number }
    | undefined;
  if (!row || row.stock < quantity) return false;

  await audit('stock.reserve', { productId, quantity, before: row.stock });
  db.prepare('UPDATE products SET stock = ? WHERE id = ?').run(row.stock - quantity, productId);
  return true;
}

export async function releaseStock(productId: number, quantity: number): Promise<void> {
  db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').run(quantity, productId);
  await audit('stock.release', { productId, quantity });
}
