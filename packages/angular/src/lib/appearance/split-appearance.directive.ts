import { Directive, TemplateRef, contentChildren, effect, inject, input } from '@angular/core';
import { SplitContainerDirective } from '../directive/split-container.directive';
import { SplitAppearanceRegistry } from './split-appearance-registry';
import type {
  SplitAppearance,
  SplitAppearanceTarget,
  SplitPanelAppearanceContext,
  SplitPanelSlot,
  SplitTabAppearanceContext,
  SplitTabSlot,
} from './split-appearance';

/** Declares a typed template for a Panel or Container slot. */
@Directive({ selector: 'ng-template[splitPanelTemplate]' })
export class SplitPanelTemplateDirective {
  readonly splitPanelTemplate = input.required<SplitPanelSlot>();
  readonly template = inject<TemplateRef<SplitPanelAppearanceContext>>(TemplateRef);

  static ngTemplateContextGuard(
    _directive: SplitPanelTemplateDirective,
    _context: unknown,
  ): _context is SplitPanelAppearanceContext {
    return true;
  }
}

/** Declares a typed template for a Tab slot. */
@Directive({ selector: 'ng-template[splitTabTemplate]' })
export class SplitTabTemplateDirective {
  readonly splitTabTemplate = input.required<SplitTabSlot>();
  readonly template = inject<TemplateRef<SplitTabAppearanceContext>>(TemplateRef);

  static ngTemplateContextGuard(
    _directive: SplitTabTemplateDirective,
    _context: unknown,
  ): _context is SplitTabAppearanceContext {
    return true;
  }
}

/** Registers appearance and direct child templates for the host Container or an explicit target. */
@Directive({ selector: '[splitAppearance]' })
export class SplitAppearanceDirective {
  readonly splitAppearance = input<SplitAppearance, SplitAppearance | ''>(
    {},
    {
      transform: (value) => (value === '' ? {} : value),
    },
  );
  readonly splitAppearanceFor = input<SplitAppearanceTarget>();
  private readonly container = inject(SplitContainerDirective, { self: true, optional: true });
  private readonly registry = inject(SplitAppearanceRegistry);
  private readonly panels = contentChildren(SplitPanelTemplateDirective);
  private readonly tabs = contentChildren(SplitTabTemplateDirective);

  constructor() {
    effect((cleanup) => {
      const explicit = this.splitAppearanceFor();
      const containerKey = this.container?.splitContainer();
      const target = explicit ?? (containerKey === undefined ? undefined : { containerKey });
      if (target === undefined) return;

      const appearance = this.splitAppearance();
      cleanup(
        this.registry.register(target, {
          ...appearance,
          panelTemplates: {
            ...appearance.panelTemplates,
            ...Object.fromEntries(
              this.panels().map((slot) => [slot.splitPanelTemplate(), slot.template]),
            ),
          },
          tabTemplates: {
            ...appearance.tabTemplates,
            ...Object.fromEntries(
              this.tabs().map((slot) => [slot.splitTabTemplate(), slot.template]),
            ),
          },
        }),
      );
    });
  }
}
