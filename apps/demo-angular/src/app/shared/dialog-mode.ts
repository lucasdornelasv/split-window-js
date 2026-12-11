import type { SplitModeDefinition } from '@split-window/angular';

import { scaleOnShowAnim } from '@split-window/core/animations/scale';
import { fadeOnHideAnim } from '@split-window/core/animations/fade';
import { pulseOnAttentionAnim } from '@split-window/core/animations/pulse';
import { Code } from './example-code';

export const DEMO_DIALOG_MODE = {
  extends: 'dialog',
  maxTabs: 1,
  tabs: { enabled: true },
  stack: { enabled: false },
  onReject: 'cancel',
  size: '24rem',
  animation: { show: scaleOnShowAnim(), hide: fadeOnHideAnim(), attention: pulseOnAttentionAnim() },
} satisfies SplitModeDefinition;

export const DEMO_DIALOG_MODE_CODE = {
  ...DEMO_DIALOG_MODE,
  animation: {
    show: new Code('scaleOnShowAnim()'),
    hide: new Code('fadeOnHideAnim()'),
    attention: new Code('pulseOnAttentionAnim()'),
  },
};
