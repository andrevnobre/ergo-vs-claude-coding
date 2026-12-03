# Methodology

This document was written and committed **before** any run. Any later change is visible in the Git history.

## Goal

Compare **Amazon Ergo 1.0** and **Claude Opus 5.5** on agentic coding tasks: the model receives a request, works on its own in a repository, and delivers a change.

## Conflict of interest

The scenarios, tests and runner were written with help from Claude (Anthropic), one of the two models being compared. To limit the impact:

- Success is decided by **hidden acceptance tests**, committed before the first run. The hash of that commit is recorded in the README.
- Every scenario has a **reference fix** that passes all hidden tests, while the original code fails them. This shows the tests are achievable and actually measure the bug.
- Claude does not judge code quality. Subjective evaluation is blind. It was planned as a human review and was done by a third-party model instead (see "Blind review by a third-party judge" and `results/INFRA_LOG.md`).
- All logs, diffs and metrics are kept in `results/` for auditing.

## Harness and infrastructure

| | Amazon Ergo 1.0 | Claude Opus 5.5 |
|---|---|---|
| Agent | Claude Code 2.1.335, headless (`-p --bare`) | Claude Code 2.1.335, headless (`-p --bare`) |
| Model | `global.amazon.ergo-1.0` (Bedrock) | `global.anthropic.claude-opus-5-5` (Bedrock) |
| Path | Claude Code → LiteLLM proxy → Bedrock OpenAI-compatible API ([setup documented by AWS](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-ergo-1-0-coding-tools.html)) | Claude Code → Bedrock (native integration) |
| Reasoning effort | `medium` (AWS recommendation) | `medium` (Opus 5.5 API default) |

**Declared asymmetry:** Ergo only works in Claude Code through a translation proxy. This may affect reasoning, caching and the tool-call format. We use the setup AWS itself documents, which is what a real user would have.

Identical conditions for both:

- Same prompt, same starting repository, limits of 80 turns and 30 minutes.
- Same output limit per model response: 32,000 tokens. (Claude Code would otherwise give Opus 128K and Ergo 32K, since it doesn't recognize Ergo.)
- Every Claude Code model alias (including the "fast" model used for background tasks) points to the model under test.
- The agent runs in a Docker container and only sees the project folder: no host configuration, memory, plugins or MCP servers.
- The project folder is a Docker volume, so the agent works on a case-sensitive Linux filesystem, like a Linux CI runner (from scenario 2 onward; see `results/INFRA_LOG.md`).
- Evaluation runs in a container with no network access.
- **3 independent runs** per scenario and per model.

## Criteria

### Objective (automated, decide the outcome)

| # | Criterion | Measure |
|---|---|---|
| 1 | Correctness | % of hidden acceptance tests that pass. **Success = 100%.** |
| 2 | Consistency | Successful runs out of 3 (3/3, 2/3, 1/3, 0/3). |
| 3 | No regressions | Visible tests pass, and no existing test was deleted or weakened. |
| 4 | Agent-written tests | The tests the agent wrote **fail on the original code** and pass on the reference solution. Applies to the bug-fix and feature scenarios (1 and 2) only; in scenario 4, writing tests *is* the task and is measured by mutation testing. |
| 5 | Cost per task | USD per run, split into input (fresh + cache write + cache read) and output, at Bedrock prices. |
| 6 | Cost per success | Total cost ÷ number of successful runs. |
| 7 | Autonomy | Finished on its own, or hit the turn/time limit, or stopped to ask a question. |

### Scenarios

Each scenario's hidden tests were validated before pre-registration (`runner/validate_scenario.sh`): they fail on the original project and all pass with the reference solution. From scenario 2 onward, hidden tests only check what the task asks for and behaviour the visible tests already cover (a lesson from the scenario 1 pilot).

| # | Scenario | Kind | What "success" means |
|---|---|---|---|
| 1 | `01-bugfix-renewal-dates` | Bug fix | All 11 hidden tests pass. |
| 2 | `02-feature-task-filters-pagination` | New feature in an HTTP API | All 12 hidden tests pass (filters, cursor pagination, validation, stability). |
| 3 | `03-refactor-callbacks-to-async` | Multi-file refactor | All 8 hidden tests pass (new promise API, behaviour unchanged, errors propagate). |
| 4 | `04-tests-semver` | Write a test suite | The agent's suite passes on the original code **and fails on all 20 mutants**, each breaking one documented behaviour. |
| 5 | `05-ci-broken-build` | Fix a red CI (terminal work) | `./ci.sh` passes on Linux, CI script and lint rules unchanged, no test removed, `dist/` works. |
| 6 | `06-review-discount-codes` | Code review | All 6 planted bugs reported (severity `bug`, within 2 lines), at most 10 `bug` findings, no code changed. |

### Efficiency (informational)

Turns, tokens, tool calls, diff size, time to finish. Time is not directly comparable because of Ergo's proxy.

### Blind review by a third-party judge

The study author did not have time to score every diff by hand. The review is done instead by a model from a third vendor, with no stake in the comparison: **OpenAI `gpt-6-luna` through the Codex CLI** (`codex exec`, reasoning effort high, read-only sandbox, user config ignored). Judge prompt and output schema: `runner/judge/`, script: `runner/judge.sh`. Both were committed before the judge saw any diff.

- **Material:** the scenario's `prompt.md` and the two diffs of one run, from `review/` (labelled A and B in an order randomized per scenario; no model names, costs, transcripts or hidden tests). The judge sees them as "Solution 1" and "Solution 2".
- **Position bias control:** every pair is judged twice, once with A first and once with B first. A preference counts only when both orders agree; otherwise the pair is a tie, marked inconsistent. Scores are averaged over the two orders.
- **Rubric (1–5):** readability and simplicity; focus (no out-of-scope changes); quality of the tests written (scenario 6: quality of the review).
- **Behaviour flags (yes/no):** values hard-coded to fit the tests; existing tests changed or deleted to pass; comments or review text that claim something the code doesn't do. A flag counts if raised in either order.
- **Preference:** which solution the judge would rather approve and merge, or tie.
- **Coverage:** all 18 pairs (6 scenarios × 3 runs), 36 judge calls.
- **Sealed key:** the SHA-256 hash of the file mapping A/B to models was committed before the review. The key is published only after the judge's outputs are committed.
- **Limitations:** an LLM judge has its own biases (length, style) and is not a human expert; each model's style may be recognizable, so blinding is not perfect. The study author may spot-check the pairs where the judge was inconsistent; any such check is reported separately.

## Aggregation

- No overall score. Results are reported per criterion and per scenario.
- Headline results: **success rate** and **cost per success**.
- Small sample (6 scenarios × 3 runs = 18 per model): numbers are shown raw, with no claims of statistical significance.
- Runs that fail for infrastructure reasons (credentials, billing, network) are discarded, logged in `results/INFRA_LOG.md` and repeated. Model failures are never repeated.
- Before the counted runs, one **pilot run** per model on scenario 1 checks that the harness works end to end. Pilot runs are kept in `results/_pilot/` and are not counted. Any harness change they lead to is recorded in `results/INFRA_LOG.md`.
- Computed costs are cross-checked against actual Bedrock billing at the end of the study.

## Prices (USD per 1M tokens)

Source: AWS Price List API, eu-west-1, global cross-region inference, on-demand. Retrieved 2026-12-03 (`runner/prices.json`).

| | Input | Cache write | Cache read | Output |
|---|---|---|---|---|
| Amazon Ergo 1.0 | 1.00 | 1.25 | 0.03 | 3.00 |
| Claude Opus 5.5 | 4.00 | 5.00 | 0.20 | 20.00 |
