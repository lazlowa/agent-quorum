import { Router } from 'express';
import { audit } from './audit.ts';
import { db } from './db.ts';

export const adminRouter = Router();

adminRouter.put('/products/:id/price', async (req, res) => {
  const id = Number(req.params.id);
  const priceCents = req.body?.priceCents;
  if (!Number.isInteger(id) || !Number.isInteger(priceCents) || priceCents < 0) {
    res.status(400).json({ error: 'priceCents must be a non-negative integer' });
    return;
  }

  const result = db.prepare('UPDATE products SET price_cents = ? WHERE id = ?').run(priceCents, id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'not found' });
    return;
  }
  await audit('product.price', { productId: id, priceCents, by: res.locals.user.id });
  res.json({ id, priceCents });
});

adminRouter.post('/products/deactivate', async (req, res) => {
  const ids = req.body?.ids;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 500 || !ids.every(Number.isInteger)) {
    res.status(400).json({ error: 'ids must be a non-empty array of at most 500 integers' });
    return;
  }

  const placeholders = ids.map(() => '?').join(', ');
  const result = db.prepare(`UPDATE products SET active = 0 WHERE id IN (${placeholders})`).run(...ids);
  await audit('product.deactivate', { ids, by: res.locals.user.id });
  res.json({ deactivated: result.changes });
});
