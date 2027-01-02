import {
  SPLIT_EASINGS,
  cubicBezier,
  spring,
  type SplitBackdropInput,
  type SplitBodyContainerOptions,
  type SplitBodyContainersConfig,
  type SplitBodySide,
  type SplitBodyPlacement,
  type SplitOpenMode,
  type SplitCanMove,
  type SplitContainerOptions,
  type SplitContainerPosition,
  type SplitOverflowStrategy,
  type SplitRejectStrategy,
  type SplitScrollLock,
  type SplitWindowOptions,
} from '@split-window/angular';
import type { SplitLength } from '@split-window/core';
import * as none from '@split-window/core/animations/none';
import * as explode from '@split-window/core/animations/explode';
import * as pulse from '@split-window/core/animations/pulse';
import * as collapse from '@split-window/core/animations/collapse';
import * as scale from '@split-window/core/animations/scale';
import * as fade from '@split-window/core/animations/fade';
import * as slide from '@split-window/core/animations/slide';
import * as shake from '@split-window/core/animations/shake';
import * as slideFade from '@split-window/core/animations/slide-fade';
import * as scaleFade from '@split-window/core/animations/scale-fade';
import * as tilt from '@split-window/core/animations/tilt';
import * as flip from '@split-window/core/animations/flip';
import * as iris from '@split-window/core/animations/iris';
import * as blurFade from '@split-window/core/animations/blur-fade';
import * as lift from '@split-window/core/animations/lift';
import * as stretch from '@split-window/core/animations/stretch';
import * as outlinePulse from '@split-window/core/animations/outline-pulse';
import * as highlightSweep from '@split-window/core/animations/highlight-sweep';
import { extraAnimationOptions } from './playground-animation-fields';
import { DEMO_DIALOG_MODE_CODE } from '../shared/dialog-mode';
import { slideComGiroOnAttentionAnim } from '../shared/attention-slide';
import { popPhaseAnim } from '../shared/pop-preset';
import { Code, literal } from '../shared/example-code';

/** Containers of the playground: three of the page, four body sides, dialog and toast. */
export const CUSTOM_KEYS = ['esquerdo', 'direito', 'inferior'] as const;
export const BODY_KEYS = [
  'body-left',
  'body-right',
  'body-top',
  'body-bottom',
  'body-dialog',
  'body-toast',
] as const;
export const CONTAINER_KEYS = [...CUSTOM_KEYS, ...BODY_KEYS] as const;

export type CustomKey = (typeof CUSTOM_KEYS)[number];
export type BodyKey = (typeof BODY_KEYS)[number];
export type ContainerKey = (typeof CONTAINER_KEYS)[number];

export const ON_FULL: SplitOverflowStrategy[] = [
  'reject',
  'replace-oldest',
  'replace-lru',
  'replace-same-label',
];
export const ON_REJECT: SplitRejectStrategy[] = ['throw', 'redirect-default', 'cancel'];
export const MODES = ['', 'inline', 'push', 'overlay', 'dialog', 'dialogo-demo', 'drawer'] as const;
export const ENGINES = ['', 'css', 'keyframes', 'none'] as const;
/** Presets available in the demo, including the shared attention descriptor. */
export const PRESETS = [
  '',
  'slide',
  'fade',
  'scale',
  'collapse',
  'explode',
  'pulse',
  'shake',
  'slideFade',
  'scaleFade',
  'tilt',
  'flip',
  'iris',
  'blurFade',
  'lift',
  'stretch',
  'outlinePulse',
  'highlightSweep',
  'none',
  'pop',
  'slide-com-giro',
] as const;
export const SHAKE_DIRECTIONS = [
  '',
  'horizontal',
  'vertical',
  'left',
  'right',
  'top',
  'bottom',
] as const;
export const SIDES: SplitBodySide[] = ['left', 'right', 'top', 'bottom'];
export const PHASES = ['show', 'hide', 'attention'] as const;
export const ORIGINS = ['', 'left', 'right', 'top', 'bottom', 'center'] as const;
/** `''`: the default of the phase; `cubic`: `cubicBezier()` with the points typed. */
export const EASINGS = [
  '',
  'linear',
  'ease',
  'easeIn',
  'easeOut',
  'easeInOut',
  'decelerate',
  'accelerate',
  'spring',
  'spring-bouncy',
  'cubic',
] as const;

