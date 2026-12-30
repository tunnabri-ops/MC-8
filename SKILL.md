# MC-8 — microcopy linting for agents

Use MC-8 before shipping UI copy. It is deterministic: no model, no network.

## Check one string
`node bin/mc8.js check "Click here" --kind action`
Kinds: `action`, `link`, `error`, `placeholder`, `label`, `heading`, `text`.
Exit code 1 means a P0/P1 finding — fix it before shipping.

## Audit files
`node bin/mc8.js audit src/ --min-score 80` (HTML, JSX, JSON string tables,
Markdown, plain text). Add `--json` or `--md` for machine-readable output.

## MCP
`npm run mcp` exposes `mc8_check`, `mc8_audit` and `mc8_rules` over stdio.

## Fixing findings
Every finding carries a rewrite direction. Apply it literally: name the
action and its object ("Delete project", not "Delete"), state the
consequence in confirmations, and describe the problem in errors instead
of blaming the reader. Re-run until P0/P1 findings are gone.
