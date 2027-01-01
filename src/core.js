'use strict';

// MC-8 core: deterministic UI microcopy linting. No model, no network.

const VAGUE_ACTIONS = new Map([
  ['click here', 'Name the destination or outcome, e.g. "View invoice"'],
  ['here', 'Name the destination instead of pointing at it'],
  ['submit', 'Say what is being sent, e.g. "Send message" or "Save changes"'],
  ['ok', 'Confirm with the outcome, e.g. "Got it" or repeat the action'],
  ['okay', 'Confirm with the outcome, e.g. "Got it" or repeat the action'],
  ['yes', 'Answer with the action, e.g. "Delete file" instead of "Yes"'],
  ['no', 'Answer with the safe path, e.g. "Keep file" instead of "No"'],
  ['confirm', 'Say what is being confirmed, e.g. "Confirm booking"'],
  ['proceed', 'Say where this leads, e.g. "Continue to payment"'],
  ['go', 'Say where this leads, e.g. "Open dashboard"'],
  ['more', 'Say what more means here, e.g. "Show all 24 results"'],
  ['learn more', 'Name the topic, e.g. "How billing works"'],
  ['read more', 'Name the topic, e.g. "Read the refund policy"'],
  ['get started', 'Name the first step, e.g. "Create your first project"'],
  ['continue', 'Say what comes next when it is not obvious, e.g. "Continue to checkout"'],
]);

const BLAME_WORDS = [
  [/\byou (?:entered|typed|provided|gave|made) (?:an? )?(?:invalid|wrong|incorrect|bad)\b/i, 'Describe the problem, not the person: "That email address is not complete"'],
  [/\binvalid (?:input|entry|data)\b/i, 'Say what is expected: "Enter a date like 2026-12-30"'],
  [/\bfailed to\b/i, 'Say what did not happen and what to try next'],
  [/\b(?:error|exception) (?:occurred|happened)\b/i, 'Name the thing that went wrong and the next step'],
  [/\bsomething went wrong\b/i, 'Say what went wrong, whether anything was saved, and what to try'],
  [/\bplease try again later\b/i, 'Give a time or a reason: "Try again in a few minutes — payments are paused"'],
  [/\baccess denied\b/i, 'Say who can grant access and how to ask'],
  [/\bnot authorized\b/i, 'Say what permission is missing and how to get it'],
  [/\bforbidden\b/i, 'Say what permission is missing and how to get it'],
  [/\boperation (?:failed|not permitted)\b/i, 'Name the operation in plain words'],
];

const JARGON = new Map([
  ['utilize', 'use'], ['leverage', 'use'], ['in order to', 'to'],
  ['at this time', 'now'], ['due to the fact that', 'because'],
  ['a large number of', 'many'], ['in the event that', 'if'],
  ['prior to', 'before'], ['subsequent to', 'after'],
  ['functionality', 'features'], ['end user', 'you'],
  ['please be advised', ''], ['kindly', 'please'],
  ['whitelist', 'allowlist'], ['blacklist', 'blocklist'],
  ['master/slave', 'primary/replica'], ['sanity check', 'quick check'],
  ['dummy', 'sample'], ['abort', 'stop'], ['execute', 'run'],
  ['terminate', 'end'], ['null', 'empty'], ['undefined', 'missing'],
]);

const DESTRUCTIVE = /^(delete|remove|erase|wipe|destroy|revoke|disconnect|deactivate|close account|cancel subscription)\b/i;
const PLACEHOLDER_ONLY = /^(enter|type|input|search|e\.g\.|example)/i;

function words(text) {
  return text.trim().split(/\s+/).filter(Boolean);
}

