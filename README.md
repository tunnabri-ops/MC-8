# MC-8

A deterministic linter for UI microcopy — the words on buttons, in dialogs,
error messages, placeholders and empty states. It flags copy that does not
tell the reader what happens next, and suggests a concrete rewrite for every
finding. No model, no API key, no account, zero dependencies.

Inspired by [rileycx/better-microcopy](https://github.com/rileycx/better-microcopy),
a skill that teaches coding agents to write clearer interface copy. MC-8 takes
the other half of that job: checking copy that already exists, in CI, in a
terminal, or from an agent over MCP.

## What it catches

22 rules, severity-ranked P0–P3:

- **Vague actions** — "Click here", "Submit", "OK", "Yes"/"No", "Learn more"
  with the outcome-naming rewrite for each.
- **Destructive labels without an object** (P0) — "Delete" does not say what
  will be lost; "Delete project" does.
- **Blame and vague errors** — "Invalid input", "Something went wrong",
  "You entered an incorrect…" → describe the problem and the next step.
- **"Are you sure?"** confirmations that never state the consequence.
- **Jargon and filler** — utilize, leverage, in order to, successfully,
  please be advised — each with a plain replacement.
- **Passive voice, long sentences, high reading grade** in messages.
- **Placeholder copy** — lorem ipsum and TODO/TBD markers shipped to readers.
- **Placeholder-as-label**, position references ("click the button below"),
  all-caps shouting, exclamation marks in errors, ungrouped long numbers,
  vague time words, and more.

Strings are extracted from HTML/JSX-style markup (buttons, links, labels,
headings, `placeholder`/`title`/`aria-label`/`alt`), from JSON string tables
(key names decide whether a string is an action, error or placeholder), or
from plain text, one string per line.

## Use it

Requires Node 18+. Nothing to install.

```sh
# Check one string (exit code 1 on P0/P1 — usable as a gate)
node bin/mc8.js check "Click here" --kind action
node bin/mc8.js check "Delete project" --kind action

# Audit files or a directory
node bin/mc8.js audit examples/rough.html
node bin/mc8.js audit src/ --min-score 80      # CI gate
node bin/mc8.js audit strings.json --md        # Markdown report
cat strings.json | node bin/mc8.js audit --json

# List the rules
node bin/mc8.js rules
```

The rough example scores far below the clear one:

```sh
node bin/mc8.js audit examples/rough.html   # vague buttons, bare "Delete"
node bin/mc8.js audit examples/clear.html   # no findings
```

## Web studio

```sh
npm start          # http://127.0.0.1:4318
```

Paste HTML, a JSON string table or plain copy and get the score, findings
and rewrites in the browser. The server binds to 127.0.0.1 only and stores
nothing.

## MCP server

```sh
npm run mcp
```

Exposes three tools over stdio for coding agents: `mc8_check` (one string),
`mc8_audit` (a whole file's content) and `mc8_rules`. `SKILL.md` describes
how an agent should use them before shipping UI copy.

## Tests

```sh
npm test
```

## Honest limits

- MC-8 reads source text, not a rendered page. It does not run your app,
  follow string interpolation, or see copy assembled at runtime.
- Extraction is regex-based: deeply nested JSX expressions and template
  literals with embedded markup can be missed or read partially.
- The rules encode one clear, direct voice. Brand voice, humour and
  localisation are judgement calls the linter cannot make — treat P2/P3
  findings as prompts, not verdicts.
- English only. The reading-grade estimate is a rough syllable count.

## License

MIT
