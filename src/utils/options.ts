/**
 * CLI option parsing helpers.
 */

import { GeodDevError } from './errors.js';

/**
 * Parse a positive integer CLI option, throwing an invalid-usage error on bad input.
 */
export function parsePositiveInt(raw: string, optionName: string): number {
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new GeodDevError(`Invalid value for ${optionName}: "${raw}". Expected a positive integer.`, {
      suggestion: `Provide a positive whole number, e.g. ${optionName} 15`,
      exitCode: 2,
    });
  }
  return parsed;
}
