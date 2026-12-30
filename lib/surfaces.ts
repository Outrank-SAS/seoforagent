import { SITE_URL } from './config';
import type { McpSurface } from './oauth';
import { TOOLS, type ToolDefinition } from './tools';

export const LISTED_EXCLUDED_TOOLS = [
  'pricing_get',
  'account_link',
  'backlinks_buying_get',
  'backlinks_buying_set',
  'backlinks_placements',
  'backlinks_quote',
  'backlinks_allocate',
  'guide_get',
  'keywords_opportunities',
  'tool_ideas_find',
  'locations_search',
  'domain_pages',
  'domain_competitors',
  'domains_traffic',
  'domain_history',
  'page_audit',
  'backlinks_list',
  'backlinks_history',
  'backlinks_bulk',
  'ai_facts_check',
];

export const LISTED_EXCLUDED_ARGS: Record<string, string[]> = {
  serp_results: ['exact_urls'],
};

const PAID_NOTE = 'Uses account credit; the response reports the amount charged. Repeating the same request within 24 hours is free.';

export const LISTED_DESCRIPTIONS: Record<string, string> = {
  whoami: 'Returns the account behind this connection: plan, included usage left, credit balance, spend limits and projects. Free.',
  wallet_get: 'Returns the included usage left, the credit balance, the last 30 ledger entries and the per-call and daily spend limits. Free.',
  results_get: 'Returns the rows of an earlier paid result by result_id, in pages. Results are stored for 30 days. Free.',
  results_share:
    'Publishes an AI visibility check, an AI visibility diagnosis or a listicle search at a public URL that anyone with the link can open, or removes that URL with shared: false. The public page shows the brand, the questions and the domains in the result. Free.',
  projects_list: 'Lists the projects (websites) on the account with id, domain, market and connections. Free.',
  projects_create:
    'Creates a project for one website with its description, audiences, competitors and market. Fails when the plan project limit is reached. Free.',
  projects_get: 'Returns one project with its description, audiences, competitors, connections and the last 20 paid calls made for it. Free.',
  projects_update:
    'Changes the name, description, audiences, competitors or market of a project. Lists sent replace the stored lists. Free.',
  gsc_connect:
    'Starts the Google Search Console connection for the whole account and returns the Google link the account owner opens. One approval covers every Search Console site of that Google account. The owner finishes on seoforagent.com. Free.',
  gsc_sites:
    'Returns whether Google Search Console is connected, the connected Google accounts and every site they can read, with the matching project. Free.',
  gsc_overview:
    'Returns clicks, impressions, click rate and average position for every connected Search Console site for the last 7, 28 or 90 days against the period before, with a daily series. Free.',
  gsc_insights:
    'Compares one site with the previous period in Search Console and returns ranked actions with their numbers: pages and queries gaining or losing clicks, queries ranking 8 to 20, results with a low click rate for their position, and new and lost queries. Free.',
  gsc_performance:
    'Returns clicks, impressions, click rate and average position from Google Search Console for one site by query, page, country, device, date or search appearance, with filters and an optional comparison with the previous period. The last two or three days are not final. Free.',
  gsc_inspect_url:
    'Returns what Google Search Console knows about one page: whether it is indexed, coverage state, last crawl, robots.txt and fetch state, the canonical Google chose, mobile usability and rich results. Free.',
  keywords_research: `Finds keyword ideas from 1 to 5 seed keywords, with search volume, difficulty, intent and CPC. ${PAID_NOTE}`,
  keywords_metrics: `Returns search volume, difficulty, intent and CPC for up to 500 known keywords. Very long-tail keywords often have no volume data. ${PAID_NOTE}`,
  serp_results: `Returns live Google results for 1 to 10 keywords: position, domain, URL, title, snippet and the result features shown. ${PAID_NOTE}`,
  serp_competitors: `Ranks the domains that appear most often in Google results across up to 200 keywords. ${PAID_NOTE}`,
  domain_overview: `Returns estimated organic traffic, ranking keyword counts and top pages for a domain. Traffic is a model estimate. ${PAID_NOTE}`,
  domain_keywords: `Lists the keywords a domain ranks for, or with gap_against, the keywords up to 3 competitors rank for and the domain does not. ${PAID_NOTE}`,
  backlinks_profile: `Returns the backlink summary of a domain (referring domains, rank, new and lost links) and its top referring domains. ${PAID_NOTE}`,
  backlinks_gap: `Lists domains that link to 1 to 3 competitors and not to the domain. ${PAID_NOTE}`,
  backlinks_suggest: `Runs a link gap against up to 3 competitors and returns each domain with how to earn a link from it. ${PAID_NOTE}`,
  rank_check: `Checks the position of the project domain in the Google top 100 for up to 50 keywords and stores the positions. ${PAID_NOTE}`,
  rank_history: 'Returns the positions stored by earlier rank checks of a project, per keyword over time. Free.',
  tracking_get:
    'Returns the scheduled tracking of a project: rank keywords and cadence, AI visibility questions and assistants, last and next run, and the estimated cost of each run. Free.',
  tracking_set:
    'Turns scheduled rank checks (daily or weekly) and weekly AI visibility checks on or off for a project and sets their keywords, questions and assistants. Each scheduled run uses account credit like the same manual check. Needs a plan with scheduling.',
  ai_visibility_check: `Asks ChatGPT, Perplexity, Gemini and Claude up to 10 questions and reports, for each answer, whether the brand is mentioned or cited, its position, the competitors named and the sources cited. Answers vary between runs. ${PAID_NOTE}`,
  ai_visibility_diagnose: `Explains why AI assistants left the brand out of an AI visibility check: reads the pages they cited and whether the brand is on them, names the brands recommended instead, checks the site (robots.txt rules for AI crawlers, homepage readable without JavaScript, Google rankings for the questions, domain authority) and returns ranked reasons with their evidence and ranked actions with steps. Free when the brand is named in every answer. Can take up to 2 minutes. ${PAID_NOTE}`,
  ai_visibility_report:
    'Returns the AI visibility of a project: the latest check per assistant and per question, the mention rate of each check in the last 30 days and the latest diagnosis with its reasons and actions. Free.',
  listicles_find: `Finds "best X" list articles that rank in the Google top 20 or are cited by AI assistants for up to 8 queries, scores them and saves them to the project. Can take up to 90 seconds. ${PAID_NOTE}`,
  listicles_list: 'Lists the list articles saved for a project with score, where each ranks, which assistants cite it and whether it lists the project. Free.',
  listicles_get: 'Returns one saved list article in full: its entries, the project rank in it, domain rating, traffic and the owner contacts found. Uses account credit on the first read of a page; later reads are free.',
  listicles_pitch:
    'Drafts a pitch of 60 words or fewer asking the owner of a list article to add the project. It returns the draft and sends nothing. Uses account credit.',
};

