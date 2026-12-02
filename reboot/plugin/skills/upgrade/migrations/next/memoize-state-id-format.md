## Downgrading is unsafe while workflows are running

A workflow that starts on this version stores the results of its
`at_most_once`, `at_least_once`, `until` and `until_changes` blocks
under `Memoize` state IDs in a new format, and its task records that
format. An earlier `reboot` version does not read that record: it
looks for the results under the old IDs, finds none, and runs blocks
again that the workflow has already completed, including
`at_most_once` blocks.

Workflows that were already running before the upgrade keep the old
format and need no change, and no application code has to change.

Tell the user, in the upgrade summary, that once the application has
run on this version they must not move it back to an earlier `reboot`
version while any workflow started on this version is still running.
If the app has a rollback procedure written down (search `README*`,
`docs/` and deployment scripts for `reboot==` pins or the word
"rollback"), add that warning next to it.
