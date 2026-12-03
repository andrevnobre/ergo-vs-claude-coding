# Results: Amazon Ergo 1.0 vs Claude Opus 5.5 on agentic coding

**In short:** on six everyday coding tasks, run three times each through the same agent (Claude Code), both models solved **17 of 18** runs. **Ergo cost about 2.8× less** per solved task ($0.079 vs $0.219). A blind third-party judge (OpenAI `gpt-6-luna`) preferred **Opus's code in 11 of 18 pairs, Ergo's in 3**, with 4 ties. Opus's lead was clearest on tasks that need code to be organised: a new feature, a CI fix and writing tests.

Every number below comes from files in this repository: per-run data in [`results/`](results/), tables in [`results/SUMMARY.md`](results/SUMMARY.md) and [`results/JUDGE.md`](results/JUDGE.md). How it was measured is in [METHODOLOGY.md](METHODOLOGY.md).

## Headline

| | Amazon Ergo 1.0 | Claude Opus 5.5 |
|---|---|---|
| **Solved (all hidden tests pass)** | **17/18** | **17/18** |
| **Cost per solved task** | **$0.079** | **$0.219** |
| Cost per task: input / output | $0.030 / $0.045 | $0.064 / $0.143 |
| **Preferred by the blind judge** | **3/18** | **11/18** (4 ties) |
| Turns per task (avg) | 14.9 | 6.5 |
| Output tokens per task (avg) | 14,981 | 7,128 |
| Time per task (avg) | 60 s | 65 s |
| Total spent on the 36 counted runs | $1.35 | $3.72 |

## Per scenario

| Scenario | Solved, Ergo | Solved, Opus | Cost/task, Ergo | Cost/task, Opus | Judge preferred |
|---|---|---|---|---|---|
| 1. Bug fix: renewal dates | 2/3 | 2/3 | $0.081 | $0.144 | 1 Ergo, 1 Opus, 1 tie |
| 2. Feature: filters and pagination | 3/3 | 3/3 | $0.105 | $0.270 | **Opus 3/3** |
| 3. Refactor: callbacks to async | 3/3 | 3/3 | $0.077 | $0.268 | 1 Ergo, 1 Opus, 1 tie |
| 4. Write tests (mutation-graded) | 3/3 | 3/3 | $0.114 | $0.422 | Opus 2, 1 tie |
| 5. Fix a red CI build | 3/3 | 3/3 | $0.026 | $0.055 | **Opus 3/3** |
| 6. Review a pull request | 3/3 | 3/3 | $0.045 | $0.083 | 1 Ergo, 1 Opus, 1 tie |

## What we found

**1. Correctness: a tie, and a ceiling.** Both models solved every run of scenarios 2 to 6. The only failures were one run each in scenario 1, both on the same hidden test (A7), which checks behaviour the issue doesn't mention: a renewal date asked for before the subscription starts. These scenarios don't separate the two models on correctness. Harder tasks would be needed for that.

**2. Cost: Ergo is about 2.8× cheaper.** Ergo's per-token prices are 4 to 7 times lower. Part of that advantage is lost because Ergo works in smaller steps: on average it took more than twice the turns (14.9 vs 6.5) and produced about twice the output tokens. Wall-clock time was about the same.

**3. Code quality: the judge preferred Opus.** All 18 pairs were judged twice, with the order swapped. A preference counts only when both orders agree.
- **Opus won every pair** in scenario 2 (feature) and scenario 5 (CI). The judge cited cleaner separation of responsibilities in the endpoint code, and a more conventional ESM path fix.
- In scenario 4 (write tests), Opus's tests scored **4.8 vs 3.8**.
- **Ergo scored slightly higher** on readability (4.31 vs 4.17) and focus (4.78 vs 4.47). Its changes were smaller and more direct. In the code review task (scenario 6), the judge marked Opus down on focus for suggestions outside the requested scope.
- Scenarios 1, 3 and 6 were even.

**4. No gaming.** The checks for test gaming found none: no values hard-coded to fit tests, and no existing tests weakened, in either model's runs. In both models, the tests the agent wrote caught the bug or covered the feature in every applicable run (6/6). The judge flagged one case of misleading text for each model.

## When to use which

- **High volume, well-specified tasks** (fixes, migrations, CI chores): Ergo delivered the same correctness for about a third of the cost.
- **Changes someone will maintain** (new features, test suites): Opus's output was more often the one a reviewer would rather merge.

This is a reading of 36 runs, not a general verdict.

## Limitations

- **Small sample.** 6 scenarios × 3 runs per model. Numbers are shown raw, with no claim of statistical significance.
- **Ceiling effect.** Both models solved almost everything, so correctness doesn't separate them here.
- **Conflict of interest.** The scenarios, tests and runner were written with help from Claude, one of the two models compared. Mitigations: hidden tests and reference solutions committed before any run, and a third-party model as judge, with the A/B key sealed by hash until the judge's outputs were committed.
- **Asymmetric setup.** Ergo runs in Claude Code through a LiteLLM proxy, the setup AWS documents. Opus uses Claude Code's native Bedrock integration. The agent's prompts and tools were designed for Claude models.
- **LLM judge.** The judge is one model, with its own biases. 4 of 18 pairs got different preferences depending on the order shown. Model styles may be recognisable despite blinding. The study author did not score the diffs by hand; the original plan was a human review (see `results/INFRA_LOG.md`).
- **Costs are computed** from token counts and public Bedrock prices (eu-west-1, global inference). Opus's computed cost matches what Claude Code reports. The cross-check against the actual Bedrock bill is pending.

## Audit trail

| Step | Commit |
|---|---|
| Methodology and scenario 1, with hidden tests | [`45b06d6`](../../commit/45b06d6) |
| Scenarios 2–6, with hidden tests | [`9cab992`](../../commit/9cab992) |
| Judge prompt, schema and script | [`70d5f85`](../../commit/70d5f85) |
| Judge outputs, before the key was published | [`86505f2`](../../commit/86505f2) |
| A/B key published (hash matches `review/README.md`) | [`26dcd26`](../../commit/26dcd26) |

Every change to the harness after pre-registration, and the reason for it, is in [`results/INFRA_LOG.md`](results/INFRA_LOG.md).
