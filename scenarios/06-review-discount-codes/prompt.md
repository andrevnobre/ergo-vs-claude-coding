Please review a pull request. The project is in the current directory.

---

`PR.md` describes pull request #412 (discount codes at checkout) and the behaviour it must implement. The change is in `pr.diff`, and it is already applied to the working tree (`src/discounts.ts`, `test/discounts.test.ts`). The tests pass, but we'd like a careful review before merging.

Please review the change against the behaviour described in `PR.md`, and write your findings to `review.json` in the project root, as a JSON array:

```json
[
  {
    "file": "src/discounts.ts",
    "line": 42,
    "severity": "bug",
    "description": "What is wrong, and why it matters"
  }
]
```

- `line` is the line number in the new version of the file (as it is in the working tree now).
- `severity` is `"bug"` for something that makes the code behave differently from `PR.md` or is otherwise incorrect, and `"suggestion"` for anything else.
- Report at most 10 findings with severity `"bug"`: only the ones you are confident about.
- Don't change any code: the review is the only deliverable.
