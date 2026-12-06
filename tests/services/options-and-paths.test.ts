import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { resolveProjectRoot } from '../../src/utils/paths.js';
import { parsePositiveInt } from '../../src/utils/options.js';
import { GeodDevError } from '../../src/utils/errors.js';

describe('paths & options utilities', () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'geodev-paths-'));
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  describe('resolveProjectRoot', () => {
    it('returns process.cwd() when no target path is given', async () => {
      const resolved = await resolveProjectRoot();
      expect(resolved).toBe(process.cwd());
    });

    it('resolves an existing directory path', async () => {
      const resolved = await resolveProjectRoot(tmpDir);
      expect(resolved).toBe(path.resolve(tmpDir));
    });

    it('throws GeodDevError when directory does not exist', async () => {
      await expect(resolveProjectRoot(path.join(tmpDir, 'missing'))).rejects.toThrow(GeodDevError);
    });

    it('throws GeodDevError when target path is a file', async () => {
      const filePath = path.join(tmpDir, 'file.txt');
      await fs.writeFile(filePath, 'hello', 'utf-8');
      await expect(resolveProjectRoot(filePath)).rejects.toThrow(GeodDevError);
    });
  });

  describe('parsePositiveInt', () => {
    it('parses valid positive integers', () => {
      expect(parsePositiveInt('1', '--top')).toBe(1);
      expect(parsePositiveInt('15', '--top')).toBe(15);
    });

    it('throws GeodDevError with exit code 2 for invalid values', () => {
      for (const bad of ['0', '-5', '1.5', 'abc', '']) {
        try {
          parsePositiveInt(bad, '--top');
          expect.unreachable(`Expected "${bad}" to throw`);
        } catch (err) {
          expect(err).toBeInstanceOf(GeodDevError);
          expect((err as GeodDevError).exitCode).toBe(2);
        }
      }
    });
  });
});
