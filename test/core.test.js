'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const core = require('../src/core');

const rules = (text, kind) => core.lintString(text, { kind }).map(f => f.rule);

test('vague action labels are flagged with a rewrite', () => {
  const f = core.lintString('Click here', { kind: 'action' });
  assert.strictEqual(f[0].rule, 'vague-action');
  assert.ok(f[0].suggestion.includes('View invoice'));
});

test('clear action labels pass', () => {
  assert.deepStrictEqual(core.lintString('Save changes', { kind: 'action' }), []);
  assert.deepStrictEqual(core.lintString('Delete project', { kind: 'action' }), []);
});

test('destructive label without an object is P0', () => {
  const f = core.lintString('Delete', { kind: 'action' });
  assert.ok(f.some(x => x.rule === 'destructive-without-object' && x.severity === 'P0'));
});

test('yes/no answers are vague actions', () => {
  assert.ok(rules('Yes', 'action').includes('vague-action'));
  assert.ok(rules('No', 'action').includes('vague-action'));
});

test('blame and vague errors are flagged', () => {
  assert.ok(rules('Invalid input', 'error').includes('blame-or-vague-error'));
  assert.ok(rules('Something went wrong', 'error').includes('blame-or-vague-error'));
  assert.ok(rules('You entered an invalid email', 'error').includes('blame-or-vague-error'));
});

test('specific errors pass the blame rule', () => {
  assert.ok(!rules('That email address is not complete', 'error').includes('blame-or-vague-error'));
});

test('jargon gets a plain replacement', () => {
  const f = core.lintString('Utilize this in order to continue', { kind: 'text' });
  assert.ok(f.filter(x => x.rule === 'jargon').length >= 2);
});

test('are-you-sure is flagged', () => {
  assert.ok(rules('Are you sure?', 'text').includes('are-you-sure'));
});

test('placeholder used as a label is flagged', () => {
  assert.ok(rules('Enter your email', 'placeholder').includes('placeholder-as-label'));
  assert.ok(!rules('name@example.com', 'placeholder').includes('placeholder-as-label'));
});

test('position references are flagged', () => {
  assert.ok(rules('Click the button below to save', 'text').includes('position-reference'));
});

test('long sentences and passive voice are flagged', () => {
  const long = 'Your changes were saved by the system and then a confirmation message was generated for you and sent to your inbox along with a summary of every single field that you updated during this session today.';
  const r = rules(long, 'text');
  assert.ok(r.includes('long-sentence'));
  assert.ok(r.includes('passive-voice'));
});

test('HTML extraction finds buttons, links, labels and placeholders', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'examples', 'rough.html'), 'utf8');
  const strings = core.extractStrings(html, 'rough.html');
  const texts = strings.map(s => s.text);
  assert.ok(texts.includes('Click here'));
  assert.ok(texts.includes('Enter your email'));
  assert.ok(strings.find(s => s.text === 'Enter your email').kind === 'placeholder');
});

test('JSON string tables are audited by key kind', () => {
  const json = fs.readFileSync(path.join(__dirname, '..', 'examples', 'strings.json'), 'utf8');
  const report = core.audit(json, 'strings.json');
  assert.strictEqual(report.strings, 4);
  assert.ok(report.findings >= 3);
});

test('rough example scores far below the clear example', () => {
  const rough = core.audit(fs.readFileSync(path.join(__dirname, '..', 'examples', 'rough.html'), 'utf8'), 'rough.html');
  const clear = core.audit(fs.readFileSync(path.join(__dirname, '..', 'examples', 'clear.html'), 'utf8'), 'clear.html');
  assert.ok(clear.score > rough.score, `${clear.score} should beat ${rough.score}`);
  assert.strictEqual(clear.findings, 0);
});

test('markdown report carries score and findings', () => {
  const md = core.toMarkdown(core.audit('<button>Submit</button>', 'x.html'));
  assert.ok(md.includes('/100'));
  assert.ok(md.includes('vague-action'));
});

test('empty strings are flagged, rules list is complete', () => {
  assert.ok(rules('   ', 'action').includes('empty-string'));
  assert.ok(core.RULES.length >= 20);
});
test('HTML extraction reads wrapped labels, single quotes and submit values', () => {
  const html = [
    '<button>',
    '  Click here',
    '</button>',
    "<input placeholder='Enter your email'>",
    '<input type="submit" value="Submit">',
    '<h2>Are you',
    'sure?</h2>',
  ].join('\n');
  const strings = core.extractStrings(html, 'x.html');
  const texts = strings.map(x => x.text);
  assert.ok(texts.includes('Click here'));
  assert.ok(texts.includes('Enter your email'));
  assert.ok(texts.includes('Submit'));
  assert.ok(texts.includes('Are you sure?'));
  assert.strictEqual(strings.find(x => x.text === 'Submit').kind, 'action');
  assert.strictEqual(strings.find(x => x.text === 'Click here').line, 1);
});
test('placeholder copy and shouting buttons are flagged', () => {
  assert.ok(rules('Lorem ipsum dolor sit amet', 'text').includes('placeholder-copy'));
  assert.ok(rules('TODO: write this', 'heading').includes('placeholder-copy'));
  assert.ok(rules('DELETE PROJECT', 'action').includes('all-caps'));
  assert.ok(!rules('Save changes', 'action').includes('all-caps'));
});
