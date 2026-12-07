import type { Metadata } from 'next';
import Link from 'next/link';
import { CopyButton } from '@/components/CopyButton';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { CodeBlock } from '@/components/ui';
import { MCP_URL, PUBLIC_API_BASE, SITE_URL } from '@/lib/config';
import {
  ACCOUNT_ROUTES,
  BILLING_POINTS,
  CURL_EXAMPLES,
  ERROR_CODES,
  ERROR_EXAMPLE,
  ERROR_NOTE,
  LIMIT_NOTE,
  KIND_LABELS,
  LOCAL_ROUTE_LABEL,
  docsMarkdown,
  exampleCall,
  exampleOf,
  routeOf,
  toolParams,
  toolsByArea,
} from '@/lib/docs';
import { AGENT_RULES, ENVELOPE_FIELDS, JOB_GUIDE, MARKETS, NOT_COVERED, NOT_COVERED_NOTE, RECIPES, priceOf, recipeCall } from '@/lib/guide';
import { FALLBACK_PLANS } from '@/lib/pricing';
import { AGENTS, KEY_PLACEHOLDER, setupPrompt } from '@/lib/setup';
import { AREA_LABELS, TOOLS } from '@/lib/tools';

export const metadata: Metadata = {
  title: 'Docs',
  description: `Connect SEOforAgent to Claude Code, Codex, Cursor, the Claude app or ChatGPT, find the right tool for each SEO job, follow step-by-step recipes, and see all ${TOOLS.length} tools with their parameters, returned fields and examples.`,
  alternates: { canonical: '/docs', types: { 'text/markdown': '/docs.md' } },
};

const NAV = [
  { id: 'quickstart', label: 'Quickstart' },
  { id: 'guide', label: 'Which tool for which job' },
  { id: 'recipes', label: 'Recipes' },
  { id: 'billing', label: 'How billing works' },
  { id: 'errors', label: 'Errors' },
  { id: 'responses', label: 'Response format' },
  { id: 'markets', label: 'Countries and languages' },
  { id: 'tools', label: 'Tools' },
  { id: 'not-covered', label: 'Not covered' },
  { id: 'rest', label: 'REST API' },
];

const KIND_STYLES: Record<string, string> = {
  read: 'bg-surface text-muted',
  write: 'bg-surface text-muted',
  paid: 'bg-accent-soft text-accent-hover',
  money: 'bg-danger-soft text-danger',
};

