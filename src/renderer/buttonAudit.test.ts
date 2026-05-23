import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const actionAttributes = new Set([
  'disabled',
  'onClick',
  'onMouseDown',
  'onPointerDown',
  'onDragStart',
  'onSubmit',
  'type',
  'aria-disabled'
]);

describe('visible button audit', () => {
  it('ensures renderer buttons declare an action, disabled state, or form type', () => {
    const findings: string[] = [];
    for (const filePath of listTsxFiles(path.join(process.cwd(), 'src', 'renderer'))) {
      const sourceText = fs.readFileSync(filePath, 'utf8');
      const sourceFile = ts.createSourceFile(filePath, sourceText, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      visit(sourceFile, (node) => {
        if (!ts.isJsxOpeningElement(node) && !ts.isJsxSelfClosingElement(node)) return;
        if (node.tagName.getText(sourceFile) !== 'button') return;
        const attributes = node.attributes.properties
          .filter(ts.isJsxAttribute)
          .map((attribute) => attribute.name.getText(sourceFile));
        if (attributes.some((attribute) => actionAttributes.has(attribute))) return;
        const { line, character } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
        findings.push(`${path.relative(process.cwd(), filePath)}:${line + 1}:${character + 1}`);
      });
    }

    expect(findings).toEqual([]);
  });

  it('keeps toolbar button labels separate from separator styling', () => {
    const css = fs.readFileSync(path.join(process.cwd(), 'src', 'renderer', 'styles.css'), 'utf8');
    expect(css).not.toMatch(/\.screen-editor-toolbar\s+span\s*\{/);
    expect(css).toContain('.screen-editor-toolbar > .toolbar-separator');
    expect(css).toContain('.screen-editor-toolbar button span');
  });
});

function visit(node: ts.Node, callback: (node: ts.Node) => void): void {
  callback(node);
  node.forEachChild((child) => visit(child, callback));
}

function listTsxFiles(root: string): string[] {
  const files: string[] = [];
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const entryPath = path.join(root, entry.name);
    if (entry.isDirectory()) files.push(...listTsxFiles(entryPath));
    if (entry.isFile() && entry.name.endsWith('.tsx')) files.push(entryPath);
  }
  return files;
}