export type Phase = (typeof PHASES)[number];
type NamedEasing = Exclude<(typeof EASINGS)[number], '' | 'spring' | 'spring-bouncy' | 'cubic'>;

/** Animation options of one phase. Empty strings and `null` mean "library default". */
export interface PhaseConfig {
  preset: (typeof PRESETS)[number];
  duration: number | null;
  delay: number | null;
  easing: (typeof EASINGS)[number];
  /** Points of `cubicBezier()`, as typed: `0.2, 0, 0, 1`. */
  cubic: string;
  origin: (typeof ORIGINS)[number];
  /** Digits (px) or a CSS length. */
  distance: string;
  rows: number | null;
  columns: number | null;
  explodeDistance: number | null;
  rotation: number | null;
  count: number | null;
  scale: number | null;
  level: number | null;
  direction: (typeof SHAKE_DIRECTIONS)[number];
  damping: number | null;
  fromOpacity: number | null;
  toOpacity: number | null;
  returnOpacity: number | null;
  fromScale: number | null;
  toScale: number | null;
  returnScale: number | null;
  animateLayout: boolean | null;
  continueGesture: boolean | null;
  respectReducedMotion: boolean | null;
  effect: Readonly<Record<string, string | number | null>>;
}

/** Editable options of one container. Empty strings and `null` mean "library default". */
export interface ContainerConfig {
  enabled: boolean;
  label: string;
  name: string;
  canMovePanel: boolean;
  canMoveContent: boolean;
  dialogChoice: boolean;
  gesturesDismiss: boolean;
  snapPoints: string;
  presetWidth: string;
  presetHeight: string;
  useDefaultPreset: boolean;
  tabsEnabled?: boolean;
  showWhenMultiple?: boolean;
  stackEnabled?: boolean;
  stackMax: number | null;
  openPreference: '' | 'tab' | 'painel';
  maxTabs: number | null;
  onFull: SplitOverflowStrategy | '';
  onReject: SplitRejectStrategy | '';
  closeWhenEmpty: boolean | null;
  position: SplitContainerPosition;
  mode: (typeof MODES)[number];
  /** Custom containers only (body containers take it from the key). */
  side: SplitBodySide;
  size: string;
  animation: boolean;
  engine: (typeof ENGINES)[number];
  /** Opening. Options equal in both phases go to the top of `animation`. */
  show: PhaseConfig;
  /** Closing. */
  hide: PhaseConfig;
  attentionEnabled: boolean;
  attention: PhaseConfig;
  panelClass: string;
  backdrop?: SplitBackdropInput;
  scrollLock?: SplitScrollLock;
  expand: boolean;
  expandMaxWidth: string;
  expandMargin: number;
  expandAlign: 'center' | 'start' | 'end';
  dropZoneWidth: number | null;
  dropZoneHeight: number | null;
}

/** Options of the next `open()`. */
export interface OpenConfig {
  /** Empty: no `containerKey`, so the default container. */
  target: '' | ContainerKey;
  openMode: SplitOpenMode;
  title: string;
  groupKey: string;
  text: string;
  activate: boolean;
  closable: boolean;
  confirmClose: boolean;
  lockToContainer: boolean;
  movement: Extract<SplitCanMove, string | false> | '';
  persist: boolean;
  panelSize: '' | 'compacto' | 'custom';
  panelWidth: string;
  panelHeight: string;
}

export interface PlaygroundState {
  containers: Record<ContainerKey, ContainerConfig>;
  /** Empty: automatic default (the first configured container). */
  defaultKey: '' | ContainerKey;
  open: OpenConfig;
}

export const isBody = (key: ContainerKey): key is BodyKey => key.startsWith('body-');
export const bodySide = (key: BodyKey): SplitBodyPlacement => key.slice(5) as SplitBodyPlacement;

export const isDialog = (mode: ContainerConfig['mode'], key?: ContainerKey) =>
  key === 'body-dialog' || mode === 'dialog' || mode === 'dialogo-demo';

export const closeWhenEmptyDefault = (key: ContainerKey, mode: ContainerConfig['mode']) =>
  isBody(key) || isDialog(mode);

type Preset = Exclude<(typeof PRESETS)[number], ''>;

