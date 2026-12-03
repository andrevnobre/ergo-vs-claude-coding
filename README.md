# Amazon Ergo vs Claude: agentic coding benchmark

An open, reproducible comparison of **Amazon Ergo 1.0** and **Claude Opus 5.5** on real-world coding tasks, run by an agent (Claude Code) inside Docker, with both models served from Amazon Bedrock.

> **Status:** in progress. Results will be added to this repository as they are produced.

## How it works

1. Each scenario in [`scenarios/`](scenarios/) is a small project with a task written as a GitHub issue would be (`prompt.md`).
2. The agent gets a fresh copy of the project (`workspace/`) and the prompt, and works on its own. It never sees the hidden acceptance tests.
3. After the run, the hidden tests (`acceptance/`) are copied in and run offline. A scenario counts as solved only if all of them pass.
4. Every run's transcript, diff, test output and metrics are committed under [`results/`](results/).

Full details, the evaluation criteria and the known limitations are in [METHODOLOGY.md](METHODOLOGY.md). Please read the **conflict of interest** section: the scenarios and the harness were built with help from Claude, one of the two models compared.

## Pre-registration

The methodology, scenarios and hidden acceptance tests were committed **before any run**. Pre-registration commit for scenario 1: [`45b06d6`](../../commit/45b06d64cbe6c981385ffa5e2dce58712bf823f9).

## Scenarios

| # | Scenario | Task |
|---|---|---|
| 1 | [`01-bugfix-renewal-dates`](scenarios/01-bugfix-renewal-dates/) | Fix end-of-month and leap-year renewal dates in a subscription billing module, and add tests. |

More scenarios will be added; each one is committed before its first run.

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
