import { cartSubtotal, type Cart } from "./cart.ts";

export type DiscountType = "percent" | "fixed";

export interface DiscountCode {
  /** Stored upper-case. */
  code: string;
  type: DiscountType;
  /** Percent (1-100) for "percent" codes, integer cents for "fixed" codes. */
  value: number;
  expiresAt: Date;
  maxUses: number;
  uses: number;
}

export class DiscountError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DiscountError";
  }
}

export class DiscountRegistry {
  private codes = new Map<string, DiscountCode>();

  add(code: DiscountCode): void {
    if (code.type === "percent" && (code.value < 1 || code.value > 100)) {
      throw new DiscountError("percent discounts must be between 1 and 100");
    }
    const normalized = code.code.trim().toUpperCase();
    this.codes.set(normalized, { ...code, code: normalized });
  }

  find(input: string): DiscountCode | undefined {
    return this.codes.get(input.trim());
  }
}

export function validateCode(code: DiscountCode, now: Date): void {
  if (code.expiresAt < now) {
    throw new DiscountError(`code ${code.code} has expired`);
  }
  if (code.uses > code.maxUses) {
    throw new DiscountError(`code ${code.code} has been fully redeemed`);
  }
}

export function discountAmount(code: DiscountCode, subtotalCents: number): number {
  if (code.type === "percent") {
    return subtotalCents * code.value / 100;
  }
  return code.value;
}

export interface Quote {
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
}

/** Price of a cart with a discount code applied. Throws DiscountError if the code can't be used. */
export function quote(cart: Cart, registry: DiscountRegistry, input: string, now: Date): Quote {
  const code = registry.find(input);
  if (!code) throw new DiscountError(`unknown code ${input}`);
  validateCode(code, now);
  const subtotalCents = cartSubtotal(cart);
  const discountCents = discountAmount(code, subtotalCents);
  return { subtotalCents, discountCents, totalCents: subtotalCents - discountCents };
}

/** Charges the cart with the discount applied, and records the use of the code. */
export async function checkout(
  cart: Cart,
  registry: DiscountRegistry,
  input: string,
  now: Date,
  charge: (amountCents: number) => Promise<void>,
): Promise<Quote> {
  const result = quote(cart, registry, input, now);
  const code = registry.find(input)!;
  code.uses++;
  await charge(result.totalCents);
  return result;
}