export function phasePreset(key: ContainerKey, container: ContainerConfig, phase: Phase): Preset {
  const { mode } = container;
  const preset = container[phase].preset;
  if (preset) return preset;
  if (mode === 'dialogo-demo')
    return { show: 'scale', hide: 'fade', attention: 'pulse' }[phase] as Preset;
  if (phase === 'attention') return 'pulse';
  if (mode === 'drawer') return 'slide';
  if (key === 'body-toast') return 'fade';
  const kind = isBody(key) ? 'body' : 'custom';
  const layout =
    key === 'body-dialog' ? 'dialog' : mode || (kind === 'body' ? 'overlay' : 'inline');
  if (layout === 'overlay' || (layout === 'push' && kind === 'body')) return 'slide';
  return layout === 'push' ? 'collapse' : 'fade';
}

export function phaseUsesOrigin(
  key: ContainerKey,
  container: ContainerConfig,
  phase: Phase,
): boolean {
  const preset = phasePreset(key, container, phase);
  return [
    'slide',
    'slideFade',
    'scale',
    'scaleFade',
    'collapse',
    'pulse',
    'pop',
    'slide-com-giro',
    'tilt',
    'flip',
    'stretch',
  ].includes(preset);
}

export function emptyPhase(): PhaseConfig {
  return {
    preset: '',
    duration: null,
    delay: null,
    easing: '',
    cubic: '0.2, 0, 0, 1',
    origin: '',
    distance: '',
    rows: null,
    columns: null,
    explodeDistance: null,
    rotation: null,
    count: null,
    scale: null,
    level: null,
    direction: '',
    damping: null,
    fromOpacity: null,
    toOpacity: null,
    returnOpacity: null,
    fromScale: null,
    toScale: null,
    returnScale: null,
    animateLayout: null,
    continueGesture: null,
    respectReducedMotion: null,
    effect: {},
  };
}

function container(change: Partial<ContainerConfig> = {}): ContainerConfig {
  return {
    enabled: false,
    label: '',
    name: '',
    canMovePanel: true,
    canMoveContent: true,
    dialogChoice: false,
    gesturesDismiss: false,
    snapPoints: '',
    presetWidth: '',
    presetHeight: '',
    useDefaultPreset: false,
    stackMax: null,
    openPreference: '',
    maxTabs: null,
    onFull: '',
    onReject: '',
    closeWhenEmpty: null,
    position: {},
    mode: '',
    side: 'right',
    size: '',
    animation: false,
    engine: '',
    show: emptyPhase(),
    hide: emptyPhase(),
    panelClass: '',
    attentionEnabled: false,
    attention: emptyPhase(),
    expand: true,
    expandMaxWidth: '',
    expandMargin: 0,
    expandAlign: 'center',
    dropZoneWidth: null,
    dropZoneHeight: null,
    ...change,
  };
}

export function initialState(): PlaygroundState {
  return {
    containers: {
      esquerdo: container({ enabled: true, side: 'left', label: 'Esquerdo' }),
      direito: container({ side: 'right', mode: 'push', size: '280px' }),
      inferior: container({ side: 'bottom', mode: 'overlay', size: '160px' }),
      'body-left': container(),
      'body-right': container({ enabled: true }),
      'body-top': container(),
      'body-bottom': container(),
      'body-dialog': container({ enabled: true }),
      'body-toast': container(),
    },
    defaultKey: '',
    open: {
      target: '',
      openMode: 'auto',
      title: '',
      groupKey: '',
      text: '',
      activate: true,
      closable: true,
      confirmClose: false,
      lockToContainer: false,
      movement: '',
      persist: false,
      panelSize: '',
      panelWidth: '',
      panelHeight: '',
    },
  };
}

/** Easing of a phase: the easing object, or the code that builds it. */
function easingOf(p: PhaseConfig, asCode: boolean): unknown {
  switch (p.easing) {
    case '':
      return undefined;
    case 'spring':
      return asCode ? new Code('spring()') : spring();
    case 'spring-bouncy':
      return asCode
        ? new Code('spring({ stiffness: 200, damping: 12 })')
        : spring({ stiffness: 200, damping: 12 });
    case 'cubic': {
      if (asCode) return new Code(`cubicBezier([${p.cubic}])`);
      const points = p.cubic.split(',').map((n) => Number(n.trim()));
      const ok =
        points.length === 4 &&
        points.every(Number.isFinite) &&
        [points[0], points[2]].every((x) => x >= 0 && x <= 1);
      // An invalid easing (empty type): the library reports it as SplitInvalidOptionError.
      return ok ? cubicBezier(points as [number, number, number, number]) : { type: '' };
    }
    default:
      return asCode
        ? new Code(`SPLIT_EASINGS.${p.easing}`)
        : SPLIT_EASINGS[p.easing satisfies NamedEasing];
  }
}

