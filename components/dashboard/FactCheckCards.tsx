'use client';

import { useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { formatUsd } from '@/lib/format';
import { pick, pickArray, pickBool, pickNumber, pickString } from '@/lib/pick';
import { engineLabel, safeHttpUrl } from '@/lib/shared';
import { buttonPrimary, buttonSecondary } from '@/lib/styles';
import { Spinner } from '../ui';
import { useDashboard } from './context';
import { Card, Notice, relativeTime } from './widgets';

const MAX_FACTS = 20;
const FALSE_VERDICTS = ['wrong', 'outdated', 'confused'];
const VERDICT_LABELS: Record<string, string> = {
  wrong: 'Wrong',
  outdated: 'Outdated',
  confused: 'Another company',
  missing: 'Left out',
};
const SOURCE_NOTES: Record<string, string> = {
  no_source_cited: 'The assistant cited no page for this.',
  not_found_on_pages_read: 'None of the pages we could read says this.',
  cited_pages_not_readable: 'The cited pages could not be read.',
};

interface Claim {
  claim: string;
  verdict: string;
  answers: number;
  outOf: number;
  engines: string[];
  fact: string;
  factUrl: string;
  sourceStatus: string;
  sources: { url: string; own: boolean }[];
  sensitive: boolean;
  otherCompany: string;
}

const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []);

const readClaim = (row: Record<string, unknown>): Claim => ({
  claim: pickString(row, ['claim']),
  verdict: pickString(row, ['verdict']),
  answers: pickNumber(row, ['answers']) ?? 0,
  outOf: pickNumber(row, ['out_of']) ?? 0,
  engines: strings(pick(row, ['engines'])),
  fact: pickString(row, ['correct_fact.statement']),
  factUrl: pickString(row, ['correct_fact.url']),
  sourceStatus: pickString(row, ['source_status']),
  sources: pickArray(row, ['sources']).map((source) => ({ url: pickString(source, ['url']), own: pickBool(source, ['your_site']) ?? false })),
  sensitive: pickBool(row, ['sensitive']) ?? false,
  otherCompany: pickString(row, ['other_company']),
});

const PageLink = ({ url }: { url: string }) => {
  const href = safeHttpUrl(url);
  const label = url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  return href ? (
    <a href={href} target="_blank" rel="nofollow noopener noreferrer" className="font-medium break-words underline underline-offset-2">
      {label}
    </a>
  ) : (
    <span className="break-words">{label}</span>
  );
};

const Rate = ({ claim }: { claim: Claim }) => (
  <span className="text-sm text-muted">
    {claim.answers} of {claim.outOf} answers · {claim.engines.map(engineLabel).join(', ')}
  </span>
);

