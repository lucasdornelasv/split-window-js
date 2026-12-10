import {
  animationFrameOffsets,
  easingToCss,
  type AnimationPlayer,
  type ResolvedAnimation,
} from '@split-window/core';

let nextName = 0;
const active = new WeakMap<
  HTMLElement,
  {
    original: readonly { property: string; value: string; priority: string }[];
    animations: Map<string, readonly string[]>;
  }
>();

const animationProperties = [
  ['animation-name', 'none'],
  ['animation-duration', '0ms'],
  ['animation-timing-function', 'ease'],
  ['animation-delay', '0ms'],
  ['animation-iteration-count', '1'],
  ['animation-direction', 'normal'],
  ['animation-fill-mode', 'none'],
  ['animation-play-state', 'running'],
] as const;

function setAnimation(element: HTMLElement, name: string, values: readonly string[]): () => void {
  let entry = active.get(element);
  if (!entry) {
    entry = {
      original: animationProperties.map(([property]) => ({
        property,
        value: element.style.getPropertyValue(property),
        priority: element.style.getPropertyPriority(property),
      })),
      animations: new Map(),
    };
    active.set(element, entry);
  }
  const { animations, original } = entry;
  const inline = element.style;
  const keepOriginal = original[0].value && original[0].value !== 'none';
  const apply = () =>
    original.forEach(({ property, value, priority }, index) => {
      const values = [...animations.values()].map((animation) => animation[index]);
      if (keepOriginal) values.unshift(value || animationProperties[index][1]);
      inline.setProperty(property, values.join(', '), priority);
    });
  animations.set(name, values);
  apply();
  return () => {
    animations.delete(name);
    if (animations.size) {
      apply();
      return;
    }
    for (const { property, value, priority } of original) {
      if (value) inline.setProperty(property, value, priority);
      else inline.removeProperty(property);
    }
    active.delete(element);
  };
}

function declaration(
  document: Document,
  frame: ResolvedAnimation<HTMLElement>['tracks'][number]['frames'][number],
): string {
  const style = document.createElement('div').style;
  for (const [property, value] of Object.entries(frame)) {
    if (property === 'offset' || property === 'easing' || value == null) continue;
    const name = property.startsWith('--')
      ? property
      : property.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
    style.setProperty(name, String(value));
  }
  if (frame.easing) style.setProperty('animation-timing-function', frame.easing);
  return style.cssText;
}

export function playCssAnimation({
  tracks,
  timing,
}: ResolvedAnimation<HTMLElement>): AnimationPlayer {
  const releases: (() => void)[] = [];
  const listeners: (() => void)[] = [];
  let resolve!: () => void;
  const duration = timing.duration + timing.delay;
  const animated = tracks.filter(({ frames }) => duration > 0 && frames.length > 0);
  let remaining = animated.length;
  const finished = remaining
    ? new Promise<void>((done) => {
        resolve = done;
      })
    : undefined;

  const dispose = () => {
    listeners.splice(0).forEach((remove) => remove());
    releases
      .splice(0)
      .reverse()
      .forEach((remove) => remove());
    resolve?.();
  };

  try {
    for (const { element, frames } of animated) {
      const document = element.ownerDocument;
      const name = `split-motion-${++nextName}`;
      const offsets = animationFrameOffsets(frames);
      const rules = frames
        .map((frame, index) => `${offsets[index] * 100}% { ${declaration(document, frame)} }`)
        .join('\n');
      const sheet = document.createElement('style');
      sheet.textContent = `@keyframes ${name} {\n${rules}\n}`;
      document.head.appendChild(sheet);
      releases.push(() => sheet.remove());
      const end = () => {
        clearTimeout(timer);
        element.removeEventListener('animationend', onEnd);
        if (--remaining === 0) resolve();
      };
      const onEnd = (event: AnimationEvent) => {
        if (event.target === element && event.animationName === name) end();
      };
      const timer = setTimeout(end, duration + 50);
      element.addEventListener('animationend', onEnd);
      listeners.push(() => {
        clearTimeout(timer);
        element.removeEventListener('animationend', onEnd);
      });
      releases.push(
        setAnimation(element, name, [
          name,
          `${timing.duration}ms`,
          easingToCss(timing.easing),
          `${timing.delay}ms`,
          '1',
          'normal',
          'both',
          'running',
        ]),
      );
    }
  } catch (error) {
    dispose();
    throw error;
  }

  return { finished, cancel: dispose, dispose };
}
