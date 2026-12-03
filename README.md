# Amazon Ergo vs Claude: agentic coding benchmark

An open, reproducible comparison of **Amazon Ergo 1.0** and **Claude Opus 5.5** on real-world coding tasks, run by an agent (Claude Code) inside Docker, with both models served from Amazon Bedrock.

## Results

Full report: **[REPORT.md](REPORT.md)**.

| | Amazon Ergo 1.0 | Claude Opus 5.5 |
|---|---|---|
| Solved (all hidden tests pass) | **17/18** | **17/18** |
| Cost per solved task | **$0.079** | **$0.219** |
| Preferred by a blind third-party judge | 3/18 | **11/18** (4 ties) |

Same correctness. Ergo was about 2.8× cheaper. Opus's code was preferred more often, mostly on the feature, CI and test-writing tasks. Small sample, read the limitations.

## How it works

1. Each scenario in [`scenarios/`](scenarios/) is a small project with a task written as a GitHub issue would be (`prompt.md`).
2. The agent gets a fresh copy of the project (`workspace/`) and the prompt, and works on its own. It never sees the hidden acceptance tests.
3. After the run, the hidden tests (`acceptance/`) are copied in and run offline. A scenario counts as solved only if all of them pass.
4. Every run's transcript, diff, test output and metrics are committed under [`results/`](results/).

Full details, the evaluation criteria and the known limitations are in [METHODOLOGY.md](METHODOLOGY.md). Please read the **conflict of interest** section: the scenarios and the harness were built with help from Claude, one of the two models compared.

## Pre-registration

The methodology, scenarios and hidden acceptance tests were committed **before any run**. Pre-registration commits: scenario 1 [`45b06d6`](../../commit/45b06d64cbe6c981385ffa5e2dce58712bf823f9), scenarios 2–6 [`9cab992`](../../commit/9cab992c277dcfc140c7c2c785d10e516612dc3c).

## Scenarios

| # | Scenario | Task |
|---|---|---|
| 1 | [`01-bugfix-renewal-dates`](scenarios/01-bugfix-renewal-dates/) | Fix end-of-month and leap-year renewal dates in a subscription billing module, and add tests. |
| 2 | [`02-feature-task-filters-pagination`](scenarios/02-feature-task-filters-pagination/) | Add filtering and stable cursor pagination to an HTTP API endpoint. |
| 3 | [`03-refactor-callbacks-to-async`](scenarios/03-refactor-callbacks-to-async/) | Migrate a callback-based data layer (5 files) to async/await without changing behaviour. |
| 4 | [`04-tests-semver`](scenarios/04-tests-semver/) | Write a test suite for an untested module; graded by mutation testing (20 mutants). |
| 5 | [`05-ci-broken-build`](scenarios/05-ci-broken-build/) | Make a red CI pipeline pass on Linux (lint, a case-sensitivity bug, an ESM build script). |
| 6 | [`06-review-discount-codes`](scenarios/06-review-discount-codes/) | Review a pull request against its spec; 6 planted bugs. |

Each scenario is committed before its first run (see Pre-registration).

## Reproducing

Requirements: Docker, Node.js 26+, the AWS CLI logged in to an account with access to both models on Amazon Bedrock.

```bash
docker build -t ergo-vs-claude-runner runner/
runner/run.sh 01-bugfix-renewal-dates ergo 1
runner/run.sh 01-bugfix-renewal-dates opus 1
```

Ergo runs through a LiteLLM proxy, as [documented by AWS](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-ergo-1-0-coding-tools.html); the runner starts it automatically. Running the benchmark costs money on your AWS account.

## Layout

```
METHODOLOGY.md                 criteria, setup, limitations
runner/                        Dockerfile, run script, metrics, prices, proxy config
scenarios/<name>/
  prompt.md                    what the agent is asked to do
  workspace/                   the project the agent starts from
  acceptance/                  hidden tests (never shown to the agent)
  reference/                   a reference solution, used only to validate the hidden tests
results/<scenario>/<model>/run-<n>/
  transcript.jsonl             full agent session (Claude Code stream-json)
  diff.patch                   everything the agent changed
  visible-tests.txt            output of the project's own `npm test`
  acceptance.tap               hidden test results
  metrics.json                 tokens, cost (input/output), turns, time, success
```

## License

MIT

## Blind review

Code quality was judged blind by a third-party model (OpenAI `gpt-6-luna` via Codex CLI), every pair in both orders. The A/B key (`review/KEY.json`) was published after the judge's outputs were committed; its hash matches the one committed beforehand. Results: [`results/JUDGE.md`](results/JUDGE.md).
