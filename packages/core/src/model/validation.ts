import { validateAnimation, validateAnimationEngine } from '../animation/animation-engine.js';
import { SplitInvalidOptionError } from '../errors/errors.js';
import type { SplitContainerPosition } from '../modes/container-mode.js';
import {
  SPLIT_BODY_SIDES,
  type SplitBackdropInput,
  type SplitBodyContainerOptions,
  type SplitContainerOptions,
  type SplitExpandOptions,
  type SplitWindowOptions,
  type SplitCanMove,
} from './types.js';

const OVERFLOW = ['reject', 'replace-oldest', 'replace-lru', 'replace-same-label'];
const REJECT = ['throw', 'redirect-default', 'cancel'];
const ALIGN = ['center', 'start', 'end'];
const LENGTH = /^\s*\d+(\.\d+)?\s*(px|vw|vh|%)\s*$/;

function fail(option: string, value: unknown, expected: string): never {
  throw new SplitInvalidOptionError(option, value, expected);
}

function optionalString(option: string, value: unknown, allowEmpty = true): void {
  if (value === undefined) return;
  if (typeof value !== 'string' || (!allowEmpty && value.trim() === '')) {
    fail(option, value, allowEmpty ? 'texto' : 'texto não vazio');
  }
}

function optionalBoolean(option: string, value: unknown): void {
  if (value !== undefined && typeof value !== 'boolean') fail(option, value, 'boolean');
}

function optionalFunction(option: string, value: unknown): void {
  if (value !== undefined && typeof value !== 'function') fail(option, value, 'função');
}

function optionalNonNegative(option: string, value: unknown): void {
  if (value === undefined) return;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    fail(option, value, 'número maior ou igual a zero');
  }
}

/** Validates a container key. */
export function validateContainerKey(key: unknown, option = 'containerKey'): asserts key is string {
  if (typeof key !== 'string' || key.trim() === '') fail(option, key, 'texto não vazio');
}

/** Validates a length (`maxWidth`, `maxHeight`). */
export function validateLength(option: string, value: unknown): void {
  if (value === undefined) return;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0) fail(option, value, 'número maior que zero');
    return;
  }
  if (typeof value !== 'string' || !LENGTH.test(value)) {
    fail(option, value, "número ou texto em px, vw, vh ou % (ex.: '90vw')");
  }
}

export function validateWindowOptions(options: SplitWindowOptions | undefined): void {
  if (options === undefined) return;
  if (options === null || typeof options !== 'object') fail('options', options, 'objeto');
  if (options.containerKey !== undefined) validateContainerKey(options.containerKey);
  if (options.panelKey !== undefined) validateContainerKey(options.panelKey, 'panelKey');
  if (options.openMode !== undefined && !['auto', 'tab', 'painel'].includes(options.openMode)) {
    fail('openMode', options.openMode, 'auto | tab | painel');
  }
  if (options.panelKey !== undefined && options.openMode === 'painel') {
    fail('panelKey', options.panelKey, 'ausente ao criar um painel');
  }
  optionalString('title', options.title);
  optionalString('groupKey', options.groupKey);
  optionalBoolean('activate', options.activate);
  optionalBoolean('closable', options.closable);
  optionalFunction('canClose', options.canClose);
  validateCanMove(options.canMove);
  optionalBoolean('persist', options.persist);
  if (options.panel !== undefined) {
    if (!options.panel || typeof options.panel !== 'object' || Array.isArray(options.panel))
      fail('panel', options.panel, 'objeto de opções');
    validateSizeChoice('panel.size', options.panel.size);
  }
}

export function validateCanMove(value: SplitCanMove | null | undefined): void {
  if (value == null || value === false || typeof value === 'function') return;
  if (value !== 'same-panel' && value !== 'same-container' && value !== 'any-container')
    fail('canMove', value, 'false | same-panel | same-container | any-container ou função');
}

function validateSize(option: string, size: unknown): void {
  if (!size || typeof size !== 'object' || Array.isArray(size)) {
    fail(option, size, 'objeto com width ou height');
  }
  const { width, height } = size as { width?: unknown; height?: unknown };
  if (width === undefined && height === undefined) fail(option, size, 'width ou height');
  for (const [key, value] of [
    ['width', width],
    ['height', height],
  ] as const) {
    if (value === undefined) continue;
    if (typeof value === 'number') validateLength(`${option}.${key}`, value);
    else optionalString(`${option}.${key}`, value, false);
  }
}

function validateSizeChoice(option: string, size: unknown): void {
  if (typeof size === 'string') optionalString(option, size, false);
  else if (size !== undefined) validateSize(option, size);
}

