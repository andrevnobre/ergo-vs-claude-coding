# PR #412: Discount codes at checkout

Adds discount codes to checkout (`src/discounts.ts`), as specified in the product spec:

- A code is either a **percentage** (1–100) of the cart subtotal, or a **fixed amount** in cents.
- Codes are **case-insensitive**: customers type `summer10`, `Summer10` or `SUMMER10`.
- A code is valid **until** its `expiresAt` instant: from `expiresAt` onwards it is expired.
- A code can be redeemed at most `maxUses` times.
- All amounts are **integer cents**. Percentage discounts are rounded to the nearest cent.
- A discount can never make the total negative: at most, the order becomes free.
- A use is only counted when the customer is actually **charged successfully**: if the payment fails, the code can still be used.

The diff is in `pr.diff`; it is already applied to the working tree.
