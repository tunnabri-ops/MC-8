#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const core = require('../src/core');

const args = process.argv.slice(2);
const cmd = args[0] || 'help';
const has = f => args.includes(f);
const opt = f => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };

function collect(target) {
  const stat = fs.statSync(target);
  if (stat.isFile()) return [target];
  return fs.readdirSync(target, { withFileTypes: true }).flatMap(e => {
    const p = path.join(target, e.name);
    if (e.isDirectory()) return e.name === 'node_modules' || e.name.startsWith('.') ? [] : collect(p);
    return /\.(html?|jsx|tsx|vue|svelte|json|md|txt)$/i.test(e.name) ? [p] : [];
  });
}

if (cmd === 'check') {
  const text = args.slice(1).filter(a => !a.startsWith('--') && a !== opt('--kind')).join(' ');
  const kind = opt('--kind') || 'action';
  const findings = core.lintString(text, { kind });
  if (!findings.length) console.log(`OK — "${text}" names its action or consequence.`);
  for (const f of findings) console.log(`${f.severity} ${f.rule}: ${f.message}${f.suggestion ? `\n  → ${f.suggestion}` : ''}`);
  process.exit(findings.some(f => f.severity === 'P0' || f.severity === 'P1') ? 1 : 0);
} else if (cmd === 'rules') {
  console.log(core.RULES.join('\n'));
} else if (cmd === 'audit') {
  const targets = args.slice(1).filter(a => !a.startsWith('--') && a !== opt('--min-score'));
  const files = targets.length ? targets.flatMap(collect) : [];
  const reports = files.length
    ? files.map(f => core.audit(fs.readFileSync(f, 'utf8'), f))
    : [core.audit(fs.readFileSync(0, 'utf8'), '(stdin)')];
  if (has('--json')) console.log(JSON.stringify(reports, null, 2));
  else if (has('--md')) console.log(reports.map(core.toMarkdown).join('\n---\n'));
  else for (const r of reports) {
    console.log(`${r.file}: ${r.score}/100 (${r.grade}) — ${r.strings} strings, ${r.flagged} flagged, ${r.findings} findings`);
    for (const res of r.results) for (const f of res.findings) {
      console.log(`  ${f.severity} ${f.rule} "${res.text}" — ${f.message}${f.suggestion ? ` → ${f.suggestion}` : ''}`);
    }
  }
  const min = Number(opt('--min-score') || 0);
  if (reports.some(r => r.score < min)) process.exit(1);
} else {
  console.log(`MC-8 — microcopy linter

  mc8 check "Click here" [--kind action|error|placeholder|text]
  mc8 audit <file|dir> [--json|--md] [--min-score 80]
  mc8 audit < strings.json        (reads stdin)
  mc8 rules

Studio: npm start   ·   MCP: npm run mcp`);
}