export function validateExpandOptions(
  value: SplitExpandOptions<unknown> | false | undefined,
): void {
  if (value === undefined || value === false) return;
  if (value === null || typeof value !== 'object') fail('expand', value, 'objeto ou false');
  validateLength('expand.maxWidth', value.maxWidth);
  validateLength('expand.maxHeight', value.maxHeight);
  optionalNonNegative('expand.margin', value.margin);
  if (value.align !== undefined && !ALIGN.includes(value.align)) {
    fail('expand.align', value.align, ALIGN.join(' | '));
  }
  optionalBoolean('expand.restoreOnEscape', value.restoreOnEscape);
  if (typeof value.bounds === 'string' && value.bounds.trim() === '') {
    fail('expand.bounds', value.bounds, "'viewport', elemento, seletor CSS ou função");
  }
}

export function validateToastPosition(value: SplitContainerPosition | undefined): void {
  if (value === undefined) return;
  const option = 'toast.position';
  if (!value || typeof value !== 'object' || Array.isArray(value))
    fail(option, value, 'objeto de posição');
  const { horizontal, vertical, viewport, margin, height } = value;
  if (horizontal !== undefined && !['left', 'center', 'right'].includes(horizontal))
    fail(`${option}.horizontal`, horizontal, 'left | center | right');
  if (vertical !== undefined && !['top', 'center', 'bottom'].includes(vertical))
    fail(`${option}.vertical`, vertical, 'top | center | bottom');
  if (viewport !== undefined && viewport !== true) fail(`${option}.viewport`, viewport, 'true');
  optionalString(`${option}.height`, height, false);
  const validateMargin = (name: string, length: unknown) => {
    if (typeof length === 'number') optionalNonNegative(name, length);
    else optionalString(name, length, false);
  };
  if (margin && typeof margin === 'object' && !Array.isArray(margin)) {
    for (const side of SPLIT_BODY_SIDES) validateMargin(`${option}.margin.${side}`, margin[side]);
  } else {
    validateMargin(`${option}.margin`, margin);
  }
}

/**
 * Validates container options. `kind` tells custom containers from body containers, which
 * take their `side` from the key.
 */