/** Options of one phase, without the library defaults. */
function phaseOptions(
  key: ContainerKey,
  container: ContainerConfig,
  phase: Phase,
  asCode: boolean,
): Record<string, unknown> {
  const p = container[phase];
  const preset = phasePreset(key, container, phase);
  const o: Record<string, unknown> = {};
  if (p.duration !== null) o['duration'] = p.duration;
  if (p.delay) o['delay'] = p.delay;
  const easing = easingOf(p, asCode);
  if (easing !== undefined) o['easing'] = easing;
  if (p.origin && phaseUsesOrigin(key, container, phase)) o['origin'] = p.origin;
  if (
    (preset === 'pulse' || preset === 'shake' || (phase === 'attention' && preset === 'explode')) &&
    p.count !== null &&
    Number.isInteger(p.count) &&
    p.count >= 1 &&
    p.count <= 100
  )
    o['count'] = p.count;
  if (preset === 'explode') {
    for (const key of ['rows', 'columns'] as const) {
      const value = p[key];
      if (value !== null && Number.isInteger(value) && value >= 1 && value <= 100) o[key] = value;
    }
    if (p.explodeDistance !== null && p.explodeDistance >= 0) o['distance'] = p.explodeDistance;
    if (p.rotation !== null && p.rotation >= 0) o['rotation'] = p.rotation;
  }
  const distance = p.distance.trim();
  if (['slide', 'slideFade', 'slide-com-giro'].includes(preset) && distance)
    o['distance'] = /^\d+(\.\d+)?$/.test(distance) ? Number(distance) : distance;
  if (preset === 'scale' && p.scale !== null) o[phase === 'show' ? 'from' : 'to'] = p.scale;
  if (preset === 'shake') {
    if (p.level !== null && p.level >= 0) o['level'] = p.level;
    if (p.direction) o['direction'] = p.direction;
    if (p.damping !== null && p.damping >= 0 && p.damping <= 1) o['damping'] = p.damping;
  }
  if (preset === 'slideFade') {
    if (phase !== 'attention' && p.animateLayout !== null) o['animateLayout'] = p.animateLayout;
    if (phase === 'hide' && p.continueGesture !== null) o['continueGesture'] = p.continueGesture;
  }
  if (preset === 'scaleFade') {
    for (const field of ['fromScale', 'toScale', 'returnScale'] as const) {
      const value = p[field];
      if (value !== null && value > 0 && (field !== 'returnScale' || phase === 'attention'))
        o[field] = value;
    }
  }
  if (
    preset === 'shake' ||
    preset === 'slideFade' ||
    preset === 'scaleFade' ||
    preset === 'blurFade'
  ) {
    for (const field of ['fromOpacity', 'toOpacity', 'returnOpacity'] as const) {
      const value = p[field];
      if (
        value !== null &&
        value >= 0 &&
        value <= 1 &&
        (field !== 'returnOpacity' || (phase === 'attention' && preset !== 'shake'))
      )
        o[field] = value;
    }
  }
  if (p.respectReducedMotion !== null) o['respectReducedMotion'] = p.respectReducedMotion;
  return { ...o, ...extraAnimationOptions(preset, phase, p.effect) };
}

