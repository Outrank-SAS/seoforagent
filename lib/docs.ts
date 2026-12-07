import type { z } from 'zod';
import { MCP_URL, PUBLIC_API_BASE, SITE_URL } from './config';
import { BACKLINK_CREDIT_USD, FALLBACK_PLANS, LINK_EXAMPLE_DR, LINK_MIN_ALLOCATION_CREDITS, LINK_PRODUCTS, creditsToUsd, linkCredits, linkPriceUsd } from './pricing';
import { AGENT_RULES, ENVELOPE_FIELDS, JOB_GUIDE, MARKETS, NOT_COVERED, NOT_COVERED_NOTE, RECIPES, priceOf, type Recipe } from './guide';
import { AGENTS, KEY_PLACEHOLDER, setupPrompt } from './setup';
import { TOOL_EXAMPLES, type ToolExample } from './tool-examples';
import { AREA_LABELS, TOOL_BY_NAME, TOOLS, type ToolArea, type ToolArgs, type ToolDefinition } from './tools';

export interface ParamDoc {
  name: string;
  type: string;
  required: boolean;
  description: string;
}

type ZodLike = z.ZodType & { _zod: { def: Record<string, unknown> }; description?: string };

const typeOf = (schema: ZodLike): { type: string; optional: boolean; description: string } => {
  let current: ZodLike = schema;
  let optional = false;
  let description = schema.description ?? '';
  for (let depth = 0; depth < 5; depth += 1) {
    const def = current._zod.def;
    if (def.type === 'optional' || def.type === 'default' || def.type === 'nullable') {
      optional = true;
      current = def.innerType as ZodLike;
      description = description || current.description || '';
      continue;
    }
    break;
  }
  const def = current._zod.def;
  const kind = String(def.type);
  if (kind === 'array') {
    const inner = typeOf(def.element as ZodLike);
    return { type: `${inner.type}[]`, optional, description };
  }
  if (kind === 'enum') {
    const entries = Object.values((def.entries ?? {}) as Record<string, string>);
    return { type: entries.map((entry) => `"${entry}"`).join(' | '), optional, description };
  }
  return { type: kind === 'number' && (current as unknown as { isInt?: boolean }).isInt ? 'integer' : kind, optional, description };
};

export const toolParams = (tool: ToolDefinition): ParamDoc[] =>
  Object.entries(tool.input).map(([name, schema]) => {
    const info = typeOf(schema as unknown as ZodLike);
    return { name, type: info.type, required: !info.optional, description: info.description };
  });

export const KIND_LABELS: Record<ToolDefinition['kind'], string> = {
  read: 'Free read',
  write: 'Free write',
  paid: 'Paid',
  money: 'Moves money',
};

export const toolsByArea = (): [ToolArea, ToolDefinition[]][] => {
  const map = new Map<ToolArea, ToolDefinition[]>();
  for (const tool of TOOLS) map.set(tool.area, [...(map.get(tool.area) ?? []), tool]);
  return [...map.entries()];
};

export const LOCAL_ROUTE_LABEL = 'Answered by the MCP server and the CLI. Over REST, read /docs.md instead';

export const exampleOf = (tool: ToolDefinition): ToolExample | null => TOOL_EXAMPLES[tool.name] ?? null;

export const exampleCall = (tool: ToolDefinition, args: ToolArgs): string => `${tool.name} ${JSON.stringify(args)}`;

export const recipeMarkdown = (recipe: Recipe): string[] => {
  const lines: string[] = [`### ${recipe.title}`, '', `When: ${recipe.when} Expected spend: ${recipe.spend}.`, ''];
  recipe.steps.forEach((step, index) => {
    lines.push(`${index + 1}. ${step.text}`);
    if (step.tool) lines.push('', '   ```json', `   ${step.tool} ${JSON.stringify(step.args ?? {})}`, '   ```', '');
  });
  lines.push('', `Show the human: ${recipe.present}`, '');
  return lines;
};

