import { Injectable, signal } from '@angular/core';
import type { SplitAppearance, SplitAppearanceTarget } from './split-appearance';

interface Registration {
  token: symbol | null;
  appearance: SplitAppearance;
}

const EMPTY_APPEARANCE: SplitAppearance = Object.freeze({});

function scopeKey(target: SplitAppearanceTarget): string {
  if (target === 'application') return target;
  if ('containerKey' in target) return `container:${target.containerKey}`;
  if ('panelKey' in target) return `panel:${target.panelKey}`;
  return `tab:${target.tabId}`;
}

function merge(first: SplitAppearance, next: SplitAppearance): SplitAppearance {
  return {
    className: [first.className, next.className].filter(Boolean).join(' '),
    variables: { ...first.variables, ...next.variables },
    actions: { ...first.actions, ...next.actions },
    panelTemplates: { ...first.panelTemplates, ...next.panelTemplates },
    tabTemplates: { ...first.tabTemplates, ...next.tabTemplates },
  };
}

/** Holds appearance for one SplitWindow provider and resolves it by scope. */
@Injectable()
export class SplitAppearanceRegistry {
  private readonly entries = signal(new Map<string, readonly Registration[]>());
  private readonly mergedEntries = new WeakMap<readonly Registration[], SplitAppearance>();
  private readonly mergedScopes = new WeakMap<
    SplitAppearance,
    WeakMap<SplitAppearance, SplitAppearance>
  >();

  /** Sets or clears the programmatic default at the target. */
  set(target: SplitAppearanceTarget, appearance?: SplitAppearance): void {
    this.update(scopeKey(target), null, appearance);
  }

  /** Registers a scoped override until the returned cleanup is called. */
  register(target: SplitAppearanceTarget, appearance: SplitAppearance): () => void {
    const key = scopeKey(target);
    const token = Symbol();
    this.update(key, token, appearance);
    return () => this.update(key, token);
  }

  /** Returns the overrides declared at this target, without its ancestors. */
  at(target: SplitAppearanceTarget): SplitAppearance {
    const entries = this.entries().get(scopeKey(target));
    if (!entries) return EMPTY_APPEARANCE;
    const saved = this.mergedEntries.get(entries);
    if (saved) return saved;
    const result = entries.reduce(
      (previous, entry) => merge(previous, entry.appearance),
      EMPTY_APPEARANCE,
    );
    this.mergedEntries.set(entries, result);
    return result;
  }

  /** Resolves the overrides from application down to the most specific target. */
  resolve(containerKey: string, panelKey?: string | null, tabId?: string): SplitAppearance {
    const container = this.mergeScopes(this.at('application'), this.at({ containerKey }));
    const panel = panelKey == null ? container : this.mergeScopes(container, this.at({ panelKey }));
    return tabId === undefined ? panel : this.mergeScopes(panel, this.at({ tabId }));
  }

  private mergeScopes(parent: SplitAppearance, child: SplitAppearance): SplitAppearance {
    if (parent === EMPTY_APPEARANCE) return child;
    if (child === EMPTY_APPEARANCE) return parent;
    let children = this.mergedScopes.get(parent);
    if (!children) {
      children = new WeakMap();
      this.mergedScopes.set(parent, children);
    }
    const saved = children.get(child);
    if (saved) return saved;
    const result = merge(parent, child);
    children.set(child, result);
    return result;
  }

  private update(key: string, token: Registration['token'], appearance?: SplitAppearance): void {
    this.entries.update((previous) => {
      const current = previous.get(key) ?? [];
      const others = current.filter((entry) => entry.token !== token);
      if (!appearance && current.length === others.length) return previous;

      const entries = new Map(previous);
      if (appearance) {
        const registration = { token, appearance };
        entries.set(key, token === null ? [registration, ...others] : [...others, registration]);
      } else if (others.length) {
        entries.set(key, others);
      } else {
        entries.delete(key);
      }
      return entries;
    });
  }
}