const phaseFactories = {
  show: {
    slide: slide.slideOnShowAnim,
    fade: fade.fadeOnShowAnim,
    scale: scale.scaleOnShowAnim,
    collapse: collapse.collapseOnShowAnim,
    explode: explode.explodeOnShowAnim,
    pulse: pulse.pulseOnShowAnim,
    shake: shake.shakeOnShowAnim,
    slideFade: slideFade.slideFadeOnShowAnim,
    scaleFade: scaleFade.scaleFadeOnShowAnim,
    tilt: tilt.tiltOnShowAnim,
    flip: flip.flipOnShowAnim,
    iris: iris.irisOnShowAnim,
    blurFade: blurFade.blurFadeOnShowAnim,
    lift: lift.liftOnShowAnim,
    stretch: stretch.stretchOnShowAnim,
    outlinePulse: outlinePulse.outlinePulseOnShowAnim,
    highlightSweep: highlightSweep.highlightSweepOnShowAnim,
    none: none.noneOnShowAnim,
  },
  hide: {
    slide: slide.slideOnHideAnim,
    fade: fade.fadeOnHideAnim,
    scale: scale.scaleOnHideAnim,
    collapse: collapse.collapseOnHideAnim,
    explode: explode.explodeOnHideAnim,
    pulse: pulse.pulseOnHideAnim,
    shake: shake.shakeOnHideAnim,
    slideFade: slideFade.slideFadeOnHideAnim,
    scaleFade: scaleFade.scaleFadeOnHideAnim,
    tilt: tilt.tiltOnHideAnim,
    flip: flip.flipOnHideAnim,
    iris: iris.irisOnHideAnim,
    blurFade: blurFade.blurFadeOnHideAnim,
    lift: lift.liftOnHideAnim,
    stretch: stretch.stretchOnHideAnim,
    outlinePulse: outlinePulse.outlinePulseOnHideAnim,
    highlightSweep: highlightSweep.highlightSweepOnHideAnim,
    none: none.noneOnHideAnim,
  },
  attention: {
    slide: slide.slideOnAttentionAnim,
    fade: fade.fadeOnAttentionAnim,
    scale: scale.scaleOnAttentionAnim,
    collapse: collapse.collapseOnAttentionAnim,
    explode: explode.explodeOnAttentionAnim,
    pulse: pulse.pulseOnAttentionAnim,
    shake: shake.shakeOnAttentionAnim,
    slideFade: slideFade.slideFadeOnAttentionAnim,
    scaleFade: scaleFade.scaleFadeOnAttentionAnim,
    tilt: tilt.tiltOnAttentionAnim,
    flip: flip.flipOnAttentionAnim,
    iris: iris.irisOnAttentionAnim,
    blurFade: blurFade.blurFadeOnAttentionAnim,
    lift: lift.liftOnAttentionAnim,
    stretch: stretch.stretchOnAttentionAnim,
    outlinePulse: outlinePulse.outlinePulseOnAttentionAnim,
    highlightSweep: highlightSweep.highlightSweepOnAttentionAnim,
    none: none.noneOnAttentionAnim,
  },
};

function animationOptions(key: ContainerKey, c: ContainerConfig, asCode: boolean): unknown {
  const animation: Record<string, unknown> = {};
  for (const phase of PHASES) {
    if (phase === 'attention' && !c.attentionEnabled) continue;
    const preset = phasePreset(key, c, phase);
    const timing = phaseOptions(key, c, phase, asCode);
    const options = preset !== 'none' && Object.keys(timing).length ? literal(timing) : '';
    if (preset === 'pop') {
      animation[phase] = asCode
        ? new Code(`popPhaseAnim('${phase}'${options ? `, ${options}` : ''})`)
        : popPhaseAnim(phase, timing);
    } else if (preset === 'slide-com-giro') {
      if (phase === 'attention') {
        animation[phase] = asCode
          ? new Code(`slideComGiroOnAttentionAnim(${options})`)
          : slideComGiroOnAttentionAnim(timing);
      }
    } else {
      const suffix = phase[0].toUpperCase() + phase.slice(1);
      animation[phase] = asCode
        ? new Code(`${preset}On${suffix}Anim(${options})`)
        : preset === 'none'
          ? phaseFactories[phase].none()
          : phaseFactories[phase][preset](timing);
    }
  }
  return animation;
}

/**
 * Options of one container, with only what differs from the library defaults. With
 * `asCode`, easings are `Code` (for `playgroundCode`).
 */