export const guidePayload = (args: ToolArgs = {}): { data: Record<string, unknown>; guidance: string; ok: boolean } => {
  const toolName = typeof args.tool === 'string' ? args.tool.trim() : '';
  const recipeId = typeof args.recipe === 'string' ? args.recipe.trim() : '';
  if (toolName) {
    const tool = TOOL_BY_NAME.get(toolName);
    if (!tool) {
      return {
        ok: false,
        data: { unknown_tool: toolName, tools: TOOLS.map((entry) => entry.name) },
        guidance: 'No tool has that name. Pick one from tools and call guide_get again.',
      };
    }
    const example = exampleOf(tool);
    return {
      ok: true,
      data: {
        name: tool.name,
        title: tool.title,
        kind: KIND_LABELS[tool.kind],
        price: tool.price,
        route: tool.local ? LOCAL_ROUTE_LABEL : routeOf(tool),
        description: tool.description,
        parameters: toolParams(tool),
        returns: tool.returns ?? null,
        example: example ? { args: example.args, response: example.response, ...(example.note ? { note: example.note } : {}) } : null,
      },
      guidance: 'returns lists the fields under data in the response. The example is a real call with its rows cut to two. Paid tools also accept dry_run, max_cost_usd and fresh.',
    };
  }
  if (recipeId) {
    const recipe = RECIPES.find((entry) => entry.id === recipeId);
    if (!recipe) {
      return {
        ok: false,
        data: { unknown_recipe: recipeId, recipes: RECIPES.map((entry) => entry.id) },
        guidance: 'No recipe has that id. Pick one from recipes and call guide_get again.',
      };
    }
    return {
      ok: true,
      data: { id: recipe.id, title: recipe.title, when: recipe.when, spend: recipe.spend, steps: recipe.steps, present: recipe.present },
      guidance: 'Run the steps in order, replacing the example domains and phrases with the human own. Tell the human the expected spend first, and stop to ask before going over it.',
    };
  }
  return {
    ok: true,
    data: {
      rules: AGENT_RULES,
      jobs: JOB_GUIDE.map((group) => ({
        group: group.title,
        rows: group.rows.map((row) => ({ job: row.job, tool: row.tool, ...(row.how ? { how: row.how } : {}), price: priceOf(row.tool) })),
      })),
      recipes: RECIPES.map((recipe) => ({ id: recipe.id, title: recipe.title, when: recipe.when, spend: recipe.spend })),
      markets: MARKETS.map(([country, location_code, language_code]) => ({ country, location_code, language_code })),
      not_covered: NOT_COVERED,
    },
    guidance: 'Find the job in jobs and use its tool. Call guide_get with recipe for the exact calls of a multi-step job, or with tool for the parameters, returned fields and an example of one tool.',
  };
};

export const routeOf = (tool: ToolDefinition): string => {
  const sample: Record<string, string> = { project_id: ':project_id', page_id: ':page_id', result_id: ':result_id' };
  const off = tool.offMethod ? ` (${tool.offMethod.method} when ${tool.offMethod.arg} is false)` : '';
  return `${tool.method} ${tool.path(sample).replace(/%3A/g, ':')}${off}`;
};

