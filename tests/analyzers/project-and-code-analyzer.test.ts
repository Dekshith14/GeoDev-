import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { analyzeProject } from '../../src/analyzers/project-analyzer.js';
import { analyzeCode } from '../../src/analyzers/code-analyzer.js';

describe('project & code analyzers', () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'geodev-analyzer-'));
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it('detects dotnet project from .csproj file', async () => {
    await fs.writeFile(path.join(tmpDir, 'App.csproj'), '<Project Sdk="Microsoft.NET.Sdk" />', 'utf-8');
    await fs.writeFile(path.join(tmpDir, 'Program.cs'), 'Console.WriteLine("hi");\n', 'utf-8');

    const info = await analyzeProject(tmpDir);
    expect(info.type).toBe('dotnet');
  });

  it('respects largestFilesLimit and ignoreNames in analyzeCode', async () => {
    await fs.mkdir(path.join(tmpDir, 'ignored_dir'));
    await fs.writeFile(path.join(tmpDir, 'ignored_dir', 'secret.ts'), 'const x = 1;\n'.repeat(50), 'utf-8');
    await fs.writeFile(path.join(tmpDir, 'a.ts'), 'const a = 1;\n'.repeat(10), 'utf-8');
    await fs.writeFile(path.join(tmpDir, 'b.ts'), 'const b = 2;\n'.repeat(5), 'utf-8');
    await fs.writeFile(path.join(tmpDir, 'c.ts'), 'const c = 3;\n'.repeat(2), 'utf-8');

    const report = await analyzeCode(tmpDir, {
      ignoreNames: ['ignored_dir'],
      largestFilesLimit: 2,
      maxParsedFiles: 0,
    });

    expect(report.totalFiles).toBe(3);
    expect(report.largestFiles).toHaveLength(2);
    expect(report.largestFiles[0]?.path).toBe('a.ts');
    expect(report.largestFiles[1]?.path).toBe('b.ts');
  });
});