export function containerOptions(
  key: ContainerKey,
  c: ContainerConfig,
  asCode = false,
): SplitContainerOptions & SplitBodyContainerOptions {
  const o: SplitContainerOptions & SplitBodyContainerOptions = {};
  if (c.label) o.label = c.label;
  if (c.name) o.name = c.name;
  if (!c.canMovePanel) o.canMovePanel = false;
  if (!c.canMoveContent) o.canMoveContent = false;
  if (c.dialogChoice) {
    o.allowedModes = [
      {
        key: 'dialog-central',
        name: 'Diálogo central',
        mode: { extends: 'dialog' },
      },
    ];
  }
  const points = c.snapPoints
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  if (c.gesturesDismiss || points.length) {
    o.gestures = {
      dismiss: c.gesturesDismiss,
      snapPoints: points.map((value) =>
        /^\d+(\.\d+)?$/.test(value) ? Number(value) : (value as SplitLength),
      ),
    };
  }
  if (c.presetWidth || c.presetHeight) {
    o.panel = {
      sizes: { compacto: panelDimensions(c.presetWidth, c.presetHeight) },
      ...(c.useDefaultPreset && { defaultSize: 'compacto' }),
    };
  }
  if (c.openPreference) o.openPreference = c.openPreference;
  const tabs: NonNullable<SplitContainerOptions['tabs']> = {};
  if (c.tabsEnabled !== undefined) tabs.enabled = c.tabsEnabled;
  if (c.showWhenMultiple !== undefined) tabs.showWhenMultiple = c.showWhenMultiple;
  if (c.maxTabs !== null) tabs.max = c.maxTabs;
  if (c.onFull) tabs.onFull = c.onFull;
  if (c.onReject) tabs.onReject = c.onReject;
  if (Object.keys(tabs).length) o.tabs = tabs;
  if (c.stackEnabled !== undefined || c.stackMax !== null) {
    o.stack = {
      ...(c.stackEnabled !== undefined && { enabled: c.stackEnabled }),
      ...(c.stackMax !== null && { max: c.stackMax }),
    };
  }
  if (c.mode) o.mode = c.mode;
  if (!isBody(key) && !isDialog(c.mode) && c.side !== 'right') o.side = c.side;
  if (c.size) o.size = c.size;
  if (c.closeWhenEmpty !== null) o.closeWhenEmpty = c.closeWhenEmpty;
  if (isDialog(c.mode, key) || key === 'body-toast' || c.dialogChoice) {
    const position = Object.fromEntries(
      Object.entries(c.position).filter(([, value]) => value !== '' && value !== undefined),
    );
    if (Object.keys(position).length) o.position = position;
  }
  if (c.animation) {
    o.animation = animationOptions(key, c, asCode) as SplitContainerOptions['animation'];
    if (c.engine) o.animationEngine = c.engine;
  }
  if (c.panelClass) o.panelClass = c.panelClass;
  if (c.backdrop !== undefined) o.backdrop = c.backdrop;
  if (c.scrollLock !== undefined) o.scrollLock = c.scrollLock;
  if (!c.expand) o.expand = false;
  else if (c.expandMaxWidth || c.expandMargin || c.expandAlign !== 'center') {
    o.expand = {
      ...(c.expandMaxWidth
        ? { maxWidth: /^\d+$/.test(c.expandMaxWidth) ? Number(c.expandMaxWidth) : c.expandMaxWidth }
        : {}),
      ...(c.expandMargin ? { margin: c.expandMargin } : {}),
      ...(c.expandAlign !== 'center' ? { align: c.expandAlign } : {}),
    };
  }
  if (c.dropZoneWidth || c.dropZoneHeight) {
    o.closedDropZone = {
      ...(c.dropZoneWidth ? { width: c.dropZoneWidth } : {}),
      ...(c.dropZoneHeight ? { height: c.dropZoneHeight } : {}),
    };
  }
  return o;
}

/** Argument of `useBodyContainers()`: the enabled sides (`true` when without options). */
export function bodyConfig(s: PlaygroundState, asCode = false): SplitBodyContainersConfig {
  const config: SplitBodyContainersConfig = {};
  for (const key of BODY_KEYS) {
    const c = s.containers[key];
    if (!c.enabled) continue;
    const options = containerOptions(key, c, asCode);
    config[bodySide(key)] = Object.keys(options).length ? options : true;
  }
  return config;
}

/** Options of the next `open()`, without the functions. */
export function openOptions(
  s: PlaygroundState,
  defaultKey: string | null = s.defaultKey,
): SplitWindowOptions {
  const o = s.open;
  const target = o.target || defaultKey;
  const options: SplitWindowOptions = {};
  if (o.target) options.containerKey = o.target;
  if (o.openMode !== 'auto' && (target !== 'body-toast' || o.openMode !== 'tab'))
    options.openMode = o.openMode;
  if (o.title) options.title = o.title;
  if (o.groupKey) options.groupKey = o.groupKey;
  if (!o.activate) options.activate = false;
  if (!o.closable) options.closable = false;
  if (o.persist) options.persist = true;
  if (!o.lockToContainer && o.movement !== '') options.canMove = o.movement;
  if (o.panelSize === 'compacto') options.panel = { size: 'compacto' };
  if (o.panelSize === 'custom' && (o.panelWidth || o.panelHeight)) {
    options.panel = { size: panelDimensions(o.panelWidth, o.panelHeight) };
  }
  if (o.text) options.inputs = { text: o.text };
  return options;
}

