# Infrastructure log

Runs discarded because of infrastructure problems (credentials, billing, network, harness bugs), and any change made to the harness after pre-registration. Model failures are never discarded.

| Date | Scenario / model / run | What happened | Action |
|---|---|---|---|
| 2026-12-03 | 01 / both / pilot | Pilot runs completed end to end. Ergo failed acceptance test A7 on one assertion: `nextRenewal` for a subscription that has not started yet (today 2026-01-30, start 2026-01-31) returned 2026-02-28 instead of the start date, which is what the original code returned. The issue does not mention this case, and the visible tests do not cover it. | **Test kept as pre-registered** (study author's decision). The report will note that this assertion checks existing behaviour outside the issue's scope. |
| 2026-12-03 | harness | After the pilot: wired criterion 4 (agent-written tests run against the original code and the reference solution, `runner/agent_tests.sh`) into `run.sh`, as already specified in METHODOLOGY.md; silenced a cosmetic watchdog message. No change to prompts, workspaces or acceptance tests. | Applies to all counted runs. |
| 2026-12-03 | harness | While writing scenario 5, found that the agent's workspace was a macOS bind mount, which is case-insensitive: a Linux-only bug (wrong letter case in an import) could not reproduce. The workspace and the evaluation now live in a Docker volume (case-sensitive Linux filesystem), `runner/lib.sh`. Scenario 1 runs were made before this change; scenario 1 does not depend on file-name case, so its results are not affected. | Applies to scenarios 2–6. |
| 2026-12-03 | harness | Added `scenario.json` per scenario: criterion 4 (agent-written tests) applies to scenarios 1 and 2 only, as stated in METHODOLOGY.md. Added `runner/validate_scenario.sh`. | Before any run of scenarios 2–6. |
