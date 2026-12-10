import { describe, expect, it } from 'vitest';
import { Subscription, firstValueFrom, lastValueFrom, toArray } from 'rxjs';
import { SplitInvalidOptionError } from '../errors/errors.js';
import { flush, host, setup } from './helpers.js';

function ctx() {
  const s = setup();
  s.registry.registerContainer('a', host());
  s.registry.setDefaultContainer('a');
  return s;
}

describe('attachTo', () => {
  it('unsubscribing the subscription dismisses the tab', async () => {
    const { open } = ctx();
    const ref = open();
    const subscription = new Subscription();
    ref.attachTo(subscription);
    subscription.unsubscribe();
    expect(ref.isOpen).toBe(false);
    await expect(firstValueFrom(ref.result)).rejects.toBeUndefined();
  });

  it('dismissing the tab unsubscribes the subscription', async () => {
    const { open } = ctx();
    const ref = open();
    const subscription = new Subscription();
    ref.attachTo(subscription);
    await ref.dismiss('x');
    expect(subscription.closed).toBe(true);
  });

  it('closing the tab unsubscribes the subscription once the tab is hidden', async () => {
    const { open, engine } = ctx();
    engine.deferDestroy = true; // the container animates out: hidden comes later
    const ref = open();
    const subscription = new Subscription();
    ref.attachTo(subscription);
    await ref.close('ok');
    expect(subscription.closed).toBe(false);
    engine.finishDestroys();
    await flush();
    expect(subscription.closed).toBe(true);
    await expect(firstValueFrom(ref.result)).resolves.toBe('ok');
  });

  it('the returned link undoes the tie', async () => {
    const { open } = ctx();
    const a = open();
    const b = open();
    const first = new Subscription();
    const second = new Subscription();
    a.attachTo(first).unsubscribe();
    b.attachTo(second).unsubscribe();
    first.unsubscribe();
    expect(a.isOpen).toBe(true);
    await b.dismiss();
    expect(second.closed).toBe(false);
  });

  it('the tab stays open when canClose refuses the dismiss', async () => {
    const { open } = ctx();
    const ref = open({ canClose: () => false });
    const subscription = new Subscription();
    ref.attachTo(subscription);
    subscription.unsubscribe();
    await flush();
    expect(ref.isOpen).toBe(true);
  });

  it('a closed subscription dismisses the tab; a finished tab ends the subscription', async () => {
    const { open } = ctx();
    const a = open();
    const closed = new Subscription();
    closed.unsubscribe();
    a.attachTo(closed);
    expect(a.isOpen).toBe(false);

    const b = open();
    await b.close();
    const subscription = new Subscription();
    b.attachTo(subscription);
    expect(subscription.closed).toBe(true);
  });

  it('requires a subscription', () => {
    const { open } = ctx();
    const ref = open();
    expect(() => ref.attachTo(undefined as never)).toThrow(SplitInvalidOptionError);
    expect(() => ref.attachTo({} as never)).toThrow(SplitInvalidOptionError);
  });
});

describe('asRequest', () => {
  it('emits the close result and completes, asynchronously', async () => {
    const { open } = ctx();
    const ref = open();
    const values: unknown[] = [];
    const request = lastValueFrom(ref.asRequest<string>().pipe(toArray()));
    ref.asRequest().subscribe((value) => values.push(value));
    const closing = ref.close('ok');
    expect(values).toEqual([]); // asapScheduler
    await closing;
    expect(await request).toEqual(['ok']);
    expect(values).toEqual(['ok']);
  });

  it('completes without a value on dismiss', async () => {
    const { open } = ctx();
    const ref = open();
    const request = lastValueFrom(ref.asRequest().pipe(toArray()));
    await ref.dismiss('no');
    expect(await request).toEqual([]);
  });

  it('unsubscribing before the answer dismisses the tab', async () => {
    const { open } = ctx();
    const ref = open();
    const subscription = ref.asRequest().subscribe();
    expect(ref.isOpen).toBe(true);
    subscription.unsubscribe();
    expect(ref.isOpen).toBe(false);
    await expect(firstValueFrom(ref.result)).rejects.toBeUndefined();
  });

  it('answers from the result when the tab is already closed or rejected', async () => {
    const { open, registry } = ctx();
    const ref = open();
    await ref.close('done');
    expect(await firstValueFrom(ref.asRequest())).toBe('done');

    registry.registerContainer('full', host(), {
      maxTabs: 1,
      onFull: 'replace-oldest',
      onReject: 'cancel',
    });
    open({ containerKey: 'full', closable: false });
    const rejected = open({ containerKey: 'full' });
    expect(rejected.rejected).toBe(true);
    expect(await lastValueFrom(rejected.asRequest().pipe(toArray()))).toEqual([]);
  });
});

