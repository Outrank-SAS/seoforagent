import { z } from 'zod';
import { TOOLS, type ToolDefinition } from './tools';

const VALIDATED_KIND = 'paid';
const VALIDATED_METHOD = 'POST';
const SAME_ORIGIN = 'same-origin';
const MAX_NAME_DISTANCE = 2;

const routeKey = (method: string, path: string): string => `${method} ${path}`;

const PAID_ROUTES: Map<string, ToolDefinition> = new Map(
  TOOLS.filter((tool) => tool.kind === VALIDATED_KIND && tool.method === VALIDATED_METHOD && !tool.local && tool.pathArgs.length === 0).map((tool) => [
    routeKey(tool.method, tool.path({})),
    tool,
  ]),
);

const distance = (a: string, b: string): number => {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
};

const closest = (name: string, allowed: string[]): string | null => {
  const lower = name.toLowerCase();
  const near = allowed
    .map((option) => ({ option, score: option.startsWith(lower) || lower.startsWith(option) ? 1 : distance(lower, option) }))
    .filter((entry) => entry.score <= MAX_NAME_DISTANCE)
    .sort((a, b) => a.score - b.score);
  return near[0]?.option ?? null;
};

export interface RestProblem {
  message: string;
  details: Record<string, unknown>;
}

export const validateRestBody = (method: string, path: string, body: unknown): RestProblem | null => {
  const tool = PAID_ROUTES.get(routeKey(method, path));
  if (!tool || !body || typeof body !== 'object' || Array.isArray(body)) return null;
  const allowed = Object.keys(tool.input);
  const unknown = Object.keys(body).filter((name) => !allowed.includes(name));
  if (unknown.length > 0) {
    const hints = unknown.map((name) => {
      const match = closest(name, allowed);
      return match ? `"${name}" (did you mean "${match}"?)` : `"${name}"`;
    });
    return {
      message: `${tool.name} does not take ${hints.join(', ')}. Nothing was charged.`,
      details: { tool: tool.name, unknown_arguments: unknown, allowed_arguments: allowed },
    };
  }
  const parsed = z.object(tool.input).safeParse(body);
  if (parsed.success) return null;
  const issue = parsed.error.issues[0];
  const field = issue.path.join('.') || 'body';
  return {
    message: `${tool.name}: ${field} is not valid. ${issue.message}. Nothing was charged.`,
    details: { tool: tool.name, argument: field },
  };
};

export const isBrowserCall = (headers: Headers): boolean => headers.get('sec-fetch-site') === SAME_ORIGIN;

export const restProblemResponse = (problem: RestProblem): Response =>
  Response.json(
    {
      ok: false,
      error: { code: 'INVALID_REQUEST', message: problem.message, details: problem.details },
      agent_guidance: 'Fix the argument named in error.message and send the call again. The parameters of every tool are in the docs and in guide_get.',
    },
    { status: 400, headers: { 'Cache-Control': 'no-store' } },
  );
