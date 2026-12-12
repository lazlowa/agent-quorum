import { config } from './config.ts';
import { db } from './db.ts';
import { applyCoupon, findCoupon } from './discounts.ts';
import { withRetry } from './retry.ts';

export interface Capture {
  id: string;
  status: 'captured' | 'declined';
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(new URL(path, config.paymentBaseUrl), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(config.paymentTimeoutMs),
  });
  if (!response.ok) {
    throw new Error(`payment service answered ${response.status} for ${path}`);
  }
  return (await response.json()) as T;
}

export async function chargeOrder(orderId: number): Promise<Capture | undefined> {
  const order = db
    .prepare('SELECT total_cents AS totalCents, coupon_code AS couponCode FROM orders WHERE id = ?')
    .get(orderId) as { totalCents: number; couponCode: string | null } | undefined;
  if (!order) throw new Error(`order ${orderId} not found`);

  let amountCents = order.totalCents;
  if (order.couponCode) {
    const coupon = findCoupon(order.couponCode);
    if (coupon) amountCents = applyCoupon(amountCents, coupon).totalCents;
  }

  return withRetry(() =>
    post<Capture>('/v1/captures', {
      reference: `order-${orderId}`,
      idempotencyKey: `capture-order-${orderId}`,
      amountCents,
      currency: 'EUR',
    }),
  );
}

export async function refund(paymentId: string, amountCents: number): Promise<void> {
  await withRetry(() =>
    post('/v1/refunds', {
      paymentId,
      idempotencyKey: `refund-${paymentId}`,
      amountCents,
      currency: 'EUR',
    }),
  );
}