function panelDimensions(width: string, height: string) {
  return { ...(width && { width }), ...(height && { height }) };
}

const hostName = (key: CustomKey) => `host${key[0].toUpperCase()}${key.slice(1)}`;

const SLIDE_COM_GIRO_CODE = `import {
  slideTransform,
  type AnimationDescriptor,
  type AnimationTimingOptions,
  type SplitAnimationOrigin,
} from '@split-window/core';

interface SlideComGiroOptions extends AnimationTimingOptions {
  origin?: SplitAnimationOrigin;
  distance?: string | number;
  rotation?: number;
}

function slideComGiroOnAttentionAnim({
  origin,
  distance = '100%',
  rotation = 360,
  ...timing
}: SlideComGiroOptions = {}): AnimationDescriptor<'attention'> {
  return {
    phase: 'attention',
    name: 'slide-com-giro',
    timing,
    describe: ({ side }) => {
      const direction = !origin || origin === 'center' ? side : origin;
      const rest = \`\${slideTransform(direction, 0)} rotate(0deg)\`;
      const out = \`\${slideTransform(direction, distance)} rotate(\${rotation}deg)\`;
      return [
        {
          target: 'shell',
          frames: [
            { offset: 0, transform: rest },
            { offset: 0.5, transform: out },
            { offset: 1, transform: rest },
          ],
        },
      ];
    },
  };
}`;