const ClaimItem = ({ claim }: { claim: Claim }) => (
  <li className="flex flex-col gap-1.5 py-4 first:pt-0 last:pb-0">
    <div className="flex flex-wrap items-center gap-2">
      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${claim.verdict === 'missing' ? 'bg-surface text-muted' : 'bg-danger-soft text-danger'}`}>
        {VERDICT_LABELS[claim.verdict] ?? claim.verdict}
      </span>
      <Rate claim={claim} />
    </div>
    <h3 className="font-semibold break-words">{claim.claim}</h3>
    {claim.sensitive ? <p className="text-sm font-medium text-danger">Sensitive: look at this one yourself before anyone is contacted.</p> : null}
    {claim.otherCompany ? (
      <p className="text-sm">
        <span className="text-muted">Mixed up with:</span> {claim.otherCompany}
      </p>
    ) : null}
    {claim.fact ? (
      <p className="text-sm">
        <span className="text-muted">Correct fact:</span> {claim.fact} {claim.factUrl ? <PageLink url={claim.factUrl} /> : null}
      </p>
    ) : null}
    {claim.sources.length > 0 ? (
      <p className="text-sm">
        <span className="text-muted">Likely source:</span>{' '}
        {claim.sources.map((source, index) => (
          <span key={source.url}>
            {index > 0 ? ', ' : ''}
            <PageLink url={source.url} />
            {source.own ? <span className="text-muted"> (your site)</span> : null}
          </span>
        ))}
      </p>
    ) : SOURCE_NOTES[claim.sourceStatus] ? (
      <p className="text-sm text-muted">{SOURCE_NOTES[claim.sourceStatus]}</p>
    ) : null}
  </li>
);

const More = ({ title, count, children }: { title: string; count: number; children: React.ReactNode }) =>
  count > 0 ? (
    <details className="group border-t border-line pt-4">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
        <span>
          {title} <span className="font-mono text-sm font-normal text-muted">{count}</span>
        </span>
        <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 shrink-0 text-faint transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 6l4 4 4-4" />
        </svg>
      </summary>
      {children}
    </details>
  ) : null;

const Results = ({ check }: { check: unknown }) => {
  const claims = pickArray(check, ['claims']).map(readClaim);
  const toFix = claims.filter((claim) => FALSE_VERDICTS.includes(claim.verdict) || claim.verdict === 'missing');
  const open = claims.filter((claim) => claim.verdict === 'not_confirmed');
  const sameName = claims.filter((claim) => claim.verdict === 'same_name');
  const correct = claims.filter((claim) => claim.verdict === 'correct');
  const actions = pickArray(check, ['actions']);
  const facts = pickArray(check, ['facts']);
  const limits = strings(pick(check, ['limits']));
  const time = relativeTime(pickString(check, ['checked_at']));
  return (
    <>
      <div className="flex flex-col gap-1">
        <p>{pickString(check, ['verdict'])}</p>
        {time.label ? (
          <p className="text-sm text-muted">
            Checked <time title={time.exact}>{time.label}</time>
          </p>
        ) : null}
      </div>
      {toFix.length > 0 ? (
        <ul className="flex flex-col divide-y divide-line border-t border-line pt-4">
          {toFix.map((claim, index) => (
            <ClaimItem key={index} claim={claim} />
          ))}
        </ul>
      ) : null}
      <More title="What to do, in order" count={actions.length}>
        <ol className="flex flex-col divide-y divide-line">
          {actions.map((action, index) => (
            <li key={index} className="flex flex-col gap-1.5 py-4 text-sm">
              <h3 className="text-base font-semibold">
                {index + 1}. {pickString(action, ['title'])}
              </h3>
              <p className="text-muted">{pickString(action, ['why'])}</p>
              <ul className="flex list-disc flex-col gap-1.5 pl-5">
                {strings(pick(action, ['steps'])).map((step, stepIndex) => (
                  <li key={stepIndex} className="break-words">
                    {step}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </More>
      <More title="Is this true? Your site does not say" count={open.length}>
        <ul className="flex flex-col gap-3 text-sm">
          {open.map((claim, index) => (
            <li key={index} className="flex flex-col">
              <span className="break-words">{claim.claim}</span>
              <Rate claim={claim} />
            </li>
          ))}
        </ul>
      </More>
      <More title="Others that share your name" count={sameName.length}>
        <ul className="flex flex-col gap-3 text-sm">
          {sameName.map((claim, index) => (
            <li key={index} className="flex flex-col">
              <span className="break-words">{claim.otherCompany || claim.claim}</span>
              <Rate claim={claim} />
            </li>
          ))}
        </ul>
      </More>
      <More title="What they get right" count={correct.length}>
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm">
          {correct.map((claim, index) => (
            <li key={index} className="break-words">
              {claim.claim}
            </li>
          ))}
        </ul>
      </More>
      <More title="Facts used for this check" count={facts.length}>
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm">
          {facts.map((fact, index) => (
            <li key={index} className="break-words">
              {pickString(fact, ['statement'])} {pickString(fact, ['url']) ? <PageLink url={pickString(fact, ['url'])} /> : <span className="text-muted">(from you)</span>}
            </li>
          ))}
        </ul>
      </More>
      <More title="Limits of this check" count={limits.length}>
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm text-muted">
          {limits.map((limit, index) => (
            <li key={index}>{limit}</li>
          ))}
        </ul>
      </More>
    </>
  );
};

export const FactCheckCards = ({ projectId, data, onDone }: { projectId: string; data: unknown; onDone: () => void }) => {
  const { apiKey, refreshWhoami } = useDashboard();
  const [facts, setFacts] = useState('');
  const [run, setRun] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });
  const price = pickNumber(data, ['facts_check_price_usd']);
  if (price === undefined) return null;
  const raw = pick(data, ['facts_check']);
  const check = raw && typeof raw === 'object' ? raw : null;

  const start = async () => {
    if (run.busy) return;
    setRun({ busy: true, error: null });
    const statements = facts
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, MAX_FACTS);
    const { envelope } = await api('/sfa/ai/facts', {
      method: 'POST',
      key: apiKey,
      body: { project_id: projectId, ...(statements.length > 0 ? { facts: statements } : {}), ...(check ? { fresh: true } : {}) },
    });
    setRun({ busy: false, error: envelope.ok ? null : errorMessage(envelope) });
    onDone();
    if (envelope.ok) void refreshWhoami();
  };

  return (
    <Card title="What AI gets wrong about you">
      {check ? <Results check={check} /> : <p className="text-muted">This asks ChatGPT, Gemini and Google AI Mode about your brand, compares each claim with your site, and finds the page a wrong claim comes from.</p>}
      <div className={`flex flex-col gap-3 ${check ? 'border-t border-line pt-4' : ''}`}>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">Facts you confirm, one per line (optional)</span>
          <textarea
            value={facts}
            onChange={(event) => setFacts(event.target.value)}
            rows={3}
            disabled={run.busy}
            placeholder="The Pro plan costs $49 a month"
            className="rounded-xl border border-line bg-white px-3 py-2 text-base sm:text-sm"
          />
          <span className="text-muted">They win over what your site says.</span>
        </label>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <button type="button" className={check ? buttonSecondary : buttonPrimary} onClick={start} disabled={run.busy}>
            {run.busy ? <Spinner /> : null}
            {check ? 'Check again' : 'Check the facts'} · {formatUsd(price)}
          </button>
          <p role="status" className="text-sm text-muted">
            {run.busy ? 'Asking the assistants and reading the pages. This takes 2 to 4 minutes.' : 'Charged to your account credit.'}
          </p>
        </div>
        {run.error ? <Notice tone="danger">{run.error}</Notice> : null}
      </div>
    </Card>
  );
};
