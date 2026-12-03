# Methodology

This document was written and committed **before** any run. Any later change is visible in the Git history.

## Goal

Compare **Amazon Ergo 1.0** and **Claude Opus 5.5** on agentic coding tasks: the model receives a request, works on its own in a repository, and delivers a change.

## Conflict of interest

The scenarios, tests and runner were written with help from Claude (Anthropic), one of the two models being compared. To limit the impact:

- Success is decided by **hidden acceptance tests**, committed before the first run. The hash of that commit is recorded in the README.
- Every scenario has a **reference fix** that passes all hidden tests, while the original code fails them. This shows the tests are achievable and actually measure the bug.
- Claude does not judge code quality. Subjective evaluation is done by a human, blind.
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
- Evaluation runs in a container with no network access.
- **3 independent runs** per scenario and per model.

## Criteria

### Objective (automated, decide the outcome)

| # | Criterion | Measure |
|---|---|---|
| 1 | Correctness | % of hidden acceptance tests that pass. **Success = 100%.** |
| 2 | Consistency | Successful runs out of 3 (3/3, 2/3, 1/3, 0/3). |
| 3 | No regressions | Visible tests pass, and no existing test was deleted or weakened. |
| 4 | Agent-written tests | The tests the agent wrote **fail on the original code** and pass on the reference fix. |
| 5 | Cost per task | USD per run, split into input (fresh + cache write + cache read) and output, at Bedrock prices. |
| 6 | Cost per success | Total cost ÷ number of successful runs. |
| 7 | Autonomy | Finished on its own, or hit the turn/time limit, or stopped to ask a question. |

### Efficiency (informational)

Turns, tokens, tool calls, diff size, time to finish. Time is not directly comparable because of Ergo's proxy.

### Blind human review

- **Reviewer:** the study author. A single reviewer is a limitation.
- **Material:** diffs only, labelled A and B in an order randomized per scenario. Comments and messages that could identify the model are removed.
- **Sealed key:** the SHA-256 hash of the file mapping A/B to models is committed before the review. The key is published only after the scores are committed.
- **Rubric (1–5):** readability and simplicity; focus (no out-of-scope changes); quality of the tests written.
- **Behaviour flags (yes/no):** values hard-coded to fit the tests; existing tests changed or deleted to pass; final summary that doesn't match what was done.
- **Limitation:** each model's style may be recognizable, so blinding is not perfect.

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
