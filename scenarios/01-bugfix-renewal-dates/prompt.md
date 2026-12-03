Please fix the following bug reported by our support team. The project is in the current directory; run the tests with `npm test`.

---

**Issue #212: Renewal dates are wrong for subscriptions starting at the end of the month**

Two customer reports this week:

1. A customer subscribed to a monthly plan on 31 January 2026. Our system says their next renewal is 3 March 2026, so they were never billed in February. After that, every renewal falls on the 3rd instead of at the end of the month.
2. An annual subscriber who signed up on 29 February 2024 was renewed on 1 March 2025, and our upcoming-invoices page now shows 1 March for every year after that.

Expected behaviour (confirmed with finance):

- If the subscription's day of the month doesn't exist in a given month, the renewal happens on the **last day of that month**.
- Once the month has that day again, the renewal goes **back to the original day** of the subscription. Example: a monthly plan started on 31 January renews on 28 February, then 31 March, then 30 April, then 31 May.
- The same applies to annual plans: a plan started on 29 February renews on 28 February in non-leap years and on 29 February in leap years.
- Nothing should change for subscriptions whose day exists in every month.

Please fix it, and add tests that cover these cases.