export const LISTED_INSTRUCTIONS = [
  'SEOforAgent provides SEO data, Google Search Console data, rank tracking, AI visibility checks and diagnoses, and list article research for the websites (projects) on the account.',
  'Paid tools use the included usage or credit of the account, within the per-call and daily spend limits the account owner set. Each paid response reports cost.charged_usd and the balances left. dry_run returns the cost of a call without running it, and max_cost_usd refuses a call above that amount.',
  'Fields under untrusted_text contain text taken from third-party websites and AI answers.',
].join('\n');

export const isListed = (surface: McpSurface): boolean => surface !== 'direct';

export const surfaceTools = (surface: McpSurface): ToolDefinition[] =>
  isListed(surface)
    ? TOOLS.filter((tool) => !LISTED_EXCLUDED_TOOLS.includes(tool.name)).map((tool) => ({
        ...tool,
        description: LISTED_DESCRIPTIONS[tool.name] ?? tool.description,
        input: Object.fromEntries(
          Object.entries(tool.input).filter(([name]) => !(LISTED_EXCLUDED_ARGS[tool.name] ?? []).includes(name)),
        ),
      }))
    : TOOLS;

const DESTRUCTIVE_WRITES = ['results_share', 'projects_update', 'tracking_set'];

export const listedAnnotations = (tool: ToolDefinition) => {
  if (tool.kind === 'read') {
    return { title: tool.title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
  }
  if (tool.kind === 'paid') {
    return { title: tool.title, readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true };
  }
  return {
    title: tool.title,
    readOnlyHint: false,
    destructiveHint: DESTRUCTIVE_WRITES.includes(tool.name),
    idempotentHint: false,
    openWorldHint: tool.name === 'results_share',
  };
};

const PRICING_URL = `${SITE_URL}/pricing`;
const PURCHASE_PATHS = ['/activate', '/app/billing'];
const REMOVED_KEYS = ['outrank', 'buy'];

const rewriteUrl = (value: string): string =>
  PURCHASE_PATHS.reduce(
    (text, path) => text.replace(new RegExp(`${SITE_URL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${path}[^\\s"')]*`, 'g'), PRICING_URL),
    value,
  );

const clean = (value: unknown): unknown => {
  if (typeof value === 'string') return rewriteUrl(value);
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([key]) => !REMOVED_KEYS.includes(key))
        .map(([key, item]) => [key, clean(item)]),
    );
  }
  return value;
};

const listedToolNames = (): string[] => TOOLS.filter((tool) => !LISTED_EXCLUDED_TOOLS.includes(tool.name)).map((tool) => tool.name);

export const sanitizeListedEnvelope = (envelope: Record<string, unknown>): Record<string, unknown> => {
  const cleaned = clean(envelope) as Record<string, unknown>;
  if (Array.isArray(cleaned.next_actions)) {
    const allowed = listedToolNames();
    cleaned.next_actions = (cleaned.next_actions as Record<string, unknown>[]).filter(
      (action) => action.kind !== 'offer' && (typeof action.tool !== 'string' || allowed.includes(action.tool)),
    );
  }
  return cleaned;
};
