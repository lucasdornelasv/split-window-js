import { describe, expect, it, vi } from 'vitest';
import {
  NoopSplitAnimationEngine,
  SplitAnimationEngine,
  FunctionSplitAnimationEngine,
  defaultEasing,
  isAnimationEngine,
  isAnimationEngineClass,
  collapseReveal,
  scaleTransformOrigin,
  slideTransform,
  validateAnimation,
  validateAnimationEngine,
  type SplitAnimationContext,
} from '../animation/animation-engine.js';
import { SPLIT_EASINGS, spring } from '../animation/easing.js';

import { fadeOnShowAnim } from '../animations/fade.js';

class CustomEngine extends SplitAnimationEngine {
  override animate(): void {}
}

const ctx = {} as SplitAnimationContext;

describe('animation engines', () => {
  it('the noop engine goes through every step synchronously and cleanup does nothing', () => {
    const engine = new NoopSplitAnimationEngine();
    const steps: string[] = [];
    const noopCtx = {
      started: () => steps.push('started'),
      progress: (value: number) => steps.push(`progress:${value}`),
    } as unknown as SplitAnimationContext;
    expect(engine.animate(noopCtx)).toBeUndefined();
    expect(steps).toEqual(['started', 'progress:1']);
    expect(() => engine.cleanup(ctx)).not.toThrow();
  });

  it('a function engine calls the function', async () => {
    const fn = vi.fn(() => Promise.resolve());
    await new FunctionSplitAnimationEngine(fn).animate(ctx);
    expect(fn).toHaveBeenCalledWith(ctx);
  });

  it('tells engines, engine classes and functions apart', () => {
    expect(isAnimationEngine(new CustomEngine())).toBe(true);
    expect(isAnimationEngine({ animate: () => undefined })).toBe(true);
    expect(isAnimationEngine(null)).toBe(false);
    expect(isAnimationEngine(() => undefined)).toBe(false);
    expect(isAnimationEngineClass(CustomEngine)).toBe(true);
    expect(isAnimationEngineClass(function plain() {})).toBe(false);
    expect(isAnimationEngineClass(() => undefined)).toBe(false);
    expect(isAnimationEngineClass(new CustomEngine())).toBe(false);
  });

  it('uses a distinct default easing for each phase', () => {
    expect(defaultEasing('show')).toBe(SPLIT_EASINGS.decelerate);
    expect(defaultEasing('hide')).toBe(SPLIT_EASINGS.accelerate);
    expect(defaultEasing('attention')).toBe(SPLIT_EASINGS.easeInOut);
  });

  it('builds the transforms of slide and scale', () => {
    expect(slideTransform('right', '100%')).toBe('translateX(100%)');
    expect(slideTransform('left', '100%')).toBe('translateX(-100%)');
    expect(slideTransform('top', 40)).toBe('translateY(-40px)');
    expect(slideTransform('bottom', '2rem')).toBe('translateY(2rem)');
    expect(slideTransform('left', '-10px')).toBe('translateX(10px)');
    expect(slideTransform('top', 'var(--x)')).toBe('translateY(calc(-1 * (var(--x))))');
    expect(slideTransform('center', 10)).toBe('none');
    expect(scaleTransformOrigin('left')).toBe('left center');
    expect(scaleTransformOrigin('bottom')).toBe('center bottom');
    expect(scaleTransformOrigin('center')).toBe('center');
    const collapse = { preset: 'collapse' as const };
    const none = { host: null, push: null };
    // overlay, inline and body push: a clip-path from the edge at the side
    expect(
      collapseReveal({ options: collapse, layout: 'overlay', side: 'right', properties: none }),
    ).toEqual({
      property: 'clip-path',
      closed: 'inset(0px 0px 0px 100%)',
      open: 'inset(0px 0px 0px 0px)',
    });
    const clip = (side: 'left' | 'top' | 'bottom', layout: 'inline' | 'push') =>
      collapseReveal({
        options: collapse,
        layout,
        side,
        properties: { host: null, push: layout === 'push' ? `padding-${side}` : null },
      })?.closed;
    expect(clip('left', 'push')).toBe('inset(0px 100% 0px 0px)');
    expect(clip('top', 'inline')).toBe('inset(0px 0px 100% 0px)');
    expect(clip('bottom', 'inline')).toBe('inset(100% 0px 0px 0px)');
    // custom push: the host clips; a transform keeps the panel still
    expect(
      collapseReveal({
        options: collapse,
        layout: 'push',
        side: 'right',
        properties: { host: 'width', push: null },
      }),
    ).toEqual({ property: 'transform', closed: 'translateX(-100%)', open: 'none' });
    expect(
      collapseReveal({
        options: { preset: 'slide' },
        layout: 'overlay',
        side: 'right',
        properties: none,
      }),
    ).toBeNull();
  });

  it('reveals collapse from the selected edge and clips only part of the shell on attention', () => {
    const target = {
      layout: 'push',
      side: 'right',
      properties: { host: 'width', push: null },
      options: { preset: 'collapse', origin: 'top' },
    } as const;
    expect(collapseReveal({ ...target, layout: 'overlay', phase: 'show' })).toMatchObject({
      property: 'clip-path',
      closed: 'inset(0px 0px 100% 0px)',
    });
    expect(collapseReveal({ ...target, phase: 'attention' })).toMatchObject({
      property: 'clip-path',
      closed: 'inset(0px 0px 30% 0px)',
    });
    expect(collapseReveal({ ...target, phase: 'show' })).toMatchObject({
      property: 'transform',
      closed: 'translateX(-100%)',
    });
  });

  it('validates animation selections and engine inputs', () => {
    const show = fadeOnShowAnim({ easing: spring(), duration: 0, delay: 10 });
    for (const animation of [undefined, false, 'scale', show, { show }])
      expect(() => validateAnimation('a', animation)).not.toThrow();
    for (const value of [undefined, 'custom', CustomEngine, new CustomEngine(), () => {}])
      expect(() => validateAnimationEngine('engine', value)).not.toThrow();
    for (const value of [true, ' ', 3, () => {}])
      expect(() => validateAnimation('a', value)).toThrow(/a/);
    expect(() => validateAnimationEngine('engine', 3)).toThrow(/engine/);
    for (const [timing, option] of [
      [{ duration: -1 }, 'duration'],
      [{ delay: 'x' }, 'delay'],
      [{ easing: '' }, 'easing'],
      [{ respectReducedMotion: 'yes' }, 'respectReducedMotion'],
    ] as const) {
      expect(() => validateAnimation('a', { show: { ...show, timing } })).toThrow(
        expect.objectContaining({ option: 'a.show.timing.' + option }),
      );
    }
    expect(() => validateAnimation('a', { show: { ...show, phase: 'hide' } })).toThrow(
      /a.show.phase/,
    );
  });
});
