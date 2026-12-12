import { describe, expect, it, vi } from 'vitest';
import {
  animationFrameOffsets,
  animationTiming,
  animationPhase,
  resolveAnimationPlan,
  SplitAnimationDescriptorRegistry,
  SplitAnimationEngine,
  type AnimationDescriptor,
  type AnimationPhasesDescriptor,
  type AnimationPlayer,
  type ResolvedAnimation,
  type SplitAnimationContext,
  type SplitAnimationFrame,
} from '../index.js';

import { withPresets } from '../animations/presets.js';

const presets = withPresets({
  slide: { attention: true },
  fade: { attention: true },
  scale: { attention: true },
  collapse: { attention: true },
  pulse: { attention: true },
});

function context(phase: SplitAnimationContext['phase'] = 'show'): SplitAnimationContext<string> {
  const from: SplitAnimationFrame = {
    rect: { x: 0, y: 0, width: 300, height: 200 },
    opacity: 0,
    hostSize: '0px',
    push: '0px',
  };
  return {
    phase,
    container: {} as never,
    layout: 'push',
    side: 'right',
    size: '300px',
    elements: { shell: 'panel', host: 'host', pushTarget: 'page', backdrop: 'shade' },
    from,
    to: { ...from, opacity: 1, hostSize: '300px', push: '300px' },
    properties: { host: 'width', push: 'padding-right' },
    options: {
      preset: 'slide',
      distance: '100%',
      origin: 'right',
      scale: 0.9,
      respectReducedMotion: true,
    },
    signal: { aborted: false, addEventListener: vi.fn() },
    started: vi.fn(),
    progress: vi.fn(),
    reducedMotion: false,
  };
}