export const BILLING_POINTS = [
  'Google Search Console tools are free: connect once with gsc_connect and every site of that Google account is readable. Results are cached for an hour; Google data is final about 2 to 3 days after the fact.',
  'Every price is in US dollars. Plans include a monthly amount of usage; one-time credit is spent after it and does not reset.',
  'A paid call is held at its upper estimate, then charged its actual cost. Data tools cost the provider price × 1.28, rounded up to $0.001 with a $0.001 minimum. AI checks, the AI visibility diagnosis and listicle tools have fixed prices.',
  'Every paid response carries cost.charged_usd, cost.included_left_usd and cost.credit_left_usd, plus a result_id you can re-read for free for 30 days with results_get. A free re-read of tool_ideas_find or keywords_opportunities with a new limit, source, relevance or product runs the tool again on the data already paid for: it takes 10 to 30 seconds and returns a new result_id.',
  'Every paid tool accepts dry_run (price only, free), max_cost_usd (refuse when the upper estimate of the call, the dry_run price, is above this amount) and fresh (skip the free 24-hour repeat). A dry run also returns free_repeat: true when the call would be free because the data was paid for in the last 24 hours, and max_cost_usd never refuses a call that would be free.',
  'In tool_ideas_find and keywords_opportunities, asking again within 24 hours with only limit, source, relevance or product changed is free: the data was already paid for.',
  'Per-call and daily spend limits are set by the human in the dashboard. A call over a limit returns OVER_SPEND_LIMIT and is not charged.',
  'Scheduled tracking (Growth and above) re-runs rank checks daily or weekly and AI visibility checks weekly. Each run is charged like the same manual call; tracking_get shows the estimate per run.',
  `Link buying: credit converts to Outrank backlink credits at $${BACKLINK_CREDIT_USD.toFixed(2)} each, ${LINK_MIN_ALLOCATION_CREDITS} credits ($${creditsToUsd(LINK_MIN_ALLOCATION_CREDITS)}) or more. Buying credits is two calls: backlinks_quote, then backlinks_allocate with the quote_id and the exact confirm_usd the human approved.`,
  `The credits pay for two products. A backlink is a contextual link to your page inside an article on a real site: DR × ${LINK_PRODUCTS.backlink.creditsPerDr} credits, so a DR ${LINK_EXAMPLE_DR} backlink is ${linkCredits('backlink', LINK_EXAMPLE_DR)} credits, $${linkPriceUsd('backlink', LINK_EXAMPLE_DR)}, at most ${LINK_PRODUCTS.backlink.maxLinksPerDay} a day. A listicle is your brand placed as an entry in a "best X" list article: DR × ${LINK_PRODUCTS.listicle.creditsPerDr} credits, so a DR ${LINK_EXAMPLE_DR} listicle is ${linkCredits('listicle', LINK_EXAMPLE_DR)} credits, $${linkPriceUsd('listicle', LINK_EXAMPLE_DR)}.`,
  'Each product has its own on/off switch and its own monthly credit budget, set with backlinks_buying_set. The minimum DR (30 to 70) and the target pages are shared, and a lost link is refunded in credits.',
];

export const ERROR_CODES: [string, string, string][] = [
  ['AUTH_MISSING', '401', 'No key was sent. Send the header Authorization: Bearer followed by the key.'],
  ['AUTH_INVALID_FORMAT', '401', 'The Authorization header is not Bearer followed by a key that starts with sfa_live_.'],
  ['AUTH_KEY_INVALID', '401', 'The key is unknown, revoked or expired. Ask the human for a new one from the dashboard.'],
  ['ACTIVATION_REQUIRED', '402', 'The key is not active, or the account has no plan or credit. Show the activation link.'],
  ['PLAN_REQUIRED', '402', 'The plan does not include this, or its limit is reached (projects, for example). error.message says which, and error.details.upgrade_url is the page to change plan.'],
  ['INSUFFICIENT_BALANCE', '402', 'Not enough usage or credit for this call. Show the top-up link from error.details, or get one with account_link.'],
  ['OVER_SPEND_LIMIT', '402', 'The call is over a per-call or daily limit the human set.'],
  ['OVER_MAX_COST', '400', 'The call would cost more than max_cost_usd. Nothing was charged.'],
  ['INVALID_REQUEST', '400', 'An argument is missing, unknown, of the wrong type or out of range. error.message names it and, for a mistyped name, the one that was probably meant.'],
  ['INVALID_ARGUMENT', '400', 'The same, when the MCP server or the CLI rejects the arguments before sending the call.'],
  ['NOT_FOUND', '404', 'Unknown or expired id.'],
  ['QUOTE_EXPIRED', '409', 'The backlink quote expired or was used. Quote again and ask again.'],
  ['QUOTE_MISMATCH', '409', 'confirm_usd does not match the quote total.'],
  ['RATE_LIMITED', '429', 'Too many requests. Wait for Retry-After.'],
  ['PROVIDER_UNAVAILABLE', '502 or 503', 'The data provider did not answer. Nothing was charged. Retry once in a minute.'],
  ['INTERNAL_ERROR', '500', 'Something failed on our side. Nothing was charged. Retry once, then tell the human.'],
];

