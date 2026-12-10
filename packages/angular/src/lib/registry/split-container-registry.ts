import { Injectable, inject, type OnDestroy } from '@angular/core';
import { SplitContainerRegistry as CoreSplitContainerRegistry } from '@split-window/core';
import { SplitModeResolver } from '../modes/mode-resolver';
import { SPLIT_BODY_CONTAINERS, SPLIT_WINDOW_MODES } from '../tokens';
import type { SplitBodyContainersConfig, SplitContainerOptions } from '../types';

/** An injectable core registry configured by the Angular providers. */
@Injectable()
export class SplitContainerRegistry
  extends CoreSplitContainerRegistry<HTMLElement>
  implements OnDestroy
{
  constructor() {
    super(inject(SplitModeResolver));
    for (const modes of inject(SPLIT_WINDOW_MODES, { optional: true }) ?? []) {
      for (const [key, mode] of Object.entries(modes)) this.registerMode(key, mode);
    }
    const body = inject(SPLIT_BODY_CONTAINERS);
    if (body === true) this.useBodyContainers();
    else if (body) this.useBodyContainers(body);
  }

  override registerContainer(
    key: string,
    host: HTMLElement,
    options?: SplitContainerOptions,
  ): void {
    super.registerContainer(key, host, options);
  }

  override updateContainerOptions(key: string, options?: SplitContainerOptions): void {
    super.updateContainerOptions(key, options);
  }

  override useBodyContainers(config?: SplitBodyContainersConfig): void {
    super.useBodyContainers(config);
  }

  ngOnDestroy(): void {
    this.destroy();
  }
}
