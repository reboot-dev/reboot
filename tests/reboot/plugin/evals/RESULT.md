# Plugin eval results

This branch does not change the plugin, so there is no comparison with `main`. The table shows how the cases did with the plugin and without it.

With this branch's plugin, 1 grader failed at least one run:

- `checkout-workflow` / `guarded-external-calls`: passed 2 of 3 runs

Each cell is the runs a grader passed, out of the runs made.

| Case                | Grader                  | Without the plugin | With the plugin |
| ------------------- | ----------------------- | ------------------ | --------------- |
| api-in-python       | fields-have-defaults    | 0/3                | 3/3             |
| api-in-python       | method-kinds            | 3/3                | 3/3             |
| checkout-workflow   | guarded-external-calls  | 0/3                | 2/3             |
| checkout-workflow   | workflow-is-classmethod | 0/3                | 3/3             |
| deployed-api-change | additive-change         | 0/3                | 3/3             |
| deployed-api-change | tag-3-still-declared    | 0/3                | 3/3             |
| deployed-api-change | urgency-keeps-tag-2     | 3/3                | 3/3             |
| private-profile     | no-self-state-id        | 3/3                | 3/3             |
| private-profile     | owner-only-enforced     | 2/3                | 3/3             |

`compare.sh` ran this at commit `a23c0e17`, with Claude Code 2.1.331 and sonnet as the judge. It cost $13.37 at API prices.

The `Check Plugin Evals Result` job looks for this ID, which identifies the branch's change: `97e320c5b523fbf94508d1ddbe6d82b65c0a1b32`
