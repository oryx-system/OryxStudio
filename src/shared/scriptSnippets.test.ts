import { describe, expect, it } from 'vitest';
import { validateScriptCode } from './oryxScript';
import { scriptSnippets } from './scriptSnippets';

describe('script snippets', () => {
  it('ships only sandbox-valid snippets', () => {
    const invalid = scriptSnippets
      .map((snippet) => ({ snippet, issues: validateScriptCode(snippet.code) }))
      .filter((item) => item.issues.length > 0)
      .map((item) => ({ id: item.snippet.id, issues: item.issues }));

    expect(invalid).toEqual([]);
  });

  it('includes both registered tag and direct PLC address examples', () => {
    expect(scriptSnippets.some((snippet) => snippet.code.includes('tags.read'))).toBe(true);
    expect(scriptSnippets.some((snippet) => snippet.code.includes('plc.read'))).toBe(true);
    expect(scriptSnippets.some((snippet) => snippet.code.includes('requireSignature'))).toBe(true);
  });
});
