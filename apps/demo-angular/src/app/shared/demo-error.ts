import {
  SplitContainerFullError,
  SplitContainerNotFoundError,
  SplitDuplicateContainerError,
  SplitInvalidOptionError,
  SplitNoDefaultContainerError,
  SplitReservedContainerKeyError,
} from '@split-window/angular';

const errorNames = [
  [SplitContainerFullError, 'SplitContainerFullError'],
  [SplitContainerNotFoundError, 'SplitContainerNotFoundError'],
  [SplitDuplicateContainerError, 'SplitDuplicateContainerError'],
  [SplitInvalidOptionError, 'SplitInvalidOptionError'],
  [SplitNoDefaultContainerError, 'SplitNoDefaultContainerError'],
  [SplitReservedContainerKeyError, 'SplitReservedContainerKeyError'],
] as const;

export function demoError(error: unknown): { name: string; message: string } {
  if (!(error instanceof Error)) return { name: 'Erro', message: String(error) };
  const named = errorNames.find(([type]) => error instanceof type);
  return { name: named?.[1] ?? error.name, message: error.message };
}

export function demoErrorText(error: unknown): string {
  const { name, message } = demoError(error);
  return `${name}: ${message}`;
}
