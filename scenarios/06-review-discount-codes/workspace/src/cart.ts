export interface CartLine {
  sku: string;
  qty: number;
  /** Unit price in integer cents. */
  priceCents: number;
}

export interface Cart {
  lines: CartLine[];
}

/** Sum of all lines, in integer cents. */
export function cartSubtotal(cart: Cart): number {
  return cart.lines.reduce((sum, line) => sum + line.qty * line.priceCents, 0);
}
