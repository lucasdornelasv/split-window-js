import type { SplitModeDefinition } from '@split-window/angular';

export const DEMO_DIALOG_MODE = {
  extends: 'dialog',
  maxTabs: 1,
  tabs: { enabled: true },
  stack: { enabled: false },
  onReject: 'cancel',
  size: '24rem',
  animation: { show: 'scale', hide: 'fade', attention: 'pulse' },
} satisfies SplitModeDefinition;
