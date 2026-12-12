import { db } from './db.ts';
import { percentOf } from './money.ts';

export interface Coupon {
  code: string;
  percentOff: number;
  expiresAt: string | null;
  maxUses: number | null;
  uses: number;
}

export function findCoupon(code: string): Coupon | undefined {
  return db
    .prepare(
      'SELECT code, percent_off AS percentOff, expires_at AS expiresAt, max_uses AS maxUses, uses FROM coupons WHERE code = ?',
    )
    .get(code.trim().toUpperCase()) as Coupon | undefined;
}

export function couponIsUsable(coupon: Coupon, now = new Date()): boolean {
  if (coupon.maxUses != null && coupon.uses >= coupon.maxUses) return false;
  if (coupon.expiresAt == null) return true;
  return new Date(coupon.expiresAt).getTime() > now.getTime();
}

export function applyCoupon(amountCents: number, coupon: Coupon): { discountCents: number; totalCents: number } {
  const discountCents = percentOf(amountCents, coupon.percentOff);
  return { discountCents, totalCents: amountCents - discountCents };
}

export function redeemCoupon(code: string): boolean {
  const result = db
    .prepare('UPDATE coupons SET uses = uses + 1 WHERE code = ? AND (max_uses IS NULL OR uses < max_uses)')
    .run(code);
  return result.changes === 1;
}

export function unredeemCoupon(code: string): void {
  db.prepare('UPDATE coupons SET uses = uses - 1 WHERE code = ? AND uses > 0').run(code);
}
