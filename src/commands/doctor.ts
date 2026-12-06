/**
 * `geodev doctor` — environment health check.
 */

import type { Command } from 'commander';
import { detectEnvironmentTools } from '../detectors/environment-detector.js';
import { detectDockerEnvironment } from '../detectors/docker-detector.js';
import { detectEnvFiles } from '../services/environment.js';
import { isGitRepo } from '../services/git.js';
import { withSpinner } from '../output/progress.js';
import {
  printBanner,
  printOk,
  printWarn,
  printError,
  printSkip,
  printHealthScore,
  printCliError,
} from '../output/terminal.js';
import { formatError, getExitCode } from '../utils/errors.js';
import { resolveProjectRoot } from '../utils/paths.js';
import type { DoctorCheck, DoctorReport } from '../types/index.js';

export function registerDoctorCommand(program: Command): void {
  program
    .command('doctor [path]')
    .description('Check your development environment health')
    .option('--json', 'Output doctor report as JSON')
    .action(async (targetPath: string | undefined, opts: { json?: boolean }) => {
      await runDoctor(targetPath, opts.json === true);
    });
}

async function runDoctor(targetPath: string | undefined, json: boolean): Promise<void> {
  if (!json) printBanner('doctor');
  const checks: DoctorCheck[] = [];

  try {
    const projectRoot = await resolveProjectRoot(targetPath);

    // ── Tool checks ──────────────────────────────────────────────────────────
    const tools = await withSpinner(
      'Checking installed tools...',
      async (spinner) => {
        const result = await detectEnvironmentTools();
        spinner.succeed('Tools checked');
        return result;
      },
      { silent: json }
    );

    for (const tool of tools) {
      if (!['Node.js', 'npm', 'Git', 'Docker', 'Python', 'Java'].includes(tool.name)) continue;

      if (tool.installed) {
        checks.push({ label: tool.name, status: 'ok', detail: tool.version ?? 'installed', points: getToolPoints(tool.name) });
      } else {
        const isRequired = tool.name === 'Node.js' || tool.name === 'npm' || tool.name === 'Git';
        if (isRequired) {
          checks.push({ label: tool.name, status: 'error', detail: 'not found', points: 0 });
        } else {
          checks.push({ label: tool.name, status: 'skip', detail: 'not installed', points: getToolPoints(tool.name) });
        }
      }
    }

    // ── Docker daemon ────────────────────────────────────────────────────────
    const dockerEnv = await detectDockerEnvironment();
    if (dockerEnv.installed) {
      if (dockerEnv.daemonRunning) {
        checks.push({ label: 'Docker daemon', status: 'ok', detail: 'running', points: 5 });
      } else {
        checks.push({ label: 'Docker daemon', status: 'warn', detail: 'not running', points: 2 });
      }
    }

    // ── Git repository ───────────────────────────────────────────────────────
    const inGitRepo = await isGitRepo(projectRoot);
    if (inGitRepo) {
      checks.push({ label: 'Git repository', status: 'ok', detail: 'detected', points: 5 });
    } else {
      checks.push({ label: 'Git repository', status: 'warn', detail: 'not a git repo', points: 0 });
    }

    // ── Environment files ────────────────────────────────────────────────────
    const envFiles = await detectEnvFiles(projectRoot);
    if (envFiles.length > 0) {
      checks.push({ label: 'Env files', status: 'ok', detail: envFiles.join(', '), points: 5 });
    } else {
      checks.push({ label: 'Env files', status: 'skip', detail: 'none found', points: 5 });
    }

    // ── Health score ──────────────────────────────────────────────────────────
    const report = computeReport(checks);
    if (json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      renderDoctorChecks(report);
    }

    // Exit code: 1 if any critical tool is missing
    const hasErrors = checks.some((c) => c.status === 'error');
    process.exit(hasErrors ? 1 : 0);

  } catch (err) {
    printCliError('Doctor check failed.', formatError(err));
    process.exit(getExitCode(err));
  }
}

function renderDoctorChecks(report: DoctorReport): void {
  for (const check of report.checks) {
    switch (check.status) {
      case 'ok':
        printOk(check.label, check.detail);
        break;
      case 'warn':
        printWarn(check.label, check.detail);
        break;
      case 'error':
        printError(check.label, check.detail);
        break;
      case 'skip':
        printSkip(check.label, check.detail);
        break;
    }
  }
  printHealthScore(report.healthScore);
}

function getToolPoints(name: string): number {
  switch (name) {
    case 'Node.js': return 25;
    case 'npm': return 15;
    case 'Git': return 15;
    case 'Docker': return 10;
    case 'Python': return 8;
    case 'Java': return 7;
    default: return 5;
  }
}

function computeReport(checks: DoctorCheck[]): DoctorReport {
  const maxPoints = checks.reduce((acc, c) => acc + getMaxPoints(c.label), 0) || 1;
  const earnedPoints = checks.reduce((acc, c) => acc + (c.status !== 'error' ? c.points : 0), 0);
  const healthScore = Math.min(100, Math.round((earnedPoints / maxPoints) * 100));

  return {
    checks,
    healthScore,
    timestamp: new Date(),
  };
}

function getMaxPoints(label: string): number {
  return getToolPoints(label) || 5;
}
