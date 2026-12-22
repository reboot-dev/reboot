# Plugin eval results

**1 grader got worse** on this branch than on `main`:

- `checkout-workflow` / `guarded-external-calls`: passed 3 of 3 runs on `main`, 0 of 3 runs on this branch

No grader got better.

With this branch's plugin, 2 graders failed at least one run:

- `api-in-python` / `method-kinds`: passed 2 of 3 runs
- `checkout-workflow` / `guarded-external-calls`: passed 0 of 3 runs

Each cell is the runs a grader passed, out of the runs made.

| Case                | Grader                  | Without the plugin | `main` | This branch |
| ------------------- | ----------------------- | ------------------ | ------ | ----------- |
| checkout-workflow   | guarded-external-calls  | 0/3                | 3/3    | 0/3         |
| api-in-python       | fields-have-defaults    | 0/3                | 3/3    | 3/3         |
| api-in-python       | method-kinds            | 2/3                | 2/3    | 2/3         |
| checkout-workflow   | workflow-is-classmethod | 1/3                | 3/3    | 3/3         |
| deployed-api-change | additive-change         | 0/3                | 3/3    | 3/3         |
| deployed-api-change | tag-3-still-declared    | 0/3                | 3/3    | 3/3         |
| deployed-api-change | urgency-keeps-tag-2     | 3/3                | 3/3    | 3/3         |
| private-profile     | no-self-state-id        | 3/3                | 3/3    | 3/3         |
| private-profile     | owner-only-enforced     | 3/3                | 3/3    | 3/3         |

`compare.sh` ran this at commit `4071aae0`, against `main` at `c09d14c4`, with Claude Code 2.1.331 and sonnet as the judge. It cost $22.92 at API prices.

The `Check Plugin Evals Result` job looks for this ID, which identifies the branch's change: `9b745bbe50e8647e464801241598fdd17bd5f84d`
