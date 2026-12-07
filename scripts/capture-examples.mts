import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { callBackend } from '../lib/backend';
import { buildRequest, TOOL_BY_NAME, type ToolArgs } from '../lib/tools';

const OUTPUT = fileURLToPath(new URL('../lib/tool-examples.json', import.meta.url));
const KEY = process.env.SEOFORAGENT_API_KEY ?? '';
const FRESH = process.env.CAPTURE_FRESH === '1';
const LIST_ITEMS = 2;
const TEXT_CHARS = 140;
const NOTE = `A real response. Lists are cut to ${LIST_ITEMS} items and long text is shortened; the wallet numbers are placeholders.`;

const CALLS: [string, ToolArgs][] = [
  ['keywords_research', { seeds: ['invoice generator'], limit: 50, max_difficulty: 45 }],
  ['keywords_opportunities', { domain: 'freshbooks.com', seeds: ['invoicing software', 'expense tracking'], competitors: ['waveapps.com'], limit: 8 }],
  ['tool_ideas_find', { topics: ['invoice'], competitors: ['freshbooks.com'], limit: 6, verify: 2 }],
  ['keywords_metrics', { keywords: ['invoice generator', 'receipt maker'] }],
  ['serp_results', { keywords: ['invoice maker free'], ai_overview: true, exact_urls: true }],
  ['serp_competitors', { keywords: ['invoice generator', 'invoice template'] }],
  ['locations_search', { q: 'germany' }],
  ['domain_overview', { domain: 'freshbooks.com' }],
  ['domain_keywords', { domain: 'freshbooks.com', limit: 10, min_position: 4, max_position: 20, sort: 'volume' }],
  ['domain_pages', { domain: 'freshbooks.com', limit: 10 }],
  ['domain_competitors', { domain: 'freshbooks.com', limit: 10 }],
  ['domains_traffic', { domains: ['freshbooks.com', 'waveapps.com', 'invoicely.com'] }],
  ['domain_history', { domain: 'freshbooks.com', months: 6 }],
  ['page_audit', { urls: ['https://www.freshbooks.com/invoice-templates/word'] }],
  ['backlinks_profile', { domain: 'invoicely.com', limit: 10 }],
  ['backlinks_gap', { domain: 'invoicely.com', competitors: ['waveapps.com'], limit: 8 }],
  ['backlinks_list', { target: 'invoicely.com', limit: 10 }],
  ['backlinks_history', { domain: 'invoicely.com', months: 6 }],
  ['backlinks_bulk', { targets: ['freshbooks.com', 'waveapps.com'] }],
];

const trim = (value: unknown): unknown => {
  if (typeof value === 'string') return value.length > TEXT_CHARS ? `${value.slice(0, TEXT_CHARS)}…` : value;
  if (Array.isArray(value)) return value.slice(0, LIST_ITEMS).map(trim);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, entry]) => [key, trim(entry)]));
  }
  return value;
};

const neutral = (envelope: Record<string, unknown>): Record<string, unknown> => {
  const cost = envelope.cost as Record<string, unknown> | undefined;
  return {
    ...envelope,
    ...(cost ? { cost: { ...cost, included_left_usd: 8.5, credit_left_usd: 0 } } : {}),
    ...(typeof envelope.result_id === 'string' ? { result_id: 'res_example' } : {}),
  };
};

const main = async () => {
  if (!KEY) throw new Error('Set SEOFORAGENT_API_KEY.');
  const only = process.argv.slice(2);
  const saved = JSON.parse(readFileSync(OUTPUT, 'utf8')) as Record<string, unknown>;
  for (const [name, args] of CALLS) {
    if (only.length && !only.includes(name)) continue;
    const tool = TOOL_BY_NAME.get(name);
    if (!tool) throw new Error(`Unknown tool ${name}`);
    const request = buildRequest(tool, FRESH ? { ...args, fresh: true } : args);
    const response = await callBackend({
      method: request.method,
      path: request.path,
      query: request.query,
      body: request.body,
      key: KEY,
    });
    const envelope = JSON.parse(response.text) as Record<string, unknown>;
    const cost = envelope.cost as { charged_usd?: number; free_repeat?: boolean } | undefined;
    if (envelope.ok !== true) {
      console.log(`${name}: failed ${response.status} ${response.text.slice(0, 300)}`);
      continue;
    }
    if (cost?.free_repeat && saved[name]) {
      console.log(`${name}: free repeat, kept the saved example`);
      continue;
    }
    saved[name] = { args, response: neutral(trim(envelope) as Record<string, unknown>), note: NOTE };
    console.log(`${name}: ok, charged $${cost?.charged_usd ?? 0}, ${response.text.length} bytes`);
  }
  writeFileSync(OUTPUT, `${JSON.stringify(saved, null, 2)}\n`);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
