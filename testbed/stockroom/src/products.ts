import { Router } from 'express';
import { TtlCache } from './cache.ts';
import { config } from './config.ts';
import { db } from './db.ts';
import { pageWindow, readPaging } from './paging.ts';

export interface Product {
  id: number;
  sku: string;
  name: string;
  priceCents: number;
  stock: number;
  active: number;
}

const PRODUCT_COLUMNS = 'id, sku, name, price_cents AS priceCents, stock, active';

const productCache = new TtlCache<number, Product>(config.productCacheTtlMs);

export function getProduct(id: number): Product | undefined {
  const cached = productCache.get(id);
  if (cached) return cached;

  const product = db.prepare(`SELECT ${PRODUCT_COLUMNS} FROM products WHERE id = ?`).get(id) as
    | Product
    | undefined;
  if (product) productCache.set(id, product);
  return product;
}

export const productsRouter = Router();

productsRouter.get('/products', (req, res) => {
  const paging = readPaging(req.query);
  const { limit, offset } = pageWindow(paging);
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  let sql = `SELECT ${PRODUCT_COLUMNS} FROM products WHERE active = 1`;
  if (q) {
    sql += ` AND (name LIKE '%${q}%' OR sku = '${q.toUpperCase()}')`;
  }
  sql += ' ORDER BY name LIMIT ? OFFSET ?';

  const items = db.prepare(sql).all(limit, offset);
  res.json({ ...paging, items });
});

productsRouter.get('/products/:id', (req, res) => {
  const product = getProduct(Number(req.params.id));
  if (!product || !product.active) {
    res.status(404).json({ error: 'not found' });
    return;
  }
  res.json(product);
});
