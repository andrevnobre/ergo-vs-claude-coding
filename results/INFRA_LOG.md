# Infrastructure log

Runs discarded because of infrastructure problems (credentials, billing, network, harness bugs), and any change made to the harness after pre-registration. Model failures are never discarded.

| Date | Scenario / model / run | What happened | Action |
|---|---|---|---|
| 2026-12-03 | 01 / both / pilot | Pilot runs completed end to end. Ergo failed acceptance test A7 on one assertion: `nextRenewal` for a subscription that has not started yet (today 2026-01-30, start 2026-01-31) returned 2026-02-28 instead of the start date, which is what the original code returned. The issue does not mention this case, and the visible tests do not cover it. | **Test kept as pre-registered** (study author's decision). The report will note that this assertion checks existing behaviour outside the issue's scope. |
| 2026-12-03 | harness | After the pilot: wired criterion 4 (agent-written tests run against the original code and the reference solution, `runner/agent_tests.sh`) into `run.sh`, as already specified in METHODOLOGY.md; silenced a cosmetic watchdog message. No change to prompts, workspaces or acceptance tests. | Applies to all counted runs. |