export function validateContainerOptions(
  options: SplitContainerOptions<unknown> | SplitBodyContainerOptions<unknown> | undefined,
  prefix = '',
  kind: 'custom' | 'body' = 'custom',
): void {
  if (options === undefined) return;
  if (options === null || typeof options !== 'object') fail(`${prefix}options`, options, 'objeto');
  const p = (name: string) => `${prefix}${name}`;
  const { maxTabs, onFull, onReject, closedDropZone } = options;
  if (maxTabs !== undefined && typeof maxTabs !== 'function') {
    if (typeof maxTabs !== 'number' || !Number.isInteger(maxTabs) || maxTabs < 1) {
      fail(p('maxTabs'), maxTabs, 'inteiro maior que zero ou função');
    }
  }
  if (onFull !== undefined && typeof onFull !== 'function' && !OVERFLOW.includes(onFull)) {
    fail(p('onFull'), onFull, `${OVERFLOW.join(' | ')} ou função`);
  }
  if (onReject !== undefined && typeof onReject !== 'function' && !REJECT.includes(onReject)) {
    fail(p('onReject'), onReject, `${REJECT.join(' | ')} ou função`);
  }
  optionalString(p('name'), options.name);
  if (options.openPreference !== undefined && !['tab', 'painel'].includes(options.openPreference)) {
    fail(p('openPreference'), options.openPreference, 'tab | painel');
  }
  for (const key of ['tabs', 'stack'] as const) {
    const config = options[key];
    if (config === undefined) continue;
    if (!config || typeof config !== 'object' || Array.isArray(config)) {
      fail(p(key), config, 'objeto de opções');
    }
    optionalBoolean(p(`${key}.enabled`), config.enabled);
    optionalFunction(p(`${key}.canOpen`), config.canOpen);
    if (
      config.max !== undefined &&
      typeof config.max !== 'function' &&
      (!Number.isInteger(config.max) || config.max < 1)
    ) {
      fail(p(`${key}.max`), config.max, 'inteiro maior que zero ou função');
    }
    const overflow = key === 'tabs' ? OVERFLOW : ['reject'];
    if (
      config.onFull !== undefined &&
      typeof config.onFull !== 'function' &&
      !overflow.includes(config.onFull)
    )
      fail(p(`${key}.onFull`), config.onFull, 'estratégia ou função');
    if (
      config.onReject !== undefined &&
      typeof config.onReject !== 'function' &&
      !REJECT.includes(config.onReject)
    )
      fail(p(`${key}.onReject`), config.onReject, 'estratégia ou função');
  }
  optionalBoolean(p('tabs.showWhenMultiple'), options.tabs?.showWhenMultiple);
  optionalBoolean(p('closeWhenEmpty'), options.closeWhenEmpty);
  optionalBoolean(p('closeOnEscape'), options.closeOnEscape);
  optionalBoolean(p('canMovePanel'), options.canMovePanel);
  optionalBoolean(p('canMoveContent'), options.canMoveContent);
  if (options.panel !== undefined) {
    const { panel } = options;
    if (!panel || typeof panel !== 'object' || Array.isArray(panel))
      fail(p('panel'), panel, 'objeto');
    if (panel.sizes !== undefined) {
      if (!panel.sizes || typeof panel.sizes !== 'object' || Array.isArray(panel.sizes))
        fail(p('panel.sizes'), panel.sizes, 'objeto de presets');
      for (const [key, size] of Object.entries(panel.sizes)) {
        optionalString(p('panel.sizes.key'), key, false);
        validateSize(p(`panel.sizes.${key}`), size);
      }
    }
    validateSizeChoice(p('panel.defaultSize'), panel.defaultSize);
  }
  if (options.allowedModes !== undefined && !Array.isArray(options.allowedModes))
    fail(p('allowedModes'), options.allowedModes, 'lista de modos');
  if (options.gestures !== undefined && options.gestures !== false) {
    const { gestures } = options;
    if (!gestures || typeof gestures !== 'object' || Array.isArray(gestures))
      fail(p('gestures'), gestures, 'false ou objeto');
    optionalBoolean(p('gestures.dismiss'), gestures.dismiss);
    if (gestures.snapPoints !== undefined) {
      if (!Array.isArray(gestures.snapPoints) || gestures.snapPoints.length === 0)
        fail(p('gestures.snapPoints'), gestures.snapPoints, 'lista de tamanhos');
      for (const point of gestures.snapPoints) validateLength(p('gestures.snapPoints'), point);
    }
  }
  optionalString(p('label'), options.label);
  if (closedDropZone !== undefined) {
    if (closedDropZone === null || typeof closedDropZone !== 'object') {
      fail(p('closedDropZone'), closedDropZone, 'objeto');
    }
    optionalNonNegative(p('closedDropZone.width'), closedDropZone.width);
    optionalNonNegative(p('closedDropZone.height'), closedDropZone.height);
  }
  validateExpandOptions(options.expand);
  const all = options as SplitContainerOptions<unknown> & SplitBodyContainerOptions<unknown>;
  optionalString(p('size'), all.size, false);
  if (all.side !== undefined) {
    if (kind === 'body') {
      fail(p('side'), all.side, 'ausente: o lado de um container do body vem da chave');
    }
    if (!SPLIT_BODY_SIDES.includes(all.side))
      fail(p('side'), all.side, SPLIT_BODY_SIDES.join(' | '));
  }
  if (typeof all.pushTarget === 'string' && all.pushTarget.trim() === '') {
    fail(p('pushTarget'), all.pushTarget, 'elemento ou seletor CSS não vazio');
  }
  const { mode, animation } = all;
  if (mode !== undefined) {
    const ok =
      (typeof mode === 'string' && mode.trim() !== '') ||
      typeof mode === 'function' ||
      (typeof mode === 'object' && mode !== null);
    if (!ok) fail(p('mode'), mode, 'nome de modo, objeto, classe ou função');
  }
  validateAnimation(p('animation'), animation);
  validateAnimationEngine(p('animationEngine'), all.animationEngine);
  const { scrollLock } = all;
  if (
    scrollLock !== undefined &&
    scrollLock !== false &&
    scrollLock !== 'parent' &&
    scrollLock !== 'window'
  ) {
    fail(p('scrollLock'), scrollLock, 'false | parent | window');
  }
  validateBackdrop(all.backdrop, p('backdrop'));
}

export function validateBackdrop(backdrop: SplitBackdropInput | undefined, option: string): void {
  if (backdrop === undefined || typeof backdrop === 'boolean') return;
  if (typeof backdrop !== 'object' || backdrop === null || Array.isArray(backdrop)) {
    fail(option, backdrop, 'boolean ou objeto de opções');
  }
  for (const key of ['viewport', 'visible', 'blockOutsideClick', 'closeOnOutsideClick'] as const) {
    optionalBoolean(`${option}.${key}`, backdrop[key]);
  }
  optionalString(`${option}.color`, backdrop.color, false);
  const { opacity } = backdrop;
  if (opacity !== undefined && !(typeof opacity === 'number' && opacity >= 0 && opacity <= 1))
    fail(`${option}.opacity`, opacity, 'número entre 0 e 1');
  if (typeof backdrop.blur !== 'boolean') optionalNonNegative(`${option}.blur`, backdrop.blur);
}