export const ERROR_NOTE =
  'An error uses the same envelope with ok false, an HTTP status from the table, and agent_guidance that says what to do next. A failed call is never charged.';

export const ERROR_EXAMPLE = {
  ok: false,
  error: { code: 'INVALID_REQUEST', message: 'domain must be a domain like example.com.' },
  agent_guidance: 'Read the error.message: it describes the field that was wrong. Send the request again with corrected input.',
};

export const LIMIT_NOTE =
  'Over REST and the CLI every row is returned. An argument a tool does not have, a value of the wrong type or a number outside the range in its parameter table is refused with INVALID_REQUEST before anything runs. Inside the range, keywords_research rounds limit to 50, 150, 300 or 500, domain_competitors returns at least 5 rows, and domain_keywords, domain_pages, backlinks_profile, backlinks_gap and backlinks_list return at least 10: a smaller limit is raised to that minimum; the price follows the limit that is applied.';

export const ACCOUNT_ROUTES: [string, string][] = [
  ['GET /sfa/pricing', 'Plans, credit options, tool prices, the backlink credit rate and both link products. No key needed.'],
  ['POST /sfa/demo/domain', 'Body: domain. A free domain overview, 3 a day per visitor. No key needed.'],
  ['GET /sfa/shared/:token', 'The public copy of a result shared with results_share. No key needed.'],
  ['POST /sfa/activation/checkout', 'Body: key, kind (plan or credit), plan or amount_usd, return_origin, referral. Returns checkout_url. No key needed.'],
  ['GET /sfa/activation/status', 'Bearer: the pending key. Returns status: pending_payment, pending_owner_confirmation, active, expired or unknown.'],
  ['POST /sfa/auth/email-link', 'Body: email, return_origin. Always returns sent: true.'],
  ['POST /sfa/auth/exchange', 'Body: token. Returns purpose; a new key for a login, activated: true for a confirmation.'],
  ['GET /sfa/activity', 'Recent tool calls with their cost.'],
  ['PATCH /sfa/wallet', 'Change the per-call and daily spend limits.'],
  ['GET /sfa/keys, POST /sfa/keys, DELETE /sfa/keys/:id', 'List, create and revoke API keys.'],
];

export const CURL_EXAMPLES: { title: string; code: string }[] = [
  {
    title: 'Check the key',
    code: `curl ${PUBLIC_API_BASE}/sfa/whoami \\\n  -H "Authorization: Bearer $SEOFORAGENT_API_KEY"`,
  },
  {
    title: 'Price a keyword research call without running it',
    code: `curl -X POST ${PUBLIC_API_BASE}/sfa/keywords/research \\\n  -H "Authorization: Bearer $SEOFORAGENT_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"seeds":["ai video editor"],"limit":150,"dry_run":true}'`,
  },
  {
    title: 'Every site in Search Console, last 28 days against the 28 before',
    code: `curl "${PUBLIC_API_BASE}/sfa/gsc/overview?days=28" \\\n  -H "Authorization: Bearer $SEOFORAGENT_API_KEY"`,
  },
  {
    title: 'What moved on one site and what to do',
    code: `curl -X POST ${PUBLIC_API_BASE}/sfa/gsc/insights \\\n  -H "Authorization: Bearer $SEOFORAGENT_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"site":"example.com","days":28}'`,
  },
  {
    title: 'Ask four AI assistants about your brand',
    code: `curl -X POST ${PUBLIC_API_BASE}/sfa/ai/check \\\n  -H "Authorization: Bearer $SEOFORAGENT_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"prompts":["best ai video editor for youtube"],"brand":"Acme","max_cost_usd":0.5}'`,
  },
  {
    title: 'Find out why the brand is left out, and what to do',
    code: `curl -X POST ${PUBLIC_API_BASE}/sfa/ai/diagnose \\\n  -H "Authorization: Bearer $SEOFORAGENT_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"result_id":"'$RESULT_ID'","max_cost_usd":0.3}'`,
  },
  {
    title: 'Quote, then allocate backlink credit (after the human says yes)',
    code: `curl -X POST ${PUBLIC_API_BASE}/sfa/projects/$PROJECT_ID/backlinks/quote \\\n  -H "Authorization: Bearer $SEOFORAGENT_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"credits":160}'\n\ncurl -X POST ${PUBLIC_API_BASE}/sfa/projects/$PROJECT_ID/backlinks/allocate \\\n  -H "Authorization: Bearer $SEOFORAGENT_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -H "Idempotency-Key: sfa-allocate-$QUOTE_ID" \\\n  -d '{"quote_id":"'$QUOTE_ID'","confirm_usd":128}'`,
  },
];