describe('shared animation descriptors', () => {
  it('resolves a registered descriptor per execution and leaves other phases idle', () => {
    const registry = new SplitAnimationDescriptorRegistry<string>();
    const attention = vi.fn((ctx: SplitAnimationContext<string>) => [
      {
        target: 'shell' as const,
        frames: [
          { transform: 'none' },
          { transform: `translateX(${ctx.size})` },
          { transform: 'none' },
        ],
      },
    ]);
    const descriptor: AnimationDescriptor<'attention', string> = {
      phase: 'attention',
      describe: attention,
    };
    registry.register('attention', descriptor);
    expect(registry.get('missing')).toBeUndefined();
    expect(registry.get('attention')).toBe(descriptor);
    const ctx = context('attention');
    const result = resolveAnimationPlan(
      ctx,
      animationPhase(registry.get('attention'), 'attention')!,
    );
    expect(attention).toHaveBeenCalledWith(ctx);
    expect(result.tracks).toEqual([
      {
        element: 'panel',
        frames: [{ transform: 'none' }, { transform: 'translateX(300px)' }, { transform: 'none' }],
      },
    ]);
    expect(resolveAnimationPlan(context(), descriptor).tracks).toEqual([]);
  });

  it('validates registry entries and lets applications replace a custom definition', () => {
    const registry = new SplitAnimationDescriptorRegistry();
    for (const name of [' ', undefined as never]) {
      expect(() => registry.register(name, {})).toThrow(/animations/);
    }
    for (const definition of [null, [], true]) {
      expect(() => registry.register('named', definition as never)).toThrow(/animations.named/);
    }
    expect(() => registry.register('named', { hide: 'slide' } as never)).toThrow(
      /animations.named.hide/,
    );
    expect(registry.get('slide')).toBeUndefined();
    registry.register('slide', presets.slide);
    registry.register('named', {});
    const replacement = { show: { phase: 'show', describe: () => [] } } as const;
    registry.register('named', replacement);
    expect(registry.get('named')).toBe(replacement);
  });

  it('plans shell, synchronized layout and a shared backdrop fade', () => {
    const ctx = context();
    expect(resolveAnimationPlan(ctx, presets.slide.show!).tracks).toEqual([
      { element: 'panel', frames: [{ transform: 'translateX(100%)' }, { transform: 'none' }] },
      { element: 'host', frames: [{ width: '0px' }, { width: '300px' }] },
      { element: 'page', frames: [{ 'padding-right': '0px' }, { 'padding-right': '300px' }] },
      { element: 'shade', frames: [{ opacity: 0 }, { opacity: 1 }] },
    ]);
    const hide = { ...context('hide'), properties: { host: null, push: null } as const };
    expect(resolveAnimationPlan(hide, presets.collapse.hide!).tracks).toHaveLength(2);
    expect(resolveAnimationPlan(hide, presets.fade.hide!).tracks.at(-1)?.frames).toEqual([
      { opacity: 1 },
      { opacity: 0 },
    ]);
    expect(resolveAnimationPlan(ctx, presets.none.show!).tracks).toEqual([]);
  });

  it('keeps attention on the shell and supports an explicit layout track on show', () => {
    const specification: AnimationPhasesDescriptor<string> = {
      show: {
        phase: 'show',
        describe: () => [{ target: 'host', frames: [{ width: '100px' }] }],
        animateLayout: true,
      },
      attention: {
        phase: 'attention',
        describe: () => [{ target: 'host', frames: [{ width: '100px' }] }],
      },
    };
    const ctx = context();
    expect(
      resolveAnimationPlan(ctx, specification.show!).tracks.find(
        (track) => track.element === 'host',
      )?.frames,
    ).toEqual([{ width: '100px' }]);
    expect(resolveAnimationPlan(context('attention'), specification.attention!).tracks).toEqual([]);
    for (const preset of ['fade', 'scale', 'pulse', 'collapse', 'slide'] as const) {
      const plan = resolveAnimationPlan(context('attention'), presets[preset].attention!);
      expect(plan.tracks.map((track) => track.element)).toEqual(['panel']);
      expect(plan.tracks[0].frames).toHaveLength(3);
    }
    expect(
      resolveAnimationPlan(
        {
          ...ctx,
          elements: { ...ctx.elements, backdrop: null, pushTarget: null },
        },
        presets.slide.show!,
      ).tracks,
    ).toHaveLength(2);
  });

  it('uses the drag displacement as the beginning of slide and composes it with other descriptors', () => {
    const ctx = { ...context('hide'), gesture: { from: { x: 24, y: 0 }, to: { x: 300, y: 0 } } };
    expect(resolveAnimationPlan(ctx, presets.slide.hide!).tracks[0].frames).toEqual([
      { transform: 'translate(24px, 0px)' },
      { transform: 'translate(300px, 0px)' },
    ]);
    expect(resolveAnimationPlan(ctx, presets.fade.hide!).tracks[0].frames).toEqual([
      { opacity: 1, translate: '24px 0px' },
      { opacity: 0, translate: '300px 0px' },
    ]);
    for (const tracks of [[], [{ target: 'shell' as const, frames: [{ opacity: 0 }] }]]) {
      const plan = resolveAnimationPlan(ctx, { phase: 'hide', describe: () => tracks });
      expect(plan.tracks[0].frames).toHaveLength(2);
      expect(plan.tracks[0].frames[1]?.translate).toBe('300px 0px');
    }
    expect(resolveAnimationPlan(ctx, presets.none.hide!).tracks).toEqual([]);
  });

  it('builds fresh preset definitions with independent settings for each phase', () => {
    const defaults = withPresets();
    const configured = withPresets({
      slide: {
        show: { origin: 'left', distance: 40, animateLayout: false, duration: 320 },
        hide: false,
      },
      fade: { hide: { from: 0.8, to: 0.3, delay: 10 } },
      scale: { attention: { origin: 'top', from: 1, to: 0.8, returnTo: 1.1 } },
      collapse: { show: { origin: 'bottom', from: 0.25, to: 0.5 } },
      pulse: { attention: { fromScale: 1, peakScale: 1.2, toScale: 1.1, peakAt: 0.7 } },
      none: { attention: true },
    });
    expect(Object.keys(configured)).toEqual(Object.keys(defaults));
    expect(defaults.slide.hide).toBeDefined();
    expect(configured.slide.hide).toBeUndefined();
    expect(defaults.scale.attention).toBeUndefined();
    const slide = resolveAnimationPlan(context(), configured.slide.show!);
    expect(slide.timing.duration).toBe(320);
    expect(slide.tracks.map(({ element }) => element)).toEqual(['panel', 'shade']);
    expect(slide.tracks[0].frames[0].transform).toBe('translateX(-40px)');
    const fade = resolveAnimationPlan(context('hide'), configured.fade.hide!);
    expect(fade.timing.delay).toBe(10);
    expect(fade.tracks[0].frames).toEqual([{ opacity: 0.8 }, { opacity: 0.3 }]);
    const scale = resolveAnimationPlan(context('attention'), configured.scale.attention!);
    expect(scale.tracks[0].frames.at(-1)).toEqual({
      transform: 'scale(1.1)',
      transformOrigin: 'center top',
    });
    const collapse = resolveAnimationPlan(context(), configured.collapse.show!);
    expect(collapse.tracks[0].frames).toEqual([
      { 'clip-path': 'inset(75% 0px 0px 0px)' },
      { 'clip-path': 'inset(50% 0px 0px 0px)' },
    ]);
    const pulse = resolveAnimationPlan(context('attention'), configured.pulse.attention!);
    expect(pulse.tracks[0].frames[1]).toMatchObject({ offset: 0.7, transform: 'scale(1.2)' });
    expect(resolveAnimationPlan(context('attention'), configured.none.attention!).tracks).toEqual(
      [],
    );
    expect(() => withPresets({ slide: { show: { distance: -1 } } })).toThrow(/slide.distance/);
    expect(() => withPresets({ fade: { hide: { from: -0.1 } } })).toThrow(/fade.opacity/);
    expect(() => withPresets({ scale: { show: { from: 0 } } })).toThrow(/scale.factor/);
    expect(() => withPresets({ pulse: { show: { peakAt: 2 } } })).toThrow(/pulse.peakAt/);
  });

  it('reverses all explosion trajectories on show', () => {
    const { explode } = withPresets();
    const show = resolveAnimationPlan(context(), explode.show!);
    const hide = resolveAnimationPlan(context('hide'), explode.hide!);
    expect(show.fragments?.pieces).toHaveLength(16);
    expect(show.fragments?.pieces).toEqual(
      hide.fragments?.pieces.map((frames) => [...frames].reverse()),
    );
    expect(show.timing.duration).toBe(520);
  });

  it('shares a single motion grid across repeated 100×100 explosions', () => {
    const { explode } = withPresets({
      explode: { attention: { rows: 100, columns: 100, count: 100 } },
    });
    const plan = resolveAnimationPlan(context('attention'), explode.attention!);
    expect(plan.grid?.tiles).toHaveLength(10000);
    expect(plan.fragments?.pieces).toHaveLength(0);
    expect(plan.tracks[0].frames).toHaveLength(201);
  });

  it('uses rectangular grids, pixel distances and rotation for explode', () => {
    const { explode } = withPresets({
      explode: { hide: { rows: 1, columns: 2, distance: 200, rotation: 360 } },
    });
    const pieces = resolveAnimationPlan(context('hide'), explode.hide!).fragments!.pieces;
    expect(pieces).toHaveLength(2);
    expect(pieces[0][0].clipPath).toBe('inset(0% 50% 0% 0%)');
    expect(pieces[0][1].transform).toContain('translate(-200px,');
    expect(pieces[0][1].transform).toContain('rotate(360deg)');
    expect(pieces[1][1].transform).toContain('rotate(-360deg)');
    for (const show of [
      { rows: 0 },
      { columns: 101 },
      { rows: 101 },
      { rows: 1.5 },
      { distance: -1 },
      { rotation: Infinity },
    ])
      expect(() => withPresets({ explode: { show } })).toThrow(/explode/);
  });

  it('reassembles every fragment after each attention explosion', () => {
    const { explode } = withPresets({ explode: { attention: { count: 2, duration: 1600 } } });
    const plan = resolveAnimationPlan(context('attention'), explode.attention!);
    expect(plan.timing.duration).toBe(1600);
    expect(plan.fragments?.pieces).toHaveLength(16);
    for (const frames of plan.fragments!.pieces) {
      expect(frames).toHaveLength(5);
      expect(frames[0]).toEqual(frames[2]);
      expect(frames[2]).toEqual(frames[4]);
      expect(frames[1].opacity).toBe(0);
      expect(frames[3].opacity).toBe(0);
    }
    expect(plan.tracks[0].frames.map((f) => f.opacity)).toEqual([1, 0, 1, 0, 1]);
    const single = withPresets({ explode: { attention: true } }).explode.attention!;
    expect(resolveAnimationPlan(context('attention'), single).fragments?.pieces[0]).toHaveLength(3);
    for (const count of [0, 1.5, 101, Infinity])
      expect(() => withPresets({ explode: { attention: { count } } })).toThrow(/explode.count/);
  });

  it('fits multiple pulses into one phase and applies peakAt to each pulse', () => {
    const { pulse } = withPresets({ pulse: { show: { count: 2, duration: 600, peakAt: 0.25 } } });
    const plan = resolveAnimationPlan(context(), pulse.show!);
    expect(plan.timing.duration).toBe(600);
    expect(plan.tracks[0].frames.map(({ offset, transform }) => [offset, transform])).toEqual([
      [0, 'scale(1)'],
      [0.125, 'scale(1.04)'],
      [0.5, 'scale(1)'],
      [0.625, 'scale(1.04)'],
      [1, 'scale(1)'],
    ]);
    for (const count of [0, 1.5, 101, Infinity])
      expect(() => withPresets({ pulse: { hide: { count } } })).toThrow(/pulse.count/);
  });

  it('uses explicit timing and interpolates offsets before engine execution', () => {
    const ctx = context();
    expect(
      animationTiming({
        ...ctx,
        options: { ...ctx.options, duration: 420, delay: 30, easing: 'linear' },
      }),
    ).toEqual({
      duration: 420,
      delay: 30,
      easing: 'linear',
    });
    expect(animationFrameOffsets([])).toEqual([]);
    expect(animationFrameOffsets([{}])).toEqual([1]);
    expect(animationFrameOffsets([{}, {}, { offset: 0.6 }, {}, {}])).toEqual([0, 0.3, 0.6, 0.8, 1]);
  });

  it('passes the resolved plan to play and reports the same player to the caller', () => {
    class Engine extends SplitAnimationEngine<string> {
      readonly player: AnimationPlayer = { finished: undefined, cancel: vi.fn(), dispose: vi.fn() };
      override play = vi.fn((_plan: ResolvedAnimation<string>) => this.player);
    }
    const ctx = context('attention');
    const engine = new Engine();
    const descriptor: AnimationDescriptor<'attention', string> = {
      phase: 'attention',
      describe: () => [
        { target: 'shell', frames: [{ opacity: 1 }, { opacity: 0.5 }, { opacity: 1 }] },
      ],
    };
    expect(engine.start(ctx, descriptor)).toBe(engine.player);
    expect(engine.play).toHaveBeenCalledWith(resolveAnimationPlan(ctx, descriptor));
    expect(ctx.started).toHaveBeenCalledOnce();
    engine.animate(ctx, descriptor);
    engine.cleanup(ctx);
    expect(engine.player.dispose).toHaveBeenCalledOnce();
    expect(() => engine.start({ ...ctx, options: { ...ctx.options, preset: 'unknown' } })).toThrow(
      /unknown/,
    );
    expect(() =>
      new (class extends SplitAnimationEngine<string> {})().start(ctx, descriptor),
    ).toThrow(/animation.engine/);
  });
});