const DocsPage = () => (
  <>
    <SiteHeader />
    <div className="mx-auto grid max-w-6xl gap-10 px-4 pt-10 sm:px-6 lg:grid-cols-[220px_1fr]">
      <aside className="lg:sticky lg:top-20 lg:self-start">
        <nav aria-label="Docs" className="flex flex-col gap-0.5 text-sm">
          <p className="px-3 pb-2 text-xs font-medium text-faint">On this page</p>
          {NAV.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className="inline-flex min-h-11 items-center rounded-lg px-3 text-muted transition-colors hover:bg-surface hover:text-ink lg:min-h-9"
            >
              {item.label}
            </a>
          ))}
          <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4">
            <p className="px-3 text-xs font-medium text-faint">For agents</p>
            <CopyButton text={docsMarkdown()} label="Copy as Markdown" className="w-full" />
            <div className="flex items-center gap-1 px-1 font-mono text-xs">
              <a href="/docs.md" className="inline-flex min-h-9 items-center rounded-md px-2 text-muted hover:bg-surface hover:text-ink">
                docs.md
              </a>
              <span aria-hidden="true" className="text-line">
                /
              </span>
              <a href="/llms.txt" className="inline-flex min-h-9 items-center rounded-md px-2 text-muted hover:bg-surface hover:text-ink">
                llms.txt
              </a>
            </div>
          </div>
        </nav>
      </aside>

      <main id="main" className="prose-docs min-w-0">
        <h1 className="text-4xl font-semibold tracking-tight">Docs</h1>
        <p className="text-lg">
          SEOforAgent gives your AI agent keyword research, free tool ideas, a keyword plan for any site, live Google results, the traffic, pages and backlinks of any
          domain, on-page checks, your own Search Console data, AI visibility checks, a listicle hunt, and backlinks and listicle placements bought through Outrank, over MCP
          or REST. Every call is priced in US dollars.
        </p>

        <h2 id="quickstart">Quickstart</h2>
        <ol>
          <li>
            Open <Link href="/">{SITE_URL.replace('https://', '')}</Link>. An API key starting with <code>sfa_live_</code> is generated in your browser.
          </li>
          <li>Click Activate, choose a plan or buy credit once, and pay on Stripe. The key works as soon as the payment is confirmed.</li>
          <li>Connect your agent with one of the snippets below, then paste the setup prompt.</li>
        </ol>
        <p>
          MCP endpoint (Streamable HTTP, stateless): <code>{MCP_URL}</code> with the header <code>Authorization: Bearer {KEY_PLACEHOLDER}</code>. Apps that cannot set headers
          use <code>{`${MCP_URL}/${KEY_PLACEHOLDER}`}</code>, which works the same way. Keep that URL private: it contains the key.
        </p>
        {AGENTS.map((agent) => (
          <section key={agent.id} aria-labelledby={`agent-${agent.id}`}>
            <h3 id={`agent-${agent.id}`}>{agent.label}</h3>
            <p>{agent.intro}</p>
            <div className="not-prose my-3">
              <CodeBlock code={agent.snippet(KEY_PLACEHOLDER)} label={`${agent.label} config`} dark />
            </div>
            <ol>
              {agent.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </section>
        ))}
        <h3 id="setup-prompt">Setup prompt</h3>
        <p>
          Also at <a href="/setup.md">/setup.md</a>.
        </p>
        <div className="my-3">
          <CodeBlock code={setupPrompt()} label="Setup prompt" />
        </div>

        <h2 id="guide">Which tool for which job</h2>
        <p>
          Find the job, call the tool. Over MCP, the free tool <a href="#tool-guide_get">guide_get</a> returns this table, any recipe, or one tool with its parameters, returned
          fields and an example, so an agent never has to leave the session to read the docs.
        </p>
        <ul>
          {AGENT_RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
        {JOB_GUIDE.map((group) => (
          <section key={group.title}>
            <h3>{group.title}</h3>
            <div className="my-3 overflow-x-auto rounded-xl border border-line">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <caption className="sr-only">{group.title}</caption>
                <thead className="bg-surface">
                  <tr>
                    <th scope="col" className="p-3">
                      To do this
                    </th>
                    <th scope="col" className="p-3">
                      Call
                    </th>
                    <th scope="col" className="p-3">
                      With
                    </th>
                    <th scope="col" className="p-3">
                      Price
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {group.rows.map((row) => (
                    <tr key={`${row.job}-${row.tool}`} className="border-t border-line">
                      <td className="p-3 align-top text-ink">{row.job}</td>
                      <td className="p-3 align-top font-mono text-xs">
                        <a href={`#tool-${row.tool}`}>{row.tool}</a>
                      </td>
                      <td className="p-3 align-top font-mono text-xs text-muted">{row.how ?? ''}</td>
                      <td className="p-3 align-top text-muted">{priceOf(row.tool)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}

        <h2 id="recipes">Recipes</h2>
        <p>Step-by-step calls for the jobs agents are asked for most. Replace the example domains and phrases with your own.</p>
        {RECIPES.map((recipe) => (
          <section key={recipe.id} id={`recipe-${recipe.id}`} className="scroll-mt-20">
            <h3>{recipe.title}</h3>
            <p>
              <span className="font-semibold text-ink">When:</span> {recipe.when} <span className="font-semibold text-ink">Expected spend:</span> {recipe.spend}.
            </p>
            <ol>
              {recipe.steps.map((step) => {
                const call = recipeCall(step);
                return (
                  <li key={step.text}>
                    {step.text}
                    {call ? (
                      <div className="not-prose my-2">
                        <CodeBlock code={call} label="Call" dark />
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ol>
            <p>
              <span className="font-semibold text-ink">Show the human:</span> {recipe.present}
            </p>
          </section>
        ))}

        <h2 id="billing">How billing works</h2>
        <div className="my-4 overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[480px] border-collapse text-left text-sm">
            <caption className="sr-only">Plans</caption>
            <thead className="bg-surface">
              <tr>
                <th scope="col" className="p-3">
                  Plan
                </th>
                <th scope="col" className="p-3">
                  Price
                </th>
                <th scope="col" className="p-3">
                  Included each month
                </th>
                <th scope="col" className="p-3">
                  Projects
                </th>
              </tr>
            </thead>
            <tbody>
              {FALLBACK_PLANS.map((plan) => (
                <tr key={plan.id} className="border-t border-line">
                  <th scope="row" className="p-3 font-medium">
                    {plan.name}
                  </th>
                  <td className="p-3 font-mono">${plan.priceUsd} a month</td>
                  <td className="p-3 font-mono">${plan.includedUsd.toLocaleString('en-US')}</td>
                  <td className="p-3">{plan.projects}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Credit only: one payment from $10 to $5,000, one project, no reset. Outrank customers on a paid plan: included, with $10 of usage a month. Full list on the{' '}
          <Link href="/pricing">pricing page</Link>.
        </p>
        <ul>
          {BILLING_POINTS.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>

        <h3 id="errors">Errors</h3>
        <p>{ERROR_NOTE}</p>
        <div className="my-3 overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[480px] border-collapse text-left text-sm">
            <caption className="sr-only">Error codes</caption>
            <tbody>
              {ERROR_CODES.map(([code, status, meaning]) => (
                <tr key={code} className="border-t border-line first:border-t-0">
                  <th scope="row" className="p-3 font-mono font-medium">
                    {code}
                  </th>
                  <td className="whitespace-nowrap p-3 font-mono text-muted">{status}</td>
                  <td className="p-3 text-muted">{meaning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <CodeBlock code={JSON.stringify(ERROR_EXAMPLE, null, 2)} label="Error response" dark />

        <h2 id="responses">Response format</h2>
        <p>
          Every response is a JSON envelope with the same fields. Over MCP, long lists are trimmed in the text and the full envelope is in <code>structuredContent</code>.
        </p>
        <div className="my-3 overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[480px] border-collapse text-left text-sm">
            <caption className="sr-only">Response fields</caption>
            <tbody>
              {ENVELOPE_FIELDS.map(([field, meaning]) => (
                <tr key={field} className="border-t border-line first:border-t-0">
                  <th scope="row" className="p-3 align-top font-mono font-medium">
                    {field}
                  </th>
                  <td className="p-3 text-muted">{meaning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>{LIMIT_NOTE}</p>

        <h2 id="markets">Countries and languages</h2>
        <p>
          Keyword, domain and search result data is per country and language. Pass <code>location_code</code> and <code>language_code</code> to any data tool; without them
          the project market or the United States in English is used. <a href="#tool-locations_search">locations_search</a> (free) finds the codes for any of the 94 countries
          covered.
        </p>
        <div className="my-3 overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[420px] border-collapse text-left text-sm">
            <caption className="sr-only">Common markets</caption>
            <thead className="bg-surface">
              <tr>
                <th scope="col" className="p-3">
                  Country
                </th>
                <th scope="col" className="p-3">
                  location_code
                </th>
                <th scope="col" className="p-3">
                  language_code
                </th>
              </tr>
            </thead>
            <tbody>
              {MARKETS.map(([country, code, language]) => (
                <tr key={country} className="border-t border-line">
                  <th scope="row" className="p-3 font-medium">
                    {country}
                  </th>
                  <td className="p-3 font-mono">{code}</td>
                  <td className="p-3 font-mono">{language}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 id="tools">Tools</h2>
        <p>
          {TOOLS.length} tools. For each one: what it does, its price, its route, the fields it returns under <code>data</code>, its parameters and, for data tools, a real
          example with the rows cut to two.
        </p>
        {toolsByArea().map(([area, tools]) => (
          <section key={area} aria-labelledby={`area-${area}`}>
            <h3 id={`area-${area}`}>{AREA_LABELS[area]}</h3>
            <div className="flex flex-col gap-4">
              {tools.map((tool) => {
                const params = toolParams(tool);
                const example = exampleOf(tool);
                return (
                  <article key={tool.name} id={`tool-${tool.name}`} className="scroll-mt-20 rounded-xl border border-line p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-mono text-base font-semibold text-ink">{tool.name}</h4>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${KIND_STYLES[tool.kind]}`}>{KIND_LABELS[tool.kind]}</span>
                      <span className="font-mono text-xs break-all text-muted">{tool.local ? LOCAL_ROUTE_LABEL : routeOf(tool)}</span>
                    </div>
                    <p className="text-sm">{tool.description}</p>
                    <p className="text-sm">
                      <span className="font-semibold text-ink">Price:</span> {tool.price}
                    </p>
                    {tool.returns ? (
                      <p className="text-sm">
                        <span className="font-semibold text-ink">Returns:</span> {tool.returns.replace(/`/g, '')}
                      </p>
                    ) : null}
                    {params.length > 0 ? (
                      <details className="mt-2">
                        <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-medium text-ink">Parameters ({params.length})</summary>
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[520px] border-collapse text-left text-sm">
                            <caption className="sr-only">{tool.name} parameters</caption>
                            <tbody>
                              {params.map((param) => (
                                <tr key={param.name} className="border-t border-line">
                                  <th scope="row" className="py-2 pr-3 align-top font-mono font-medium">
                                    {param.name}
                                    {param.required ? <span className="ml-1 text-danger">required</span> : null}
                                  </th>
                                  <td className="py-2 pr-3 align-top font-mono text-xs text-muted">{param.type}</td>
                                  <td className="py-2 align-top text-muted">{param.description}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </details>
                    ) : null}
                    {example ? (
                      <details className="mt-1">
                        <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-medium text-ink">Example call and response</summary>
                        <div className="flex flex-col gap-2">
                          <CodeBlock code={exampleCall(tool, example.args)} label="Call" dark />
                          <CodeBlock code={JSON.stringify(example.response, null, 2)} label="Response" dark />
                          {example.note ? <p className="text-sm">{example.note}</p> : null}
                        </div>
                      </details>
                    ) : null}
                  </article>
                );
              })}
            </div>
          </section>
        ))}

        <h2 id="not-covered">Not covered</h2>
        <ul>
          {NOT_COVERED.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p>{NOT_COVERED_NOTE}</p>

        <h2 id="rest">REST API</h2>
        <p>
          Base URL: <code>{PUBLIC_API_BASE}</code>. Send the key as <code>Authorization: Bearer &lt;key&gt;</code>. Paid routes take <code>dry_run</code>,{' '}
          <code>max_cost_usd</code> and <code>fresh</code> in the JSON body. Every tool above maps to the route shown with it. GET routes take parameters as query strings,
          arrays comma-separated. Money routes need an <code>Idempotency-Key</code> header.
        </p>
        <div className="my-3 overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[560px] border-collapse text-left text-sm">
            <caption className="sr-only">Account and activation routes</caption>
            <tbody>
              {ACCOUNT_ROUTES.map(([route, purpose]) => (
                <tr key={route} className="border-t border-line first:border-t-0">
                  <th scope="row" className="p-3 font-mono text-xs font-medium">
                    {route}
                  </th>
                  <td className="p-3 text-muted">{purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {CURL_EXAMPLES.map((example) => (
          <section key={example.title}>
            <h3>{example.title}</h3>
            <CodeBlock code={example.code} label="Command" dark />
          </section>
        ))}

        <h2 id="open-source">Open source</h2>
        <p>The client (this site, the MCP server, the skills and the plugin) is MIT licensed. The service, data and billing run on Outrank.</p>
      </main>
    </div>
    <SiteFooter />
  </>
);

export default DocsPage;