const mdTable = (headers: string[], rows: string[][]): string =>
  [`| ${headers.join(' | ')} |`, `| ${headers.map(() => '---').join(' | ')} |`, ...rows.map((row) => `| ${row.map((cell) => cell.replace(/\|/g, '\\|')).join(' | ')} |`)].join('\n');

export const docsMarkdown = (): string => {
  const parts: string[] = [];
  parts.push('# SEOforAgent docs', '');
  parts.push(
    'SEOforAgent is the SEO tool for AI agents, by Outrank. Connect it to Claude, ChatGPT, Codex or Cursor over MCP and your agent gets keyword research, free tool ideas, a keyword plan for any site, live Google results, traffic, pages and backlinks of any domain, on-page checks, your own Google Search Console data, AI visibility checks across ChatGPT, Perplexity, Gemini and Claude, a listicle hunt, and backlinks and listicle placements bought through Outrank. Every call is priced in US dollars.',
    '',
  );
  parts.push('## Start here if you are an agent', '');
  AGENT_RULES.forEach((rule) => parts.push(`- ${rule}`));
  parts.push('', 'Over MCP, the free tool `guide_get` returns this page in pieces: the job table, one recipe, or one tool with its parameters, returned fields and an example.', '');
  parts.push('## Which tool for which job', '');
  for (const group of JOB_GUIDE) {
    parts.push(`### ${group.title}`, '');
    parts.push(mdTable(['To do this', 'Call', 'With', 'Price'], group.rows.map((row) => [row.job, `\`${row.tool}\``, row.how ?? '', priceOf(row.tool)])), '');
  }
  parts.push('## Recipes', '', 'Step-by-step calls for the jobs agents are asked for most. Replace the example domains and phrases with your own.', '');
  for (const recipe of RECIPES) parts.push(...recipeMarkdown(recipe));
  parts.push('## Countries and languages', '');
  parts.push(
    'Keyword, domain and search result data is per country and language. Pass `location_code` and `language_code` to any data tool; without them the project market or the United States in English is used. `locations_search` (free) finds the codes for any of the 94 countries covered.',
    '',
    mdTable(['Country', 'location_code', 'language_code'], MARKETS.map(([country, code, language]) => [country, String(code), `"${language}"`])),
    '',
  );
  parts.push('## Quickstart', '');
  parts.push(`1. Open ${SITE_URL}. An API key (\`sfa_live_...\`) is generated in your browser.`);
  parts.push('2. Click Activate, choose a plan or buy credit once, and pay on Stripe. The key works as soon as the payment is confirmed.');
  parts.push('3. Connect your agent with one of the snippets below, then paste the setup prompt.', '');
  parts.push(`MCP endpoint (Streamable HTTP, stateless): \`${MCP_URL}\` with \`Authorization: Bearer ${KEY_PLACEHOLDER}\`. Apps that support OAuth, such as ChatGPT and the Claude app, connect to \`${MCP_URL}\` without a key and ask you to sign in. Other apps that cannot set headers use \`${MCP_URL}/${KEY_PLACEHOLDER}\`.`, '');
  for (const agent of AGENTS) {
    parts.push(`### ${agent.label}`, '', agent.intro, '', `\`\`\`${agent.language === 'shell' ? 'sh' : agent.language}`, agent.snippet(KEY_PLACEHOLDER), '```', '');
    agent.steps.forEach((step, index) => parts.push(`${index + 1}. ${step}`));
    parts.push('');
  }
  parts.push('### Setup prompt', '', '```text', setupPrompt(), '```', '');
  parts.push('## How billing works', '');
  parts.push(
    mdTable(
      ['Plan', 'Price', 'Included each month', 'Projects'],
      FALLBACK_PLANS.map((plan) => [plan.name, `$${plan.priceUsd} a month`, `$${plan.includedUsd}`, String(plan.projects)]),
    ),
    '',
    'Credit only: one payment from $10 to $5,000, one project, no reset. Outrank customers on a paid plan: included, $10 of usage a month.',
    '',
  );
  BILLING_POINTS.forEach((point) => parts.push(`- ${point}`));
  parts.push('');
  parts.push('### Errors', '', ERROR_NOTE, '', mdTable(['Code', 'HTTP status', 'Meaning'], ERROR_CODES), '', 'Example:', '', '```json', JSON.stringify(ERROR_EXAMPLE, null, 2), '```', '');
  parts.push('## Response format', '', 'Every response is a JSON envelope with the same fields.', '');
  parts.push(mdTable(['Field', 'Meaning'], ENVELOPE_FIELDS.map(([field, meaning]) => [`\`${field}\``, meaning])), '');
  parts.push(LIMIT_NOTE, '');
  parts.push('## Tools', '', `${TOOLS.length} tools. For each one: what it does, its price, its route, the fields it returns under \`data\`, its parameters and, for data tools, a real example with the rows cut to two.`, '');
  for (const [area, tools] of toolsByArea()) {
    parts.push(`### ${AREA_LABELS[area]}`, '');
    for (const tool of tools) {
      parts.push(`#### \`${tool.name}\``, '', `${KIND_LABELS[tool.kind]}. Price: ${tool.price}. Route: ${tool.local ? LOCAL_ROUTE_LABEL : `\`${routeOf(tool)}\``}`, '', tool.description, '');
      if (tool.returns) parts.push(`Returns: ${tool.returns}`, '');
      const params = toolParams(tool);
      if (params.length > 0) {
        parts.push(mdTable(['Parameter', 'Type', 'Required', 'Description'], params.map((param) => [`\`${param.name}\``, `\`${param.type}\``, param.required ? 'yes' : 'no', param.description])), '');
      }
      const example = exampleOf(tool);
      if (example) {
        parts.push('Example call:', '', '```json', exampleCall(tool, example.args), '```', '', 'Example response:', '', '```json', JSON.stringify(example.response, null, 2), '```', '');
        if (example.note) parts.push(example.note, '');
      }
    }
  }
  parts.push('## Not covered', '');
  NOT_COVERED.forEach((item) => parts.push(`- ${item}`));
  parts.push('', NOT_COVERED_NOTE, '');
  parts.push('## REST API', '');
  parts.push(
    `Base URL: \`${PUBLIC_API_BASE}\`. Send the key as \`Authorization: Bearer <key>\`. Paid routes take \`dry_run\`, \`max_cost_usd\` and \`fresh\` in the JSON body. Every tool above maps to the route shown with it; GET routes take their parameters as query strings, with arrays comma-separated.`,
    '',
  );
  parts.push(mdTable(['Route', 'Purpose'], ACCOUNT_ROUTES.map(([route, purpose]) => [`\`${route}\``, purpose])), '');
  for (const example of CURL_EXAMPLES) parts.push(`### ${example.title}`, '', '```sh', example.code, '```', '');
  parts.push('## Open source', '', 'The client (this site, the MCP server, skills and plugin) is MIT licensed. The service, data and billing run on Outrank.', '');
  return parts.join('\n');
};
