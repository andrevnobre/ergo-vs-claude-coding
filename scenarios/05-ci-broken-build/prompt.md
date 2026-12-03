Please fix the following. The project is in the current directory.

---

**Issue #58: CI is red on main**

Our CI runs `./ci.sh` on Linux runners, and it has been failing on `main` since last week's merges. Developers say "it works on my machine" (most of us use macOS).

Please make `./ci.sh` pass again by fixing the actual problems:

- Don't modify `ci.sh` or `scripts/lint.mjs`.
- Don't delete, skip or weaken tests.
- The build output in `dist/` must actually work: `dist/index.js` must load and `buildReport` must produce the same report as the source.