describe('prepared and persistent Content', () => {
  it('initializes without admission, detaches after exit, and uses a new result on reopen', async () => {
    const { controller, registry, engine } = ctx();
    registry.updateContainerOptions('a', { closeWhenEmpty: true });
    const ref = controller.create('draft', { persist: true });
    ref.setCanClose(() => false);
    const tab = engine.tabs.get(ref.id)!;
    const events: string[] = [];
    ref.attached.subscribe(({ containerKey, reason }) =>
      events.push(`attach:${containerKey}:${reason}`),
    );
    ref.detached.subscribe(({ containerKey, reason }) =>
      events.push(`detach:${containerKey}:${reason}`),
    );
    ref.hidden.subscribe(() => events.push('hidden'));
    ref.destroyed.subscribe({
      next: () => events.push('destroyed'),
      complete: () => events.push('complete'),
    });
    const result = firstValueFrom(ref.result);
    expect(tab.containerKey).toBeNull();
    expect(controller.hasOpenWindows()).toBe(false);
    expect(ref.open()).toBe(true);
    expect(ref.open()).toBe(false);
    expect(await ref.close('blocked')).toBe(false);
    ref.setCanClose(null);
    engine.deferDestroy = true;
    await ref.close('first');
    await expect(result).resolves.toBe('first');
    expect(ref.open()).toBe(false);
    expect(events).toEqual(['attach:a:open']);
    engine.finishDestroys();
    await flush();
    expect(events).toEqual(['attach:a:open', 'detach:a:close', 'hidden']);
    registry.registerContainer('b', host());
    expect(ref.open({ containerKey: 'b' })).toBe(true);
    expect(engine.tabs.get(ref.id)).toBe(tab);
    expect(tab.containerKey).toBe('b');
    const request = lastValueFrom(ref.asRequest().pipe(toArray()));
    const destroying = ref.destroy();
    await expect(request).resolves.toEqual([]);
    engine.finishDestroys();
    await destroying;
    expect(tab.destroyed).toBe(true);
    expect(ref.open()).toBe(false);
    expect(events.slice(-4)).toEqual(['detach:b:destroy', 'hidden', 'destroyed', 'complete']);
  });

  it('destroys an unopened ref and completes its streams', async () => {
    const { controller, engine } = setup();
    const ref = controller.create('draft');
    const handle = engine.tabs.get(ref.id);
    const destroyed = firstValueFrom(ref.destroyed);
    const result = lastValueFrom(ref.result.pipe(toArray()));
    const events = ref.attached.subscribe();
    await ref.destroy();
    await destroyed;
    expect(await result).toEqual([]);
    expect(events.closed).toBe(true);
    expect(handle?.destroyed).toBe(true);
    await ref.destroy();
  });

  it('retries cancelled admission, preserving the eager instance', async () => {
    const { controller, registry, engine, open } = ctx();
    registry.updateContainerOptions('a', { tabs: { max: 1, onReject: 'cancel' } });
    const taken = open();
    const ref = controller.create('draft', { containerKey: 'a' });
    const handle = engine.tabs.get(ref.id);
    expect(ref.open()).toBe(false);
    await expect(firstValueFrom(ref.result)).rejects.toBe('container-full');
    expect(ref.rejected).toBe(true);
    await taken.close();
    expect(ref.open()).toBe(true);
    expect(ref.rejected).toBe(false);
    expect(engine.tabs.get(ref.id)).toBe(handle);
    await ref.dismiss('second');
    await expect(firstValueFrom(ref.result)).rejects.toBe('second');
  });

  it('keeps refs detached when a pending destruction is observed during hidden', async () => {
    const { controller } = ctx();
    const ref = controller.create('draft', { persist: true });
    ref.open();
    let destroying: Promise<void> | undefined;
    ref.closed.subscribe(() => {
      destroying = ref.destroy();
    });
    ref.hidden.subscribe(() => expect(ref.open()).toBe(false));
    await ref.close();
    await destroying;
    expect(ref.open()).toBe(false);
  });

  it('drops a saved container or Panel when a new explicit destination is given', async () => {
    const { registry, controller, open } = ctx();
    registry.registerContainer('b', host());
    const a = open();
    const b = open({ containerKey: 'b' });
    const prepared = controller.create('note', {
      containerKey: 'a',
      panelKey: a.panelKey!,
      persist: true,
    });
    expect(prepared.open({ containerKey: 'b' })).toBe(true);
    expect(prepared.panelKey).toBe(b.panelKey);
    await prepared.close();
    expect(prepared.open({ panelKey: b.panelKey! })).toBe(true);
  });

  it('removes instances if preparation fails or the controller shuts down', async () => {
    const { controller, engine, open } = ctx();
    engine.failNextCreate = new Error('preparation failed');
    expect(() => controller.create('failed')).toThrow('preparation failed');
    const stored = controller.create('draft', { persist: true });
    const active = open({ persist: true });
    const storedDestroyed = firstValueFrom(stored.destroyed);
    const activeDestroyed = firstValueFrom(active.destroyed);
    await active.close();
    controller.destroy();
    await Promise.all([storedDestroyed, activeDestroyed]);
    expect(engine.connected).toBe(false);
  });
});