function readingGrade(text) {
  const ws = words(text.replace(/[^A-Za-z' ]/g, ' '));
  if (!ws.length) return 0;
  const syllables = ws.reduce((n, w) => {
    const m = w.toLowerCase().match(/[aeiouy]+/g);
    return n + Math.max(1, m ? m.length : 1);
  }, 0);
  const sentences = Math.max(1, (text.match(/[.!?]+/g) || []).length);
  return Math.round((0.39 * (ws.length / sentences) + 11.8 * (syllables / ws.length) - 15.59) * 10) / 10;
}

function lintString(raw, context = {}) {
  const text = String(raw == null ? '' : raw).trim();
  const kind = context.kind || 'text';
  const findings = [];
  const add = (rule, severity, message, suggestion) =>
    findings.push({ rule, severity, message, ...(suggestion ? { suggestion } : {}) });
  if (!text) {
    add('empty-string', 'P1', 'Empty UI string ships a blank control or message.');
    return findings;
  }
  const lower = text.toLowerCase().replace(/[.!…]+$/, '');

  if ((kind === 'action' || kind === 'button' || kind === 'link') && VAGUE_ACTIONS.has(lower)) {
    add('vague-action', 'P1', `"${text}" does not tell the reader what happens next.`, VAGUE_ACTIONS.get(lower));
  }
  if (DESTRUCTIVE.test(text) && words(text).length < 2) {
    add('destructive-without-object', 'P0', `"${text}" does not name what will be lost.`, `Name the object, e.g. "${text} project" — and say whether it can be undone`);
  }
  if (kind === 'action' || kind === 'button') {
    if (words(text).length > 5) add('action-too-long', 'P2', `Button label is ${words(text).length} words; aim for 1–4.`);
    if (/[.!]$/.test(text)) add('action-punctuation', 'P3', 'Button labels read better without a full stop.');
    if (/^(please|kindly)\b/i.test(text)) add('action-please', 'P3', 'Drop "please" from button labels; keep it for messages.');
  }
  for (const [re, fix] of BLAME_WORDS) {
    if (re.test(text)) add('blame-or-vague-error', 'P1', 'Error copy is vague or blames the reader.', fix);
  }
  for (const [term, plain] of JARGON) {
    const re = new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (re.test(text)) add('jargon', 'P2', `"${term}" is jargon or filler.`, plain ? `Use "${plain}"` : 'Delete it');
  }
  if (/\b(?:is|are|was|were|be|been)\s+\w+ed\b/i.test(text) && words(text).length > 4) {
    add('passive-voice', 'P2', 'Passive voice hides who does what.', 'Name the actor: "We saved your changes"');
  }
  const sentences = text.split(/[.!?]+/).filter(s => s.trim());
  for (const s of sentences) {
    if (words(s).length > 25) add('long-sentence', 'P2', `A sentence runs ${words(s).length} words; split it at the decision point.`);
  }
  if (text === text.toUpperCase() && /[A-Z]{4,}/.test(text) &&
      (kind !== 'action' || words(text).length > 1)) {
    add('all-caps', 'P2', 'All-caps text reads as shouting and is harder to scan.');
  }
  if (/\blorem ipsum\b/i.test(text)) {
    add('placeholder-copy', 'P1', 'Lorem ipsum placeholder copy is still in the interface.', 'Write the real copy, or remove the block before shipping');
  }
  if (/\b(TODO|TBD|FIXME|XXX)\b/.test(text)) {
    add('placeholder-copy', 'P1', 'Unfinished-copy marker (TODO/TBD/FIXME/XXX) is visible to readers.', 'Finish the copy, or hide the element until it is ready');
  }
  if ((text.match(/!/g) || []).length > 1) add('exclamation', 'P3', 'More than one exclamation mark cheapens the message.');
  if (/!/.test(text) && /\b(error|failed|denied|invalid|warning)\b/i.test(text)) {
    add('exclamation-error', 'P2', 'Exclamation marks in errors add alarm without information.');
  }
  if (/\.\.\.$/.test(text) && kind !== 'placeholder') add('trailing-ellipsis', 'P3', 'Trailing "..." usually means unfinished copy.');
  if (kind === 'placeholder' && PLACEHOLDER_ONLY.test(text)) {
    add('placeholder-as-label', 'P2', 'Placeholder text disappears while typing; keep a visible label and use the placeholder for an example.', 'Label: "Email" — placeholder: "name@example.com"');
  }
  if (/\b(click|tap|press) (?:the )?(?:button|link|icon) (?:below|above|here)\b/i.test(text)) {
    add('position-reference', 'P2', 'Referring to a control by position breaks on small screens and for screen readers.', 'Name the control: "Choose Save changes"');
  }
  if (/\b(soon|shortly|later|recently)\b/i.test(text) && kind !== 'text') {
    add('vague-time', 'P3', 'Vague time words age badly.', 'Give a date or a duration');
  }
  if (/\b\d{4,}\b/.test(text) && !/\b\d{1,3}(,\d{3})+\b/.test(text) && !/\b(19|20)\d{2}\b/.test(text)) {
    add('number-format', 'P3', 'Long numbers scan better grouped: 12,400 not 12400.');
  }
  if (/\b(are you sure)\b/i.test(text)) {
    add('are-you-sure', 'P1', '"Are you sure?" does not say what is at stake.', 'State the consequence: "Delete 3 files? This cannot be undone."');
  }
  if (/\b(successfully)\b/i.test(text)) add('successfully', 'P3', '"Successfully" is filler; the result is the message.', '"Saved" beats "Successfully saved"');
  const grade = readingGrade(text);
  if (words(text).length >= 12 && grade > 10) {
    add('reading-grade', 'P2', `Reading grade ≈ ${grade}; UI copy lands better at grade 8 or below.`);
  }
  return findings;
}

function extractFromHtml(html) {
  const text = String(html);
  const out = [];
  const lineAt = (index) => text.slice(0, index).split('\n').length;
  const push = (raw, kind, index) => {
    const t = raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (t) out.push({ text: t, kind, line: lineAt(index) });
  };
  // Whole-document scan, not line by line: real markup wraps button and
  // heading text across lines, and attributes use single quotes too.
  let m;
  const paired = /<(button|a|label|h[1-6])\b[^>]*>([\s\S]*?)<\/\1>/gi;
  while ((m = paired.exec(text))) {
    const kind = m[1] === 'a' ? 'link'
      : m[1] === 'button' ? 'action'
      : m[1] === 'label' ? 'label' : 'heading';
    push(m[2], kind, m.index);
  }
  const attr = /\b(placeholder|title|aria-label|alt)\s*=\s*(?:"([^"]+)"|'([^']+)')/gi;
  while ((m = attr.exec(text))) {
    push(m[2] || m[3], m[1] === 'placeholder' ? 'placeholder' : 'label', m.index);
  }
  // <input type="submit" value="..."> is a button label too.
  const submit = /<input\b[^>]*\btype\s*=\s*(?:"(?:submit|button)"|'(?:submit|button)')[^>]*>/gi;
  while ((m = submit.exec(text))) {
    const value = m[0].match(/\bvalue\s*=\s*(?:"([^"]+)"|'([^']+)')/i);
    if (value) push(value[1] || value[2], 'action', m.index);
  }
  return out.sort((a, b) => a.line - b.line);
}

function extractFromJson(text) {
  const out = [];
  let data;
  try { data = JSON.parse(text); } catch { return out; }
  const walk = (v, key) => {
    if (typeof v === 'string') {
      const kind = /button|cta|action|submit|confirm|cancel/i.test(key || '') ? 'action'
        : /error|fail|denied/i.test(key || '') ? 'error'
        : /placeholder|hint/i.test(key || '') ? 'placeholder' : 'text';
      out.push({ text: v, kind, key: key || '' });
    } else if (Array.isArray(v)) v.forEach(x => walk(x, key));
    else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => walk(x, k));
  };
  walk(data, '');
  return out;
}

function extractStrings(content, filename = '') {
  const name = filename.toLowerCase();
  if (/\.(html?|jsx|tsx|vue|svelte)$/.test(name) || /<\/?(button|a|label|h\d)\b/i.test(content)) return extractFromHtml(content);
  if (/\.json$/.test(name) || /^\s*[[{]/.test(content)) {
    const j = extractFromJson(content);
    if (j.length) return j;
  }
  return String(content).split('\n').map((ln, i) => ({ text: ln.trim(), kind: 'text', line: i + 1 })).filter(x => x.text);
}

const SEVERITY_WEIGHT = { P0: 15, P1: 8, P2: 3, P3: 1 };

function audit(content, filename = '') {
  const strings = extractStrings(content, filename);
  const results = strings.map(s => ({ ...s, findings: lintString(s.text, { kind: s.kind }) }));
  const all = results.flatMap(r => r.findings);
  const penalty = all.reduce((n, f) => n + (SEVERITY_WEIGHT[f.severity] || 1), 0);
  const perString = strings.length ? penalty / strings.length : 0;
  const score = Math.max(0, Math.min(100, Math.round(100 - perString * 4)));
  const bySeverity = {};
  for (const f of all) bySeverity[f.severity] = (bySeverity[f.severity] || 0) + 1;
  return {
    file: filename || '(input)',
    strings: strings.length,
    flagged: results.filter(r => r.findings.length).length,
    findings: all.length,
    bySeverity,
    score,
    grade: score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 55 ? 'C' : score >= 35 ? 'D' : 'F',
    results: results.filter(r => r.findings.length),
  };
}

function toMarkdown(report) {
  const lines = [
    `# Microcopy audit — ${report.file}`,
    '',
    `Score **${report.score}/100 (${report.grade})** · ${report.strings} strings · ${report.flagged} flagged · ${report.findings} findings`,
    '',
  ];
  for (const r of report.results) {
    lines.push(`## "${r.text}"${r.line ? ` (line ${r.line})` : ''}${r.key ? ` — \`${r.key}\`` : ''}`);
    for (const f of r.findings) {
      lines.push(`- **${f.severity} ${f.rule}** — ${f.message}${f.suggestion ? ` → ${f.suggestion}` : ''}`);
    }
    lines.push('');
  }
  if (!report.results.length) lines.push('No findings. The copy names its actions and consequences.', '');
  return lines.join('\n');
}

const RULES = [
  'vague-action', 'destructive-without-object', 'action-too-long', 'action-punctuation',
  'action-please', 'blame-or-vague-error', 'jargon', 'passive-voice', 'long-sentence',
  'all-caps', 'exclamation', 'exclamation-error', 'trailing-ellipsis', 'placeholder-as-label',
  'position-reference', 'vague-time', 'number-format', 'are-you-sure', 'successfully',
  'reading-grade', 'empty-string', 'placeholder-copy',
];

module.exports = { lintString, extractStrings, audit, toMarkdown, readingGrade, RULES };
