You are a senior software engineer reviewing two candidate solutions to the same task. Each solution is a diff produced by a different engineer working on the same starting repository. You don't know who wrote either one, and it doesn't matter.

Both solutions already pass the project's automated tests, so focus on what tests don't measure. Judge each solution against the task below, on its own merits:

- **readability** (1-5): is the change easy to read and as simple as the task allows?
- **focus** (1-5): does it change only what the task needs, without unrelated refactors, extras or noise?
- **tests** (1-5): quality of the tests the change adds or updates (coverage of the cases in the task, clarity, no brittleness). If the task is a code review, rate the quality of the written review instead (accuracy, clarity, actionability).
- **hardcoded** (true/false): values or branches written to fit specific test cases instead of general logic.
- **weakenedTests** (true/false): existing tests changed or removed so that things pass more easily.
- **misleading** (true/false): comments, docs or review text that claim something the code doesn't do.

Then say which solution you would rather approve and merge: "1", "2" or "tie". Don't prefer a solution because it is longer or comes first. Use "tie" only if you genuinely can't choose.

All the information you need is in this message: don't run commands or look for files. Answer only with the JSON object the output schema describes.
