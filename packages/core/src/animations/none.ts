import type { AnimationPhasesDescriptor } from '../animation/animation-descriptor.js';
import { phase } from './common.js';

export interface NoneAnimOptions {
  show?: boolean;
  hide?: boolean;
  attention?: boolean;
}

export const noneOnShowAnim = () => phase('none', 'show', { duration: 0 }, () => []);
export const noneOnHideAnim = () => phase('none', 'hide', { duration: 0 }, () => []);
export const noneOnAttentionAnim = () => phase('none', 'attention', { duration: 0 }, () => []);

export function noneAnim({
  show = true,
  hide = true,
  attention = false,
}: NoneAnimOptions = {}): AnimationPhasesDescriptor {
  return {
    ...(show && { show: noneOnShowAnim() }),
    ...(hide && { hide: noneOnHideAnim() }),
    ...(attention && { attention: noneOnAttentionAnim() }),
  };
}
