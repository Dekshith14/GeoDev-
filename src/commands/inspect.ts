/**
 * `geodev inspect` — project inspection command.
 */

import type { Command } from 'commander';
import { analyzeProject } from '../analyzers/project-analyzer.js';
import { loadConfig } from '../config/config.js';
import { withSpinner } from '../output/progress.js';
import {
  printBanner,
  printSubHeader,
  printKeyValueList,
  printOk,
  printCliError,
  printBlank,
} from '../output/terminal.js';
import { formatError, getExitCode } from '../utils/errors.js';
import { resolveProjectRoot } from '../utils/paths.js';
import type { ProjectInfo } from '../types/index.js';

export function registerInspectCommand(program: Command): void {
  program
    .command('inspect [path]')
    .description('Inspect repository structure, languages, frameworks, and configuration')
    .option('--json', 'Output inspection result as JSON')
    .action(async (targetPath: string | undefined, opts: { json?: boolean }) => {
      await runInspect(targetPath, opts.json === true);
    });
}

async function runInspect(targetPath: string | undefined, json: boolean): Promise<void> {
  if (!json) printBanner('inspect');

  try {
    const projectRoot = await resolveProjectRoot(targetPath);
    const config = await loadConfig(projectRoot);

    const info = await withSpinner(
      'Inspecting project...',
      async (spinner) => {
        const result = await analyzeProject(projectRoot, { ignoreNames: config.ignore });
        spinner.succeed('Inspection complete');
        return result;
      },
      { silent: json }
    );

    if (json) {
      console.log(JSON.stringify(info, null, 2));
    } else {
      renderProjectInfo(info);
    }
    process.exit(0);

  } catch (err) {
    printCliError('Unable to inspect repository.', formatError(err));
    process.exit(getExitCode(err));
  }
}

function renderProjectInfo(info: ProjectInfo): void {
  printSubHeader('Project');

  const rows: Array<[string, string]> = [
    ['Name', info.name ?? '(unnamed)'],
    ['Type', formatProjectType(info.type)],
    ['Language', info.language.slice(0, 3).join(', ') || 'Unknown'],
    ['Framework', info.framework ?? 'None detected'],
    ['Package Manager', info.packageManager],
    ['Docker', info.hasDocker ? 'Yes' : 'No'],
    ['Git', info.hasGit ? 'Yes' : 'No'],
    ['CI/CD', info.hasCiCd ? (info.ciCdProvider ?? 'Yes') : 'No'],
  ];

  if (info.version !== null) {
    rows.splice(1, 0, ['Version', info.version]);
  }

  printKeyValueList(rows);

  printSubHeader('Configuration Files');

  if (info.configFiles.length === 0) {
    console.log('  No configuration files detected.');
  } else {
    for (const file of info.configFiles) {
      printOk(file);
    }
  }

  printBlank();
}

function formatProjectType(type: string): string {
  const map: Record<string, string> = {
    nodejs: 'Node.js application',
    python: 'Python project',
    java: 'Java project',
    rust: 'Rust project',
    go: 'Go project',
    php: 'PHP project',
    ruby: 'Ruby project',
    dotnet: '.NET project',
    unknown: 'Unknown',
  };
  return map[type] ?? type;
}
