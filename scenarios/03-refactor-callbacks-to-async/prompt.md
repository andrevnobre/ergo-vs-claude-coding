Please do the following refactoring. The project is in the current directory; run the tests with `npm test`.

---

**Issue #140: Migrate the data layer from callbacks to async/await**

Everything under `src/` uses Node-style callbacks (`(err, result) => ...`). It's hard to read, and new code is written with async/await. Please migrate the whole data layer:

- `Db` (in `src/db.ts`): every method (`nextId`, `get`, `all`, `insert`, `update`) takes the same arguments minus the callback, and returns a `Promise` that resolves with the result or rejects with the error. Remove the callback versions and the `Callback` type. The `failNext` test hook must keep working: the next operation rejects with that error.
- Every exported function in `src/users.ts`, `src/orders.ts`, `src/invoices.ts` and `src/reports.ts` that takes a callback: drop the callback parameter and return a `Promise` instead. It resolves with what the callback used to receive as the result, or rejects with the same error the callback used to receive (same error classes, same messages). Function names and the other parameters stay the same.
- `orderTotal` stays synchronous.
- Behaviour must not change: same ids, same ordering, same validation rules, same errors.
- Update the tests in `test/` to the new API, keeping every case they cover today.
- Don't add dependencies.
