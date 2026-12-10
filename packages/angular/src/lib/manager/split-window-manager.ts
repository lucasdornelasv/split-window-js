import { Injectable, inject, type OnDestroy } from '@angular/core';
import {
  SplitWindowManager as CoreSplitWindowManager,
  type SplitWindowRef,
} from '@split-window/core';
import { AngularSplitEngine } from '../engine/angular-split-engine';
import { SplitContainerRegistry } from '../registry/split-container-registry';
import { SPLIT_WINDOW_CONFIG } from '../tokens';
import type { SplitAngularTabOptions, SplitContent, SplitWindowOptions } from '../types';

/** Angular integration of the core manager, provided by `provideSplitWindows()`. */
@Injectable()
export class SplitWindowManager
  extends CoreSplitWindowManager<SplitContent, HTMLElement, SplitAngularTabOptions>
  implements OnDestroy
{
  declare readonly registry: SplitContainerRegistry;
  declare readonly engine: AngularSplitEngine;

  constructor() {
    super(inject(SplitContainerRegistry), inject(AngularSplitEngine), inject(SPLIT_WINDOW_CONFIG));
  }

  /** Backdrop clicks with the original Angular adapter mouse event. */
  get backdropClick() {
    return this.engine.backdropClick;
  }

  /** Opens an Angular component or template in a Panel. */
  override open<T = any>(
    content: SplitContent<T>,
    options?: SplitWindowOptions,
  ): SplitWindowRef<T> {
    return super.open(content, options ?? undefined) as SplitWindowRef<T>;
  }

  /** Prepares an Angular component or template for a later opening. */
  override create<T = any>(
    content: SplitContent<T>,
    options?: SplitWindowOptions,
  ): SplitWindowRef<T> {
    return super.create(content, options ?? undefined) as SplitWindowRef<T>;
  }

  ngOnDestroy(): void {
    this.destroy();
  }
}
