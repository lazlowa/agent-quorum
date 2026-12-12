import { Router } from 'express';
import { db } from './db.ts';
import { formatCents } from './money.ts';

export const reportsRouter = Router();

reportsRouter.get('/reports/daily', (req, res) => {
  const date = typeof req.query.date === 'string' ? req.query.date : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    res.status(400).json({ error: 'date must be YYYY-MM-DD' });
    return;
  }

  const start = new Date(date);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);

  const summary = db
    .prepare(
      `SELECT COUNT(*) AS orders, COALESCE(SUM(total_cents), 0) AS revenueCents,
              COALESCE(SUM(discount_cents), 0) AS discountCents
         FROM orders
        WHERE status = 'paid' AND created_at >= ? AND created_at < ?`,
    )
    .get(start.toISOString(), end.toISOString()) as { orders: number; revenueCents: number; discountCents: number };

  res.json({
    date,
    orders: summary.orders,
    revenueCents: summary.revenueCents,
    revenue: formatCents(summary.revenueCents),
    discounts: formatCents(summary.discountCents),
  });
});
