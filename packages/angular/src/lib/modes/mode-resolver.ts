import { EnvironmentInjector, Injectable, Injector, inject } from '@angular/core';
import {
  SplitModeResolver as CoreResolver,
  type SplitResolvedMode as CoreResolvedMode,
} from '@split-window/core';
import { SPLIT_CONTAINER_DEFAULTS, SPLIT_WINDOW_CONFIG } from '../tokens';

export type SplitResolvedMode = CoreResolvedMode<HTMLElement, Document>;

@Injectable()
export class SplitModeResolver extends CoreResolver<HTMLElement, Document> {
  constructor() {
    const parent = inject(EnvironmentInjector);
    super(inject(SPLIT_WINDOW_CONFIG), inject(SPLIT_CONTAINER_DEFAULTS), (type) =>
      Injector.create({ providers: [{ provide: type, useClass: type }], parent }).get(type),
    );
  }
}
