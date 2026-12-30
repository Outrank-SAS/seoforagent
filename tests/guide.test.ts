import { describe, expect, it } from 'vitest';
import { docsMarkdown, guidePayload } from '@/lib/docs';
import { JOB_GUIDE, RECIPES } from '@/lib/guide';
import { runTool } from '@/lib/mcp';
import { LISTED_EXCLUDED_TOOLS, surfaceTools } from '@/lib/surfaces';
import { TOOL_EXAMPLES } from '@/lib/tool-examples';
import { TOOLS, TOOL_BY_NAME } from '@/lib/tools';

const NEW_TOOLS = [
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

describe('docs for agents', () => {
  it('says what every tool returns', () => {
    for (const tool of TOOLS) expect(tool.returns, tool.name).toBeTruthy();
  });

  it('only sends agents to tools and parameters that exist', () => {
    const calls = [
      ...JOB_GUIDE.flatMap((group) => group.rows.map((row) => ({ tool: row.tool, args: {} as Record<string, unknown> }))),
      ...RECIPES.flatMap((recipe) => recipe.steps.filter((step) => step.tool).map((step) => ({ tool: step.tool as string, args: step.args ?? {} }))),
    ];
    for (const call of calls) {
      const tool = TOOL_BY_NAME.get(call.tool);
      expect(tool, call.tool).toBeDefined();
      for (const key of Object.keys(call.args)) expect(Object.keys(tool!.input), `${call.tool}.${key}`).toContain(key);
    }
  });

  it('mentions a parameter in the job table only when the tool has it', () => {
    for (const row of JOB_GUIDE.flatMap((group) => group.rows)) {
      const named = [...(row.how ?? '').matchAll(/([a-z_]+): /g)].map((match) => match[1]);
      for (const key of named) expect(Object.keys(TOOL_BY_NAME.get(row.tool)!.input), `${row.tool}.${key}`).toContain(key);
    }
  });

  it('has examples only for real tools, with arguments the tool accepts', () => {
    for (const [name, example] of Object.entries(TOOL_EXAMPLES)) {
      const tool = TOOL_BY_NAME.get(name);
      expect(tool, name).toBeDefined();
      for (const key of Object.keys(example.args)) expect(Object.keys(tool!.input), `${name}.${key}`).toContain(key);
      expect(example.response.ok).toBe(true);
    }
  });

  it('puts the job table, the recipes and what each tool returns in docs.md', () => {
    const markdown = docsMarkdown();
    expect(markdown).toContain('## Which tool for which job');
    expect(markdown).toContain('## Recipes');
    expect(markdown).toContain('## Not covered');
    for (const recipe of RECIPES) expect(markdown).toContain(`### ${recipe.title}`);
    for (const tool of TOOLS) expect(markdown).toContain(`#### \`${tool.name}\``);
    expect(markdown.match(/^Returns: /gm)?.length).toBe(TOOLS.length);
  });
});

describe('guide_get', () => {
  it('returns the job table and the recipe list with no arguments', () => {
    const { ok, data } = guidePayload();
    expect(ok).toBe(true);
    expect((data.jobs as unknown[]).length).toBe(JOB_GUIDE.length);
    expect((data.recipes as { id: string }[]).map((recipe) => recipe.id)).toEqual(RECIPES.map((recipe) => recipe.id));
  });

  it('returns one tool with its parameters and returned fields', () => {
    const { ok, data } = guidePayload({ tool: 'tool_ideas_find' });
    expect(ok).toBe(true);
    expect(data.returns).toContain('proven_by');
    expect((data.parameters as { name: string }[]).map((param) => param.name)).toContain('topics');
  });

  it('returns one recipe with its calls', () => {
    const { ok, data } = guidePayload({ recipe: 'free-tools' });
    expect(ok).toBe(true);
    expect((data.steps as { tool?: string }[]).some((step) => step.tool === 'tool_ideas_find')).toBe(true);
  });

  it('answers unknown names with the valid ones', () => {
    expect(guidePayload({ tool: 'nope' }).ok).toBe(false);
    expect(guidePayload({ recipe: 'nope' }).ok).toBe(false);
  });

  it('answers over MCP without a key and without calling the API', async () => {
    const envelope = await runTool(TOOL_BY_NAME.get('guide_get')!, { recipe: 'keyword-plan' }, { key: null });
    expect(envelope.ok).toBe(true);
    expect((envelope.data as { id: string }).id).toBe('keyword-plan');
  });
});

describe('directory surfaces stay as reviewed', () => {
  it('keeps the new tools on the direct connection only', () => {
    for (const name of NEW_TOOLS) expect(LISTED_EXCLUDED_TOOLS).toContain(name);
    const listed = surfaceTools('chatgpt').map((tool) => tool.name);
    for (const name of NEW_TOOLS) expect(listed).not.toContain(name);
    expect(surfaceTools('direct').map((tool) => tool.name)).toEqual(expect.arrayContaining(NEW_TOOLS));
  });
});
