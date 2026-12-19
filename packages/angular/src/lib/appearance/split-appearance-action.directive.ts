import { Directive, input } from '@angular/core';
import type { SplitAppearanceAction } from './split-appearance';

/** Binds a native custom button to the library action and its accessible state. */
@Directive({
  selector: 'button[splitAppearanceAction]',
  host: {
    type: 'button',
    '[attr.aria-label]': 'action()?.label',
    '[attr.title]': 'action()?.label',
    '[attr.aria-pressed]': 'action()?.pressed',
    '[attr.aria-expanded]': 'action()?.expanded',
    '[attr.aria-haspopup]': 'action()?.popup',
    '[attr.aria-hidden]': 'action()?.ariaHidden',
    '[attr.tabindex]': 'action()?.tabIndex',
    '[attr.data-gesture-axis]': 'action()?.gestureAxis',
    '[style.touch-action]': 'action()?.gestureAxis ? "none" : null',
    '[disabled]': '!action() || !!action()?.disabled',
    '(click)': 'action()?.run?.($event)',
    '(keydown)': 'action()?.keydown?.($event)',
    '(pointerdown)': 'start($event)',
    '(mousedown)': 'stopDrag($event)',
    '(pointermove)': 'action()?.pointermove?.($event)',
    '(pointerup)': 'action()?.pointerup?.($event)',
    '(pointercancel)': 'action()?.pointercancel?.($event)',
    '(lostpointercapture)': 'action()?.pointercancel?.($event)',
  },
})
export class SplitAppearanceActionDirective {
  readonly action = input.required<SplitAppearanceAction | undefined>({
    alias: 'splitAppearanceAction',
  });

  start(event: PointerEvent): void {
    this.stopDrag(event);
    this.action()?.pointerdown?.(event);
  }

  stopDrag(event: Event): void {
    if (this.action()?.stopDrag) event.stopPropagation();
  }
}
