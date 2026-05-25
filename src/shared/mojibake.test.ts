import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const roots = ['src', 'docs', 'README.md'];
const extensions = new Set(['.ts', '.tsx', '.css', '.md', '.json']);
const badFragments = [
  '\uFFFD',
  `${String.fromCharCode(0x5937)}?`,
  `${String.fromCharCode(0x91ce)}?`,
  `${String.fromCharCode(0x7670)}?`,
  `沃${String.fromCharCode(0xc12e)}${String.fromCharCode(0xcc36)}`,
  `${String.fromCharCode(0x57df)}?`,
  String.fromCharCode(0xf9dd),
  String.fromCharCode(0xb6b0),
  String.fromCharCode(0x8adb),
  `${String.fromCharCode(0x7b4c)}?`
];

describe('UTF-8 UI text', () => {
  it('does not contain common mojibake fragments', () => {
    const matches: string[] = [];
    for (const file of collectFiles(process.cwd(), roots)) {
      const text = readFileSync(file, 'utf8');
      for (const fragment of badFragments) {
        if (text.includes(fragment)) matches.push(`${file.replace(process.cwd(), '.')}: ${fragment}`);
      }
    }
    expect(matches).toEqual([]);
  });
});

function collectFiles(root: string, entries: string[]): string[] {
  const files: string[] = [];
  for (const entry of entries) {
    const target = join(root, entry);
    const stat = statSync(target);
    if (stat.isFile()) {
      if (shouldScan(target)) files.push(target);
      continue;
    }
    walk(target, files);
  }
  return files.filter((file) => !file.endsWith('mojibake.test.ts'));
}

function walk(dir: string, files: string[]) {
  for (const name of readdirSync(dir)) {
    if (['node_modules', 'dist', 'release', 'artifacts'].includes(name)) continue;
    const target = join(dir, name);
    const stat = statSync(target);
    if (stat.isDirectory()) {
      walk(target, files);
    } else if (shouldScan(target)) {
      files.push(target);
    }
  }
}

function shouldScan(file: string) {
  return extensions.has(file.slice(file.lastIndexOf('.')));
}
