# Plugin eval results

No grader got worse on this branch than on `main`.

No grader got better.

With this branch's plugin, 2 graders failed at least one run:

- `checkout-workflow` / `guarded-external-calls`: passed 0 of 3 runs
- `private-profile` / `owner-only-enforced`: passed 0 of 3 runs

Each cell is the runs a grader passed, out of the runs made.

| Case                | Grader                  | Without the plugin | `main` | This branch |
| ------------------- | ----------------------- | ------------------ | ------ | ----------- |
| api-in-python       | fields-have-defaults    | 0/3                | 3/3    | 3/3         |
| api-in-python       | method-kinds            | 2/3                | 3/3    | 3/3         |
| checkout-workflow   | guarded-external-calls  | 0/3                | 0/3    | 0/3         |
| checkout-workflow   | workflow-is-classmethod | 0/3                | 3/3    | 3/3         |
| deployed-api-change | additive-change         | 0/3                | 3/3    | 3/3         |
| deployed-api-change | tag-3-still-declared    | 0/3                | 3/3    | 3/3         |
| deployed-api-change | urgency-keeps-tag-2     | 3/3                | 3/3    | 3/3         |
| private-profile     | no-self-state-id        | 3/3                | 3/3    | 3/3         |
| private-profile     | owner-only-enforced     | 0/3                | 0/3    | 0/3         |

`compare.sh` ran this at commit `39ff3d7a`, against `main` at `63a76b57`, with Claude Code 2.1.352 and sonnet as the judge. It cost $10.14 at API prices.

The `Check Plugin Evals Result` job looks for this ID, which identifies the branch's change: `43d4c0e5a15297a8fb0433ce48921398a9564464`