/** Code equivalent to the playground state, ready to copy. */
export function playgroundCode(s: PlaygroundState, defaultKey?: string | null): string {
  const lines: string[] = [
    '// app.config.ts of the demo (global options are set at startup)',
    'provideSplitWindows({',
    '  bodyContainers: true,',
    '  animationEngines: { css: new CssSplitAnimationEngine(), keyframes: new KeyframesSplitAnimationEngine() },',
    '  modes: {',
    '    drawer: {',
    "      extends: 'overlay',",
    "      size: '300px',",
    "      panelClass: 'demo-drawer',",
    '      animation: slideAnim({ show: { duration: 260 }, hide: { duration: 260 } }),',
    '    },',
    ...(CONTAINER_KEYS.some(
      (key) => s.containers[key].enabled && s.containers[key].mode === 'dialogo-demo',
    )
      ? [`    'dialogo-demo': ${literal(DEMO_DIALOG_MODE_CODE, '    ')},`]
      : []),
    '  },',
    '});',
    '',
    '// body containers (sides not given are disabled)',
    `registry.useBodyContainers(${literal(bodyConfig(s, true))});`,
  ];
  const customs = CUSTOM_KEYS.filter((key) => s.containers[key].enabled);
  if (customs.length) lines.push('', '// containers of the page');
  for (const key of customs) {
    const options = containerOptions(key, s.containers[key], true);
    const args = Object.keys(options).length ? `, ${literal(options)}` : '';
    lines.push(`registry.registerContainer('${key}', ${hostName(key)}${args});`);
  }
  lines.push(
    '',
    s.defaultKey
      ? `registry.setDefaultContainer('${s.defaultKey}');`
      : '// no explicit default: the first configured container is the default',
  );
  const entries = Object.entries(openOptions(s, defaultKey)).map(
    ([key, value]) => `${key}: ${literal(value, '  ')}`,
  );
  if (s.open.confirmClose) entries.push(`canClose: () => confirm('Fechar esta aba?')`);
  if (s.open.lockToContainer) {
    entries.push('canMove: (target) => target.containerKey === ref.containerKey');
  }
  lines.push(
    '',
    entries.length
      ? `const ref = manager.open(NoteTabComponent, {\n  ${entries.join(',\n  ')},\n});`
      : 'const ref = manager.open(NoteTabComponent);',
  );
  const code = lines.join('\n');
  // Easing helpers used by the code.
  const helpers = [
    ['SPLIT_EASINGS', /SPLIT_EASINGS\./],
    ['cubicBezier', /cubicBezier\(/],
    ['spring', /spring\(/],
  ]
    .filter(([, pattern]) => (pattern as RegExp).test(code))
    .map(([name]) => name);
  const imports = [
    'import { provideSplitWindows' +
      (helpers.length ? `, ${helpers.join(', ')}` : '') +
      " } from '@split-window/angular';",
    "import { CssSplitAnimationEngine } from '@split-window/css-animation';",
    "import { KeyframesSplitAnimationEngine } from '@split-window/keyframes-animation';",
  ];
  for (const preset of PRESETS.filter(
    (preset) => preset && preset !== 'pop' && preset !== 'slide-com-giro',
  )) {
    const factories = [
      ...new Set(
        Array.from(
          code.matchAll(new RegExp(`\\b(${preset}(?:On(?:Show|Hide|Attention))?Anim)\\(`, 'g')),
          (match) => match[1],
        ),
      ),
    ];
    if (factories.length) {
      const path = preset.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase());
      imports.push(
        `import { ${factories.join(', ')} } from '@split-window/core/animations/${path}';`,
      );
    }
  }
  if (code.includes('popPhaseAnim(')) imports.push("import { popPhaseAnim } from './pop-preset';");
  if (code.includes('slideComGiroOnAttentionAnim('))
    imports.push('\n// Animação personalizada do exemplo\n' + SLIDE_COM_GIRO_CODE);
  return `${imports.join('\n')}\n\n${code}`;
}

export const PLAYGROUND_SCENARIOS: readonly {
  id: string;
  title: string;
  target: ContainerKey;
  config: Partial<ContainerConfig>;
}[] = [
  {
    id: 'dialogo-blur',
    title: 'Diálogo com blur e sem escurecimento',
    target: 'esquerdo',
    config: { mode: 'dialog', position: { viewport: false }, backdrop: { opacity: 0, blur: 8 } },
  },
  {
    id: 'dialogo-ancorado',
    title: 'Diálogo ancorado no pai',
    target: 'esquerdo',
    config: {
      mode: 'dialogo-demo',
      maxTabs: 2,
      position: {
        viewport: false,
        horizontal: 'right',
        vertical: 'bottom',
        margin: '0 16px 1rem 0',
      },
      backdrop: { viewport: false, blockOutsideClick: false },
    },
  },
  {
    id: 'painel-lateral',
    title: 'Painel lateral em push',
    target: 'direito',
    config: { mode: 'push', size: '320px', animation: true, closeWhenEmpty: true },
  },
  {
    id: 'push-no-body',
    title: 'Push no body com opção de diálogo',
    target: 'body-right',
    config: { mode: 'push', size: '360px', animation: true, dialogChoice: true },
  },
  {
    id: 'bottom-sheet',
    title: 'Painel inferior com gestos',
    target: 'body-bottom',
    config: {
      mode: 'overlay',
      size: '55vh',
      tabsEnabled: false,
      snapPoints: '25vh, 55vh, 85vh',
      gesturesDismiss: true,
      animation: true,
    },
  },
  {
    id: 'pilha',
    title: 'Pilha e abas quando houver mais de uma',
    target: 'esquerdo',
    config: {
      stackEnabled: true,
      stackMax: 2,
      tabsEnabled: true,
      showWhenMultiple: true,
      maxTabs: 3,
      openPreference: 'painel',
    },
  },
  {
    id: 'pilha-toast',
    title: 'Pilha de toasts no centro',
    target: 'body-toast',
    config: {
      position: { horizontal: 'center', vertical: 'center', margin: 16 },
      stackMax: 4,
      animation: true,
    },
  },
  {
    id: 'explosao',
    title: 'Explode — entrada, saída e atenção',
    target: 'body-dialog',
    config: {
      animation: true,
      attentionEnabled: true,
      attention: { ...emptyPhase(), preset: 'explode' },
      show: { ...emptyPhase(), preset: 'explode' },
      hide: { ...emptyPhase(), preset: 'explode' },
    },
  },
  {
    id: 'atencao-customizada',
    title: 'Diálogo com animação de atenção',
    target: 'body-dialog',
    config: {
      animation: true,
      attentionEnabled: true,
      attention: { ...emptyPhase(), preset: 'slide-com-giro', duration: 420, origin: 'left' },
    },
  },
];

export function scenarioState(id: string): { state: PlaygroundState; selected: ContainerKey } {
  const state = initialState();
  const scenario = PLAYGROUND_SCENARIOS.find((entry) => entry.id === id);
  if (!scenario) return { state, selected: 'esquerdo' };
  const { target, config } = scenario;
  state.containers[target] = { ...state.containers[target], ...config, enabled: true };
  state.open.target = target;
  return { state, selected: target };
}
