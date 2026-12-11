import { provideBrowserGlobalErrorListeners, type ApplicationConfig } from '@angular/core';
import { provideRouter, withHashLocation } from '@angular/router';
import { provideSplitWindows } from '@split-window/angular';
import { CssSplitAnimationEngine } from '@split-window/css-animation';
import { KeyframesSplitAnimationEngine } from '@split-window/keyframes-animation';
import { routes } from './app.routes';
import { withPresets } from '@split-window/core/animations/presets';
import { slideAnim } from '@split-window/core/animations/slide';
import { DEMO_DIALOG_MODE } from './shared/dialog-mode';
import { POP_CSS_PRESET, POP_KEYFRAMES_PRESET } from './shared/pop-preset';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withHashLocation()),
    provideSplitWindows({
      // Minimal configuration: body-right as the default container and body-dialog for dialogs.
      bodyContainers: true,
      // Animation engines by name; an animated container without `engine` uses the first.
      // Both get a preset of their own, "pop", picked like the built-in ones.
      animationEngines: {
        css: new CssSplitAnimationEngine().addPreset('pop', POP_CSS_PRESET),
        keyframes: new KeyframesSplitAnimationEngine().addPreset('pop', POP_KEYFRAMES_PRESET),
      },
      animations: withPresets(),
      // Named modes used by the modes page and playground.
      modes: {
        'dialogo-demo': DEMO_DIALOG_MODE,
        drawer: {
          extends: 'overlay',
          size: '300px',
          panelClass: 'demo-drawer',
          animation: slideAnim({ show: { duration: 260 }, hide: { duration: 260 } }),
        },
      },
    }),
  ],
};
