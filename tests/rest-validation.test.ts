import { describe, expect, it } from 'vitest';
import { validateRestBody } from '@/lib/rest-validation';
import examples from '@/lib/tool-examples.json';
import { TOOL_BY_NAME } from '@/lib/tools';

describe('REST argument checks', () => {
  it('names a mistyped argument and the one that was meant', () => {
    const problem = validateRestBody('POST', '/sfa/serp', { keywords: ['invoice generator'], limt: 5, country: 'de' });
    expect(problem?.message).toContain('"limt"');
    expect(problem?.message).toContain('"country"');
    expect(problem?.details.unknown_arguments).toEqual(['limt', 'country']);
    expect(validateRestBody('POST', '/sfa/keywords/research', { seeds: ['crm'], limt: 5 })?.message).toContain('did you mean "limit"');
  });

  it('rejects a value of the wrong type', () => {
    expect(validateRestBody('POST', '/sfa/serp', { keywords: ['a'], location_code: 'germany' })?.details.argument).toBe('location_code');
    expect(validateRestBody('POST', '/sfa/serp', { keywords: 'a' })?.details.argument).toBe('keywords');
  });

  it('lets a correct call and an unknown route through', () => {
    expect(validateRestBody('POST', '/sfa/serp', { keywords: ['a'], location_code: 2276, language_code: 'de', dry_run: true })).toBeNull();
    expect(validateRestBody('POST', '/sfa/keys', { name: 'x', anything: 1 })).toBeNull();
    expect(validateRestBody('GET', '/sfa/serp', { nope: 1 })).toBeNull();
  });

  it('accepts every documented example call', () => {
    for (const [name, example] of Object.entries(examples as Record<string, { args: Record<string, unknown> }>)) {
      const tool = TOOL_BY_NAME.get(name);
      if (!tool || tool.pathArgs.length > 0) continue;
      expect(validateRestBody(tool.method, tool.path({}), example.args), name).toBeNull();
    }
  });
});
