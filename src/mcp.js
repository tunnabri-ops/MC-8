'use strict';
// Minimal MCP stdio server (newline-delimited JSON-RPC).
const readline = require('node:readline');
const core = require('./core');
const tools = [
  { name: 'mc8_check', description: 'Lint one UI string (button label, error, placeholder) and return findings with rewrites', inputSchema: { type: 'object', properties: { text: { type: 'string' }, kind: { type: 'string', enum: ['action', 'link', 'error', 'placeholder', 'label', 'heading', 'text'] } }, required: ['text'] } },
  { name: 'mc8_audit', description: 'Audit HTML, JSON string tables or plain text for microcopy problems; returns score and findings', inputSchema: { type: 'object', properties: { content: { type: 'string' }, filename: { type: 'string' } }, required: ['content'] } },
  { name: 'mc8_rules', description: 'List the microcopy rules MC-8 checks', inputSchema: { type: 'object', properties: {} } },
];
function call(name, a = {}) {
  if (name === 'mc8_check') return { text: a.text, findings: core.lintString(a.text, { kind: a.kind || 'action' }) };
  if (name === 'mc8_audit') return core.audit(a.content, a.filename || '');
  if (name === 'mc8_rules') return { rules: core.RULES };
  throw new Error(`Unknown tool: ${name}`);
}
const rl = readline.createInterface({ input: process.stdin });
rl.on('line', line => {
  if (!line.trim()) return;
  let msg; try { msg = JSON.parse(line); } catch { return; }
  const reply = result => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result }) + '\n');
  try {
    if (msg.method === 'initialize') reply({ protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'mc-8', version: '1.0.0' } });
    else if (msg.method === 'tools/list') reply({ tools });
    else if (msg.method === 'tools/call') reply({ content: [{ type: 'text', text: JSON.stringify(call(msg.params.name, msg.params.arguments), null, 2) }] });
    else if (msg.id != null) reply({});
  } catch (e) {
    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id, error: { code: -32000, message: String(e.message || e) } }) + '\n');
  }
});
