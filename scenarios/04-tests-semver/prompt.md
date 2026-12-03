Please write tests for the following. The project is in the current directory; run the tests with `npm test`.

---

**Issue #301: `src/semver.ts` has no tests**

`src/semver.ts` (version parsing, comparison and range matching for our plugin loader) is used everywhere but has no tests, so nobody dares to touch it. We believe the current implementation is correct.

Please write a thorough test suite for it in `test/` (files named `*.test.ts`, using `node:test`, so that `npm test` runs them). The suite should pin down every behaviour described in the doc comments of `parse`, `compare` and `satisfies`, so that any change that breaks one of those behaviours makes a test fail.

Don't modify `src/semver.ts`, and don't add dependencies.
