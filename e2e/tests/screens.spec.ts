import { expect, test, type Page } from '@playwright/test';
import { container, gotoPage, tab, tabLabels, tabRole } from './helpers';

test.describe('Início rápido', () => {
  test('opens tabs in body-right with numbering', async ({ page }) => {
    await gotoPage(page, 'inicio');
    await page.locator('[data-action="open-note"]').click();
    await page.locator('[data-action="open-note"]').click();
    await expect(page.locator('.split-body-host--right')).toBeVisible();
    await expect(tabLabels(page, 'body-right')).toHaveText(['Nota', 'Nota (2)']);
    await expect(tabRole(page, 'body-right', 'Nota (2)')).toHaveAttribute('aria-selected', 'true');
  });

  test('the body container closes when its last tab closes', async ({ page }) => {
    await gotoPage(page, 'inicio');
    await page.locator('[data-action="open-note"]').click();
    await container(page, 'body-right').locator('.split-tab__close').click();
    await expect(page.locator('.split-body-host--right')).toBeHidden();
  });

  test('a tab as a request: setInputData updates it and close emits the result', async ({
    page,
  }) => {
    await gotoPage(page, 'inicio');
    await page.locator('[data-action="open-request"]').click();
    const body = container(page, 'body-right');
    await expect(page.locator('[data-field="request-status"]')).toHaveText('aguardando');
    await expect(body.locator('.note__text')).toHaveText('Aguardando resposta');
    await page.locator('[data-action="update-inputs"]').click();
    await expect(body.locator('.note__text')).toContainText('Atualizado às');
    await body.locator('.note__close').click();
    await expect(page.locator('[data-field="request-result"]')).toHaveText('done');
    await expect(page.locator('[data-field="request-status"]')).toHaveText('concluída');
  });

  test('a tab as a request completes without a value when dismissed', async ({ page }) => {
    await gotoPage(page, 'inicio');
    await page.locator('[data-action="open-request"]').click();
    await container(page, 'body-right').locator('.split-tab__close').click();
    await expect(page.locator('[data-field="request-status"]')).toHaveText('concluída');
    await expect(page.locator('[data-field="request-result"]')).toHaveText('—');
  });
});

test.describe('Containers', () => {
  test('opens in each container and in the default one', async ({ page }) => {
    await gotoPage(page, 'containers');
    await page.locator('[data-action="open-left"]').click();
    await page.locator('[data-action="open-right"]').click();
    await page.locator('[data-action="open-code"]').click();
    await expect(tabLabels(page, 'esquerdo')).toHaveText(['esquerdo']);
    await expect(tabLabels(page, 'direito')).toHaveText(['direito']);
    await expect(tabLabels(page, 'programatico')).toHaveText(['programatico']);
    await page.locator('[data-field="default"]').selectOption('esquerdo');
    await page.locator('[data-action="open-default"]').click();
    await expect(tabLabels(page, 'esquerdo')).toHaveText(['esquerdo', 'Padrão']);
  });
});

test.describe('Containers do body', () => {
  test('reconfigures the sides and the default', async ({ page }) => {
    await gotoPage(page, 'body');
    await expect(page.locator('[data-open-side="left"]')).toBeDisabled();
    await page.locator('[data-config="full"]').click();
    await expect(page.locator('[data-field="default"]')).toHaveText('body-left');
    await page.locator('[data-open-side="bottom"]').click();
    await page.locator('[data-open-side="left"]').click();
    await expect(page.locator('.split-body-host--left')).toBeVisible();
    await expect(page.locator('.split-body-host--bottom')).toBeVisible();
    // back to the minimal config: left and bottom are disabled and their tabs dismissed.
    // The body-left panel now covers the buttons, as a fixed side panel does.
    await page.locator('[data-config="minimal"]').dispatchEvent('click');
    await expect(page.locator('.split-body-host--left')).toHaveCount(0);
    await expect(page.locator('[data-open-side="left"]')).toBeDisabled();
  });

  test('backdrop', async ({ page }) => {
    await gotoPage(page, 'body');
    await page.locator('[data-config="backdrop"]').click();
    await page.locator('[data-open-side="right"]').click();
    await expect(page.locator('.split-body-backdrop')).toBeVisible();
  });
});

test.describe('Modos e animação', () => {
  test('push grows the host and shrinks the content; the last tab stays while it leaves', async ({
    page,
  }) => {
    await gotoPage(page, 'modos');
    const host = page.locator('[data-host="modo-push"]');
    const content = host.locator('xpath=preceding-sibling::div[1]');
    const before = (await content.boundingBox())!.width;
    expect((await host.boundingBox())!.width).toBe(0);
    await page.locator('[data-action="open-push"]').click();
    await expect(container(page, 'modo-push')).toBeVisible();
    await expect.poll(async () => (await host.boundingBox())!.width).toBe(320);
    expect((await content.boundingBox())!.width).toBeLessThan(before);
    // Closing the last tab: the panel animates out with the tab still on screen.
    await container(page, 'modo-push').locator('.split-tab__close').click();
    await expect(container(page, 'modo-push')).toHaveClass(/split-container--leaving/);
    await expect(tabLabels(page, 'modo-push')).toHaveText(['Aba 1']);
    await expect(container(page, 'modo-push')).toBeHidden();
    await expect.poll(async () => (await host.boundingBox())!.width).toBe(0);
  });

  test('overlay floats over the content without taking space', async ({ page }) => {
    await gotoPage(page, 'modos');
    const host = page.locator('[data-host="modo-overlay"]');
    await page.locator('[data-action="open-overlay"]').click();
    await expect(container(page, 'modo-overlay')).toBeVisible();
    expect((await host.boundingBox())!.width).toBe(0);
    await expect
      .poll(async () => (await container(page, 'modo-overlay').boundingBox())!.width)
      .toBe(320);
  });

  test('a body container in push pads the page while open', async ({ page }) => {
    await gotoPage(page, 'body');
    await page.locator('[data-config="push"]').click();
    await page.locator('[data-open-side="right"]').click();
    await expect(page.locator('.split-body-host--right')).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.body).paddingRight))
      .toBe('360px');
    await container(page, 'body-right').locator('.split-tab__close').click();
    await expect(page.locator('.split-body-host--right')).toBeHidden();
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.body).paddingRight))
      .toBe('0px');
  });

  test('the two dialog examples inherit and override the named mode limit', async ({ page }) => {
    await gotoPage(page, 'modos');
    await page.locator('[data-action="dialog-viewport"]').click();
    const modal = page.getByRole('dialog', { name: 'dialog-viewport' });
    await expect(modal).toHaveAttribute('aria-modal', 'true');
    await expect(tabLabels(page, 'dialog-viewport')).toHaveText(['Aba 1']);
    await expect(modal).not.toHaveClass(/split-animating/);
    await page.mouse.click(8, 8);
    const log = page.locator('[data-log="transitions"]');
    await expect(log).toContainText('dialog-viewport: backdropClick');
    await expect(log).toContainText('dialog-viewport: attention done');
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();

    await page.locator('[data-action="dialog-parent"]').click();
    const anchored = page.getByRole('dialog', { name: 'dialog-parent' });
    await expect(tabLabels(page, 'dialog-parent')).toHaveText(['Aba 1', 'Aba 2']);
    await expect(anchored).not.toHaveClass(/split-animating/);
    const area = (await page.locator('[data-dialog-area]').boundingBox())!;
    const panel = (await anchored.boundingBox())!;
    expect(area.x + area.width - panel.x - panel.width).toBeCloseTo(17);
    expect(area.y + area.height - panel.y - panel.height).toBeCloseTo(17);
  });

  test('stacks inline panels and shows tabs only when a panel gets a second content', async ({
    page,
  }) => {
    await gotoPage(page, 'modos');
    const open = page.locator('[data-action="open-stack-inline"]');
    await open.click();
    const panels = page.locator('[data-host="pilha-inline"] split-container');
    await expect(panels).toHaveCount(1);
    await expect(panels.first().getByRole('tablist')).toHaveCount(0);
    await open.click();
    await expect(panels).toHaveCount(2);
    await open.click();
    await expect(panels).toHaveCount(2);
    await expect(panels.first().getByRole('tab')).toHaveCount(2);
    await expect(panels.last().getByRole('tab')).toHaveCount(0);
    await panels.first().locator('.split-tab__close').first().click();
    await expect(panels.first().getByRole('tablist')).toHaveCount(0);
  });

  test('drags a content by its handle between two panels of the same stack', async ({ page }) => {
    await gotoPage(page, 'modos');
    const open = page.locator('[data-action="open-stack-inline"]');
    await open.click();
    await open.click();
    const panels = page.locator('[data-host="pilha-inline"] split-container');
    await expect(panels).toHaveCount(2);
    const targetKey = await panels.last().getAttribute('data-panel-key');
    await page.locator('[data-host="pilha-inline"]').scrollIntoViewIfNeeded();
    const source = (await panels
      .first()
      .getByRole('button', { name: 'Mover conteúdo' })
      .boundingBox())!;
    const target = (await panels.last().locator('.split-content').boundingBox())!;
    await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
    await page.mouse.down();
    await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 24 });
    await page.mouse.up();
    await expect(panels).toHaveCount(1);
    await expect(panels.first()).toHaveAttribute('data-panel-key', targetKey!);
    await expect(panels.first().getByRole('tab')).toHaveCount(2);
  });

  test('switches a body push panel to dialog and back without replacing its contents', async ({
    page,
  }) => {
    await gotoPage(page, 'modos');
    const open = page.locator('[data-action="body-push"]');
    await open.click();
    const source = container(page, 'body-right');
    const panelKey = await source.getAttribute('data-panel-key');
    expect(panelKey).toBeTruthy();
    const panel = page.locator(`split-container[data-panel-key="${panelKey}"]`);
    await open.click();
    await expect(panel.getByRole('tab')).toHaveCount(2);
    await panel.locator('textarea:visible').fill('mantido na transferência');

    await panel.getByRole('button', { name: 'Opções do painel' }).click();
    await page.getByRole('menuitem', { name: 'dialog', exact: true }).click();
    await expect(panel).toHaveAttribute('data-container-key', 'body-right');
    await expect(panel).toHaveAttribute('role', 'dialog');
    await expect(panel.getByRole('tab')).toHaveCount(2);
    await expect(panel.locator('textarea:visible')).toHaveValue('mantido na transferência');
    await expect
      .poll(() => page.locator('body').evaluate((el) => getComputedStyle(el).paddingRight))
      .toBe('0px');

    await panel.getByRole('button', { name: 'Opções do painel' }).click();
    await page.getByRole('menuitem', { name: 'Padrão do Container', exact: true }).click();
    await expect(panel).toHaveAttribute('data-container-key', 'body-right');
    await expect(panel.locator('textarea:visible')).toHaveValue('mantido na transferência');
    await expect
      .poll(() => page.locator('body').evaluate((el) => getComputedStyle(el).paddingRight))
      .toBe('360px');
  });

  test('opens independent body dialogs using the default stack', async ({ page }) => {
    await gotoPage(page, 'modos');
    const open = page.locator('[data-action="open-stack-dialog"]');
    await open.click();
    await expect(page.getByRole('dialog', { name: 'body-dialog' })).toHaveCount(1);
    // The open dialog blocks the backdrop. Reopen from within the app's event handler.
    await open.dispatchEvent('click');
    const dialogs = page.getByRole('dialog', { name: 'body-dialog' });
    await expect(dialogs).toHaveCount(2);
    await expect(dialogs.last().getByRole('tablist')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(dialogs).toHaveCount(1);
  });

  test('the guide example matches the generated code', async ({ page }) => {
    await gotoPage(page, 'playground');
    await page.locator('[data-edit="body-right"]').click();
    await page.locator('[data-field="animation"]').check();
    await page.locator('[data-field="engine"]').selectOption('css');
    for (const phase of ['show', 'hide']) {
      await page.locator(`[data-field="${phase}-duration"]`).fill('300');
    }
    await page.locator('[data-field="show-preset"]').selectOption('fade');
    await page.locator('[data-field="show-easing"]').selectOption('spring');
    await page.locator('[data-field="hide-preset"]').selectOption('slide');
    await page.locator('[data-field="hide-origin"]').selectOption('bottom');
    await page.locator('[data-field="hide-distance"]').fill('40');
    const code = page.locator('demo-example[data-example="playground"] pre code');
    for (const snippet of [
      "import { provideSplitWindows, spring } from '@split-window/angular';",
      "import { fadeOnShowAnim } from '@split-window/core/animations/fade';",
      "import { slideAnim, slideOnHideAnim } from '@split-window/core/animations/slide';",
      "animationEngine: 'css'",
      'show: fadeOnShowAnim({',
      'easing: spring(),',
      'hide: slideOnHideAnim({',
      "origin: 'bottom',",
      'distance: 40,',
    ])
      await expect(code).toContainText(snippet);
  });

  // collapse: a curtain. The panel stays still in its final place and shows from the edge
  // on the content side; in the body push, the shown part is the space the page gave.
  const collapseCases = [
    ['css', 'body-right', 'push'],
    ['keyframes', 'body-right', 'push'],
    ['css', 'body-right', 'overlay'],
    ['keyframes', 'body-right', 'overlay'],
    ['css', 'direito', 'push'],
    ['css', 'direito', 'overlay'],
  ] as const;
  for (const [engine, key, mode] of collapseCases) {
    test(`collapse reveals the panel like a curtain (${key}, ${mode}, ${engine})`, async ({
      page,
    }) => {
      await gotoPage(page, 'playground');
      if (key === 'direito') await page.locator('[data-enable="direito"]').check();
      await page.locator(`[data-edit="${key}"]`).click();
      await page.locator('[data-field="mode"]').selectOption(mode);
      await page.locator('[data-field="size"]').fill('300px');
      if (key === 'direito') await page.locator('[data-field="closeWhenEmpty"]').check();
      await page.locator('[data-field="animation"]').check();
      await page.locator('[data-field="engine"]').selectOption(engine);
      for (const phase of ['show', 'hide']) {
        await page.locator(`[data-field="${phase}-preset"]`).selectOption('collapse');
        await page.locator(`[data-field="${phase}-duration"]`).fill('800');
      }
      await page.locator('[data-field="target"]').selectOption(key);
      // Read the panel and push layout at fixed points in each transition.
      await page.evaluate((containerKey) => {
        type Sample = { right: number; shown: number; pushed: number };
        const w = window as unknown as { samples: Sample[] };
        w.samples = [];
        const sampled = new WeakSet<Animation>();
        const start = parseFloat(getComputedStyle(document.body).paddingRight);
        // A clip-path inset component: px, % of the width or calc(% + px).
        const length = (value: string, width: number) => {
          const percent = /(-?[\d.]+)%/.exec(value);
          const px = /(-?[\d.]+)px/.exec(value);
          return (percent ? (Number(percent[1]) * width) / 100 : 0) + (px ? Number(px[1]) : 0);
        };
        const sampleTransition = () => {
          const shell = document.querySelector<HTMLElement>(
            `split-container[data-container-key="${containerKey}"]`,
          );
          const host = shell?.parentElement;
          if (!host || !shell.classList.contains('split-animating')) return;
          const [motion] = shell.getAnimations();
          if (!motion || sampled.has(motion)) return;
          sampled.add(motion);
          const animations = [motion, ...host.getAnimations(), ...document.body.getAnimations()];
          const times = animations.map((animation) => animation.currentTime);
          const { delay, activeDuration } = motion.effect!.getComputedTiming();
          try {
            for (const animation of animations) animation.pause();
            for (const progress of [0.25, 0.5, 0.75]) {
              const time = Number(delay ?? 0) + Number(activeDuration) * progress;
              for (const animation of animations) animation.currentTime = time;
              const rect = shell.getBoundingClientRect();
              const clip = getComputedStyle(shell).clipPath;
              const parts = clip.startsWith('inset(')
                ? clip.slice(6, -1).split(/ (?![^(]*\))/)
                : [];
              // inset(top right bottom left): the left inset hides the content side.
              const hidden = parts.length === 4 ? length(parts[3], rect.width) : 0;
              // A host in push clips the panel itself.
              const hostRect = host.getBoundingClientRect();
              const clipped = Math.max(
                0,
                Math.min(rect.right, hostRect.right) - Math.max(rect.left, hostRect.left),
              );
              const shown =
                parts.length === 4 ? rect.width - hidden : Math.min(clipped, rect.width);
              w.samples.push({
                right: rect.right,
                shown,
                pushed: parseFloat(getComputedStyle(document.body).paddingRight) - start,
              });
            }
          } finally {
            animations.forEach((animation, index) => {
              animation.currentTime = times[index] ?? 0;
              animation.play();
            });
          }
        };
        new MutationObserver(sampleTransition).observe(document.body, {
          subtree: true,
          attributes: true,
          attributeFilter: ['class'],
        });
      }, key);
      const shell = container(page, key);
      await page.locator('[data-action="open"]').click();
      await expect(tabLabels(page, key)).toHaveText(['Nova aba']);
      await expect(shell).not.toHaveClass(/split-animating/);
      const readSamples = () =>
        page.evaluate(
          () =>
            (window as unknown as { samples: { right: number; shown: number; pushed: number }[] })
              .samples,
        );
      const opening = await readSamples();
      const openRight = await shell.evaluate((el) => el.getBoundingClientRect().right);
      await page.locator('[data-action="dismiss-all"]').click();
      await expect(shell).toBeHidden();

      const samples = await readSamples();
      const closing = samples.slice(opening.length);
      const isPartial = (s: (typeof samples)[number]) => s.shown > 5 && s.shown < 295;
      expect(opening.some(isPartial)).toBe(true);
      expect(closing.some(isPartial)).toBe(true);
      expect(opening.at(-1)!.shown - opening[0].shown).toBeGreaterThan(5);
      expect(closing[0].shown - closing.at(-1)!.shown).toBeGreaterThan(5);
      // The panel does not move: it is always at its final place.
      for (const s of samples) expect(Math.abs(s.right - openRight)).toBeLessThan(2);
      // In the body push, the shown part is the space the page gave.
      if (key === 'body-right' && mode === 'push') {
        for (const s of samples.filter(isPartial)) {
          expect(Math.abs(s.shown - s.pushed)).toBeLessThan(20);
        }
      }
    });
  }

  test('validates and exports the new animation options in the Playground', async ({ page }) => {
    await gotoPage(page, 'playground');
    const field = (key: string) => page.locator(`[data-field="${key}"]`);
    const generated = page.locator('demo-example[data-example="playground"] pre code');
    await field('animation').check();
    await field('show-preset').selectOption('iris');
    await field('show-toRadius').fill('red');
    await expect(field('show-toRadius')).toHaveAttribute('aria-invalid', 'true');
    await expect(generated).not.toContainText("toRadius: 'red'");
    await field('show-toRadius').fill('calc(100% + 10px)');
    await expect(field('show-toRadius')).not.toHaveAttribute('aria-invalid', 'true');
    await expect(generated).toContainText('@split-window/core/animations/iris');
    await expect(generated).toContainText("toRadius: 'calc(100% + 10px)'");

    await field('show-preset').selectOption('stretch');
    await field('show-fromScale').fill('0.005');
    await expect(generated).toContainText('@split-window/core/animations/stretch');
    await expect(generated).toContainText('fromScale: 0.005');

    await field('show-preset').selectOption('lift');
    await field('show-color').fill('inherit');
    await expect(field('show-color')).toHaveAttribute('aria-invalid', 'true');
    await field('show-color').fill('#123456');
    await expect(field('show-color')).not.toHaveAttribute('aria-invalid', 'true');
    await expect(generated).toContainText("color: '#123456'");
  });

  for (const { name, property, engine } of [
    { name: 'tilt', property: 'transform', engine: 'css' },
    { name: 'flip', property: 'transform', engine: 'keyframes' },
    { name: 'iris', property: 'clipPath', engine: 'css' },
    { name: 'blurFade', property: 'filter', engine: 'keyframes' },
    { name: 'lift', property: 'boxShadow', engine: 'css' },
    { name: 'stretch', property: 'transform', engine: 'keyframes' },
    { name: 'outlinePulse', property: 'outlineWidth', engine: 'css' },
    { name: 'highlightSweep', property: 'backgroundPosition', engine: 'keyframes' },
  ]) {
    test(`plays ${name} across all phases with ${engine}`, async ({ page }) => {
      await gotoPage(page, 'playground');
      const field = (key: string) => page.locator(`[data-field="${key}"]`);
      await field('mode').selectOption('dialog');
      await field('target').selectOption('esquerdo');
      await field('animation').check();
      await field('engine').selectOption(engine);
      await field('attentionEnabled').check();
      for (const phase of ['show', 'attention', 'hide']) {
        await field(`${phase}-preset`).selectOption(name);
        await field(`${phase}-duration`).fill('1500');
      }
      const dialog = page.getByRole('dialog', { name: 'Esquerdo' });
      const finish = async () => {
        await expect
          .poll(() =>
            dialog.evaluate((el, key) => {
              const effect = el.getAnimations()[0]?.effect as KeyframeEffect | undefined;
              return new Set(effect?.getKeyframes().map((frame) => Reflect.get(frame, key))).size;
            }, property),
          )
          .toBeGreaterThan(1);
        await dialog.evaluate((el) => el.getAnimations()[0]?.finish());
      };
      await page.locator('[data-action="open"]').click();
      await finish();
      await expect(dialog).not.toHaveClass(/split-animating/);
      await page.mouse.click(8, 8);
      await finish();
      await expect(dialog).not.toHaveClass(/split-animating/);
      await page.keyboard.press('Escape');
      await finish();
      await expect(dialog).toBeHidden();
    });
  }

  for (const engine of ['css', 'keyframes']) {
    test(`the portable pop descriptor plays (${engine})`, async ({ page }) => {
      await gotoPage(page, 'playground');
      await page.locator('[data-edit="body-right"]').click();
      await page.locator('[data-field="animation"]').check();
      await page.locator('[data-field="engine"]').selectOption(engine);
      await page.locator('[data-field="show-preset"]').selectOption('pop');
      // Linear, so the opacity spends the whole show between 0 and 1.
      await page.locator('[data-field="show-duration"]').fill('1200');
      await page.locator('[data-field="show-easing"]').selectOption('linear');
      await expect(page.locator('demo-example[data-example="playground"] pre code')).toContainText(
        "popPhaseAnim('show'",
      );
      // On every frame of the show: the opacity of the panel.
      await page.evaluate(() => {
        const w = window as unknown as { opacities: number[] };
        w.opacities = [];
        const tick = () => {
          const shell = document.querySelector<HTMLElement>(
            'split-container[data-container-key="body-right"]',
          );
          if (shell?.classList.contains('split-animating')) {
            w.opacities.push(Number(getComputedStyle(shell).opacity));
          }
          requestAnimationFrame(tick);
        };
        tick();
      });
      const shell = container(page, 'body-right');
      await page.locator('[data-action="open"]').click();
      await expect(tabLabels(page, 'body-right')).toHaveText(['Nova aba']);
      await expect(shell).not.toHaveClass(/split-animating/);
      const opacities = await page.evaluate(
        () => (window as unknown as { opacities: number[] }).opacities,
      );
      expect(opacities.filter((o) => o > 0.05 && o < 0.95).length).toBeGreaterThan(3);
    });
  }

  test('each phase plays its own preset: fade in, scale out', async ({ page }) => {
    await gotoPage(page, 'playground');
    await page.locator('[data-edit="body-right"]').click();
    await page.locator('[data-field="animation"]').check();
    await page.locator('[data-field="engine"]').selectOption('css');
    await page.locator('[data-field="show-preset"]').selectOption('fade');
    await page.locator('[data-field="hide-preset"]').selectOption('scale');
    await page.locator('[data-field="hide-scale"]').fill('1.3');
    for (const phase of ['show', 'hide']) {
      await page.locator(`[data-field="${phase}-duration"]`).fill('1500');
    }
    const shell = container(page, 'body-right');
    await page.locator('[data-action="open"]').click();
    await expect(shell).toHaveAttribute('data-split-animation', 'fade');
    await expect(shell).toHaveClass(/split-showing/);
    await expect(shell).not.toHaveClass(/split-animating/);
    await page.locator('[data-action="dismiss-all"]').click();
    await expect(shell).toHaveAttribute('data-split-animation', 'scale');
    await expect(page.locator('demo-example[data-example="playground"] pre code')).toContainText(
      'to: 1.3,',
    );
    // Growing toward 1.3: the panel gets wider than its 360px.
    await expect.poll(async () => (await shell.boundingBox())?.width ?? 0).toBeGreaterThan(370);
    await expect(page.locator('.split-body-host--right')).toBeHidden();
  });

  for (const engine of ['css', 'keyframes']) {
    test(`push with fade (${engine}): the page resizes at once on show and after the fade on hide`, async ({
      page,
    }) => {
      await gotoPage(page, 'playground');
      await page.locator('[data-edit="body-right"]').click();
      await page.locator('[data-field="mode"]').selectOption('push');
      await page.locator('[data-field="size"]').fill('300px');
      await page.locator('[data-field="animation"]').check();
      await page.locator('[data-field="engine"]').selectOption(engine);
      for (const phase of ['show', 'hide']) {
        await page.locator(`[data-field="${phase}-preset"]`).selectOption('fade');
        await page.locator(`[data-field="${phase}-duration"]`).fill('600');
      }
      // Samples the padding of the page and the panel visibility on every frame.
      const base = await page.evaluate(() => {
        const w = window as unknown as { samples: { padding: number; open: boolean }[] };
        w.samples = [];
        const tick = () => {
          const host = document.querySelector<HTMLElement>('.split-body-host--right');
          w.samples.push({
            padding: parseFloat(getComputedStyle(document.body).paddingRight),
            open: !!host && host.checkVisibility(),
          });
          requestAnimationFrame(tick);
        };
        tick();
        return w.samples[0].padding;
      });
      const shell = container(page, 'body-right');

      await page.locator('[data-action="open"]').click();
      await expect(tabLabels(page, 'body-right')).toHaveText(['Nova aba']);
      await expect(shell).not.toHaveClass(/split-animating/);
      await page.locator('[data-action="dismiss-all"]').click();
      await expect(page.locator('.split-body-host--right')).toBeHidden();

      const samples = await page.evaluate(
        () => (window as unknown as { samples: { padding: number; open: boolean }[] }).samples,
      );
      // No size in between: while the panel is on screen (fading in or out), the page has
      // its final size; before and after, the original one.
      expect(new Set(samples.map((s) => s.padding))).toEqual(new Set([base, base + 300]));
      expect(samples.filter((s) => s.open).every((s) => s.padding === base + 300)).toBe(true);
      expect(samples.some((s) => s.open)).toBe(true);
      expect(samples.at(-1)).toEqual({ padding: base, open: false });
    });
  }
});

test.describe('Abas e numeração', () => {
  test('numbers per group and title, renames and keeps numbers when others close', async ({
    page,
  }) => {
    await gotoPage(page, 'abas');
    const open = page.locator('[data-action="open"]');
    await open.click();
    await open.click();
    await page.locator('[data-field="group"]').fill('B');
    await open.click();
    await expect(tabLabels(page, 'abas')).toHaveText(['Contrato', 'Contrato (2)', 'Contrato']);
    await tab(page, 'abas', 'Contrato').first().locator('.split-tab__close').click();
    await expect(tabLabels(page, 'abas')).toHaveText(['Contrato (2)', 'Contrato']);
    await page.locator('[data-ref="Contrato (2)"] [data-action="rename"]').click();
    await expect(tabLabels(page, 'abas')).toHaveText(['Proposta', 'Contrato']);
  });

  test('activate: false keeps the current tab', async ({ page }) => {
    await gotoPage(page, 'abas');
    await page.locator('[data-action="open"]').click();
    await page.locator('[data-field="activate"]').uncheck();
    await page.locator('[data-action="open"]').click();
    await expect(tabRole(page, 'abas', 'Contrato')).toHaveAttribute('aria-selected', 'true');
    await expect(tabRole(page, 'abas', 'Contrato (2)')).toHaveAttribute('aria-selected', 'false');
  });
});

test.describe('Limite de abas', () => {
  test('throw by default, then replace-oldest', async ({ page }) => {
    await gotoPage(page, 'limite');
    const open = page.locator('[data-action="open"]');
    for (let i = 0; i < 3; i++) await open.click();
    await open.click();
    await expect(page.locator('[data-field="error"]')).toContainText('SplitContainerFullError');
    await expect(page.locator('[data-log="rejected"]')).toContainText('limitado: throw (open)');

    await page.locator('[data-field="on-full"]').selectOption('replace-oldest');
    for (let i = 0; i < 4; i++) await open.click();
    await expect(tabLabels(page, 'limitado')).toHaveText([
      'Relatório (2)',
      'Relatório (3)',
      'Relatório',
    ]);
  });

  test('redirect-default sends the tab to the default container', async ({ page }) => {
    await gotoPage(page, 'limite');
    await page.locator('[data-field="on-reject"]').selectOption('redirect-default');
    const open = page.locator('[data-action="open"]');
    for (let i = 0; i < 4; i++) await open.click();
    await expect(tabLabels(page, 'reserva')).toHaveText(['Relatório']);
    await expect(page.locator('[data-log="rejected"]')).toContainText('redirect -> reserva');
  });

  test('cancel returns a rejected ref', async ({ page }) => {
    await gotoPage(page, 'limite');
    await page.locator('[data-field="on-reject"]').selectOption('cancel');
    const open = page.locator('[data-action="open"]');
    for (let i = 0; i < 4; i++) await open.click();
    await expect(page.locator('[data-field="error"]')).toContainText('cancelada');
  });
});

test.describe('Fechamento', () => {
  test('closable:false has no X; canClose false keeps the tab', async ({ page }) => {
    await gotoPage(page, 'fechamento');
    await page.locator('[data-action="open-pinned"]').click();
    await page.locator('[data-action="open-never"]').click();
    await expect(tab(page, 'fechamento', 'Fixa').locator('.split-tab__close')).toHaveCount(0);
    await tab(page, 'fechamento', 'Nunca').locator('.split-tab__close').click();
    await expect(tabLabels(page, 'fechamento')).toHaveText(['Fixa', 'Nunca']);
    await expect(page.locator('[data-log="closing"]')).toContainText(
      'Nunca: closePrevented (tab-button)',
    );
  });

  test('confirmation dialog: No keeps, Yes closes', async ({ page }) => {
    await gotoPage(page, 'fechamento');
    await page.locator('[data-action="open-confirm"]').click();
    const close = tab(page, 'fechamento', 'Confirma').locator('.split-tab__close');
    await close.click();
    await page.locator('dialog.demo-confirm [data-answer="no"]').click();
    await expect(tabLabels(page, 'fechamento')).toHaveText(['Confirma']);
    await close.click();
    await page.locator('dialog.demo-confirm [data-answer="yes"]').click();
    await expect(tabLabels(page, 'fechamento')).toHaveCount(0);
  });

  test('close all waits for a confirmation in the middle and continues', async ({ page }) => {
    await gotoPage(page, 'fechamento');
    await page.locator('[data-action="open-observable"]').click();
    await page.locator('[data-action="open-confirm"]').click();
    await page.locator('[data-action="open-pinned"]').click();
    await page.locator('[data-action="open-observable"]').click();
    await container(page, 'fechamento').locator('.split-close-all-button').click();
    await expect(container(page, 'fechamento').locator('.split-close-all-button')).toBeDisabled();
    // the tab awaiting confirmation is active
    await expect(tabRole(page, 'fechamento', 'Confirma')).toHaveAttribute('aria-selected', 'true');
    await page.locator('dialog.demo-confirm [data-answer="no"]').click();
    await expect(tabLabels(page, 'fechamento')).toHaveText(['Confirma', 'Fixa']);
  });

  test('a dirty form asks before closing; force skips the check', async ({ page }) => {
    await gotoPage(page, 'fechamento');
    await page.locator('[data-action="open-form"]').click();
    await container(page, 'fechamento-form').locator('.form-tab__input').fill('abc');
    await tab(page, 'fechamento-form', 'Formulário').locator('.split-tab__close').click();
    await expect(page.locator('dialog.demo-confirm')).toBeVisible();
    await page.locator('dialog.demo-confirm [data-answer="no"]').click();
    await page.locator('[data-action="force"]').click();
    await expect(tabLabels(page, 'fechamento-form')).toHaveCount(0);
  });
});

test.describe('Eventos', () => {
  test('logs ref, manager and registry events', async ({ page }) => {
    await gotoPage(page, 'eventos');
    await page.locator('[data-action="open"]').click();
    await page.locator('[data-action="rename"]').click();
    await page.locator('[data-action="move"]').click();
    const log = page.locator('[data-log="events"]');
    // "activated" of the first open fires before the screen subscribes; the move activates it again
    await expect(log).toContainText('ref Renomeada 2 activated');
    await expect(log).toContainText('titleChanged Renomeada 2');
    await expect(log).toContainText('containerChanged eventos-a->eventos-b');
    await expect(log).toContainText('manager.tabMoved Renomeada 2 containerChanged');
    await expect(log).toContainText('manager.containerStateChanged eventos-b open=true');
  });
});

test.describe('Erros', () => {
  const cases = [
    [
      'not-found',
      'SplitContainerNotFoundError',
      "Nenhum container configurado com a chave 'contratos'",
    ],
    ['body-disabled', 'SplitContainerNotFoundError', "O container 'body-left' não está habilitado"],
    ['no-default', 'SplitNoDefaultContainerError', 'Nenhum container padrão configurado'],
    ['reserved', 'SplitReservedContainerKeyError', 'reservada'],
    ['invalid', 'SplitInvalidOptionError', 'maxTabs'],
  ] as const;
  for (const [id, name, message] of cases) {
    test(`${id} -> ${name}`, async ({ page }) => {
      await gotoPage(page, 'erros');
      await page.locator(`[data-error="${id}"]`).click();
      await expect(page.locator('[data-field="error-name"]')).toHaveText(name);
      await expect(page.locator('[data-field="error-message"]')).toContainText(message);
    });
  }
});

test.describe('Playground', () => {
  for (const blockOutsideClick of [true, false]) {
    test(`keeps external overlays interactive with blockOutsideClick=${blockOutsideClick}`, async ({
      page,
    }) => {
      await gotoPage(page, 'playground');
      const field = (name: string) => page.locator(`[data-field="${name}"]`);
      await field('mode').selectOption('dialog');
      await field('target').selectOption('esquerdo');
      await field('backdrop').selectOption('custom');
      await field('backdrop-viewport').selectOption('true');
      await field('backdrop-closeOnOutsideClick').selectOption('true');
      await field('backdrop-blockOutsideClick').selectOption(String(blockOutsideClick));
      await page.locator('[data-action="open"]').click();
      const backdrop = page.locator('.split-container-backdrop--visible');
      await expect(backdrop).toBeVisible();

      await page.evaluate(() => {
        for (const [label, zIndex] of [
          ['Opção do overlay', '99999'],
          ['Página', '1'],
        ]) {
          const button = document.createElement('button');
          button.textContent = label;
          Object.assign(button.style, { position: 'fixed', top: '16px', left: '16px', zIndex });
          button.addEventListener('click', () => button.setAttribute('aria-pressed', 'true'));
          document.body.append(button);
        }
      });
      const overlay = page.getByRole('button', { name: 'Opção do overlay' });
      await overlay.click();
      await expect(overlay).toHaveAttribute('aria-pressed', 'true');
      await expect(backdrop).toBeVisible();

      await overlay.evaluate((el) => el.remove());
      await page.mouse.click(20, 20);
      await expect(backdrop).toBeHidden();
      const behind = page.getByRole('button', { name: 'Página', exact: true });
      if (blockOutsideClick) await expect(behind).not.toHaveAttribute('aria-pressed');
      else await expect(behind).toHaveAttribute('aria-pressed', 'true');
    });
  }

  test('locks the scrollable ancestor and applies the configured backdrop blur', async ({
    page,
  }) => {
    await gotoPage(page, 'playground');
    const field = (name: string) => page.locator(`[data-field="${name}"]`);
    await field('mode').selectOption('dialog');
    await field('positionViewport').uncheck();
    await field('target').selectOption('esquerdo');
    await field('scrollLock').selectOption('parent');
    await field('backdrop').selectOption('custom');
    await field('backdrop-blur').selectOption('on');

    const stage = page.locator('.pg-stage');
    await expect(stage).toHaveCSS('overflow-y', 'auto');
    expect(await stage.evaluate((el) => el.scrollHeight)).toBeGreaterThan(
      await stage.evaluate((el) => el.clientHeight),
    );
    await page.locator('[data-action="open"]').click();
    const backdrop = stage.locator('.split-container-backdrop');
    await expect(stage).toHaveCSS('overflow-y', 'hidden');
    await expect(page.locator('html')).not.toHaveCSS('overflow-y', 'hidden');
    await expect(backdrop).toHaveCSS('backdrop-filter', 'blur(4px)');

    await field('backdrop-blur-radius').fill('8.5');
    await expect(backdrop).toHaveCSS('backdrop-filter', 'blur(8.5px)');
    await expect(code(page)).toContainText('blur: 8.5');
    await expect(code(page)).toContainText("scrollLock: 'parent'");
    await expect(stage).toHaveCSS('overflow-y', 'hidden');
    await field('backdrop-visible').selectOption('false');
    await expect(backdrop).toHaveCSS('backdrop-filter', 'none');

    await page.locator('[data-action="dismiss-all"]').click();
    await expect(stage).toHaveCSS('overflow-y', 'auto');
  });

  test('uses a themed backdrop color with opacity independent of the blur', async ({ page }) => {
    await gotoPage(page, 'playground');
    const field = (name: string) => page.locator(`[data-field="${name}"]`);
    const theme = page.locator('html');
    await theme.evaluate((el) => el.style.setProperty('--split-backdrop-color', '#2454a0'));
    await field('mode').selectOption('dialog');
    await field('target').selectOption('esquerdo');
    await field('backdrop').selectOption('custom');
    await field('backdrop-blockOutsideClick').selectOption('false');
    await field('backdrop-color').fill('var(--split-backdrop-color)');
    await field('backdrop-opacity').fill('0.4');
    await field('backdrop-blur').selectOption('on');
    await field('backdrop-blur-radius').fill('8');
    await page.locator('[data-action="open"]').click();

    const backdrop = page.locator('.split-container-backdrop--visible');
    const tint = () =>
      backdrop.evaluate((el) => {
        const { backgroundColor, opacity } = getComputedStyle(el, '::before');
        return { backgroundColor, opacity };
      });
    await expect.poll(tint).toEqual({ backgroundColor: 'rgb(36, 84, 160)', opacity: '0.4' });
    await theme.evaluate((el) => el.style.setProperty('--split-backdrop-color', '#b04030'));
    await expect.poll(tint).toEqual({ backgroundColor: 'rgb(176, 64, 48)', opacity: '0.4' });

    await field('backdrop-opacity').fill('0');
    await expect.poll(tint).toEqual({ backgroundColor: 'rgb(176, 64, 48)', opacity: '0' });
    await expect(backdrop).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(backdrop).toHaveCSS('opacity', '1');
    await expect(backdrop).toHaveCSS('backdrop-filter', 'blur(8px)');
    await expect(code(page)).toContainText("color: 'var(--split-backdrop-color)'");
    await expect(code(page)).toContainText('opacity: 0');
  });

  test('blocks window scrolling while leaving the panel scroll area enabled', async ({ page }) => {
    await gotoPage(page, 'playground');
    const field = (name: string) => page.locator(`[data-field="${name}"]`);
    await field('mode').selectOption('dialog');
    await field('target').selectOption('esquerdo');
    await field('scrollLock').selectOption('window');
    await page.locator('[data-action="open"]').click();
    const dialog = page.getByRole('dialog', { name: 'Esquerdo' });
    const root = page.locator('html');
    await expect(dialog.locator('.split-content')).toHaveCSS('overflow-y', 'auto');
    await expect(root).toHaveCSS('overflow-y', 'hidden');
    await page.mouse.move(8, 8);
    const scrollY = await page.evaluate(() => window.scrollY);
    await page.mouse.wheel(0, 360);
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);

    await page.keyboard.press('Escape');
    await expect(root).not.toHaveCSS('overflow-y', 'hidden');
    await page.mouse.wheel(0, 360);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrollY);
  });

  const code = (page: Page) => page.locator('demo-example[data-example="playground"] pre code');

  test('centers a dialog in the viewport and closes it with Escape', async ({ page }) => {
    await gotoPage(page, 'playground');
    await page.locator('[data-field="mode"]').selectOption('dialog');
    await page.locator('[data-field="target"]').selectOption('esquerdo');
    await page.getByRole('checkbox', { name: 'closeWhenEmpty', exact: true }).check();
    const open = page.locator('[data-action="open"]');
    await open.click();

    const dialog = page.getByRole('dialog', { name: 'Esquerdo' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toBeFocused();
    const bounds = (await dialog.boundingBox())!;
    const viewport = page.viewportSize()!;
    expect(Math.abs(bounds.x + bounds.width / 2 - viewport.width / 2)).toBeLessThan(2);
    expect(Math.abs(bounds.y + bounds.height / 2 - viewport.height / 2)).toBeLessThan(2);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('edits dialog positioning and generates matching options while keeping the open tab', async ({
    page,
  }) => {
    await gotoPage(page, 'playground');
    await page.locator('[data-field="mode"]').selectOption('dialogo-demo');
    await page.locator('[data-field="target"]').selectOption('esquerdo');
    await page.locator('[data-field="backdrop"]').selectOption('off');
    await page.locator('[data-action="open"]').click();
    const dialog = page.getByRole('dialog', { name: 'Esquerdo' });
    await expect(dialog.getByRole('tab')).toHaveCount(1);

    await page.locator('[data-field="positionViewport"]').uncheck();
    await page.locator('[data-field="positionHorizontal"]').selectOption('right');
    await page.locator('[data-field="positionVertical"]').selectOption('bottom');
    await page.locator('[data-field="positionMargin"]').fill('12px 20px');
    await page.locator('[data-field="positionHeight"]').fill('160px');
    await page.locator('[data-field="label"]').fill('Detalhes');
    const edited = page.getByRole('dialog', { name: 'Detalhes' });
    await expect(edited.getByRole('tab')).toHaveCount(1);
    const area = (await page.locator('.pg-row').first().boundingBox())!;
    const panel = (await edited.boundingBox())!;
    expect(panel.height).toBeCloseTo(160);
    expect(area.x + area.width - panel.x - panel.width).toBeCloseTo(21);
    expect(area.y + area.height - panel.y - panel.height).toBeCloseTo(13);

    for (const line of [
      "'dialogo-demo': {",
      'maxTabs: 1',
      "mode: 'dialogo-demo'",
      'position: {',
      'viewport: false',
      "horizontal: 'right'",
      "vertical: 'bottom'",
      "margin: '12px 20px'",
      "height: '160px'",
      "label: 'Detalhes'",
      'backdrop: false',
    ]) {
      await expect(code(page)).toContainText(line);
    }
  });

  for (const engine of ['css', 'keyframes']) {
    test(`plays slideFade, shake and scaleFade with the ${engine} engine`, async ({ page }) => {
      await gotoPage(page, 'playground');
      const field = (name: string) => page.locator(`[data-field="${name}"]`);
      await field('mode').selectOption('dialog');
      await field('target').selectOption('esquerdo');
      await field('animation').check();
      await field('engine').selectOption(engine);
      await field('attentionEnabled').check();
      await field('show-preset').selectOption('slideFade');
      await field('show-origin').selectOption('left');
      await field('show-distance').fill('24');
      await field('show-fromOpacity').fill('0.25');
      await field('attention-preset').selectOption('shake');
      await field('attention-direction').selectOption('top');
      await field('attention-level').fill('12');
      await field('attention-count').fill('1');
      await field('hide-preset').selectOption('scaleFade');
      await field('hide-toScale').fill('0.75');
      for (const phase of ['show', 'attention', 'hide']) {
        await field(`${phase}-duration`).fill('1800');
      }
      await expect(code(page)).toContainText('@split-window/core/animations/slide-fade');
      await expect(code(page)).toContainText('@split-window/core/animations/scale-fade');
      await expect(code(page)).toContainText("direction: 'top'");

      const dialog = page.getByRole('dialog', { name: 'Esquerdo' });
      const frames = () =>
        dialog.evaluate(
          (el) =>
            (el.getAnimations()[0]?.effect as KeyframeEffect | undefined)?.getKeyframes() ?? [],
        );
      const finish = () =>
        dialog.evaluate((el) => {
          for (const animation of el.getAnimations()) animation.finish();
        });

      await page.locator('[data-action="open"]').click();
      await expect
        .poll(async () => (await frames()).at(0))
        .toMatchObject({
          transform: 'translateX(-24px)',
          opacity: '0.25',
        });
      await finish();
      await expect(dialog).not.toHaveClass(/split-animating/);

      await page.mouse.click(8, 8);
      await expect
        .poll(async () => (await frames()).at(1)?.['transform'])
        .toBe('translateY(-12px)');
      await finish();
      await expect(dialog).not.toHaveClass(/split-animating/);

      await page.keyboard.press('Escape');
      await expect
        .poll(async () => (await frames()).at(-1))
        .toMatchObject({
          transform: 'scale(0.75)',
          opacity: '0',
        });
      await finish();
      await expect(dialog).toBeHidden();
    });

    test(`slides away and back as one ${engine} attention animation`, async ({ page }) => {
      await gotoPage(page, 'playground');
      const field = (name: string) => page.locator(`[data-field="${name}"]`);
      await field('mode').selectOption('dialog');
      await field('target').selectOption('esquerdo');
      await field('animation').check();
      await field('engine').selectOption(engine);
      await field('show-preset').selectOption('none');
      await field('attentionEnabled').check();
      await field('attention-preset').selectOption('slide');
      await field('attention-origin').selectOption('left');
      await field('attention-distance').fill('32');
      await field('attention-duration').fill('400');
      await field('attention-delay').fill('70');
      await field('attention-easing').selectOption('linear');
      await page.locator('[data-action="open"]').click();
      const dialog = page.getByRole('dialog', { name: 'Esquerdo' });
      const initialX = await dialog.evaluate((el) => el.getBoundingClientRect().x);
      await page.mouse.click(8, 8);
      await expect.poll(() => dialog.evaluate((el) => el.getAnimations().length)).toBe(1);

      const motion = await dialog.evaluate((el) => {
        const [animation] = el.getAnimations();
        animation.pause();
        const { delay, duration } = animation.effect!.getTiming();
        const positions = [70, 170, 270, 370, 469].map((time) => {
          animation.currentTime = time;
          return el.getBoundingClientRect().x;
        });
        return { delay, duration, positions };
      });
      expect(motion).toMatchObject({ delay: 70, duration: 400 });
      const expected = [0, -16, -32, -16, 0];
      motion.positions.forEach((x, index) => {
        expect(Math.abs(x - initialX - expected[index])).toBeLessThan(0.3);
      });

      await page.mouse.click(8, 8);
      expect(await dialog.evaluate((el) => el.getAnimations()[0]?.playState)).toBe('paused');
      await dialog.evaluate((el) => el.getAnimations()[0].finish());
      await expect(dialog).not.toHaveClass(/split-animating/);
      expect(await dialog.evaluate((el) => el.getBoundingClientRect().x)).toBeCloseTo(initialX);
      await expect(page.locator('.split-container-backdrop--visible')).toBeVisible();
    });

    test(`renders 10000 fragments on one canvas with ${engine}`, async ({ page }) => {
      await gotoPage(page, 'playground?cenario=explosao');
      const field = (name: string) => page.locator(`[data-field="${name}"]`);
      await field('engine').selectOption(engine);
      for (const phase of ['show', 'attention', 'hide']) {
        await field(`${phase}-rows`).fill('100');
        await field(`${phase}-columns`).fill('100');
        await field(`${phase}-duration`).fill('1200');
      }
      await expect(code(page)).toContainText('rows: 100');
      await expect(code(page)).toContainText('columns: 100');
      const surface = page.locator('canvas[data-split-fragments="10000"]');
      await page.locator('[data-action="open"]').click();
      for (const phase of ['show', 'attention', 'hide']) {
        if (phase === 'attention') await page.mouse.click(8, 8);
        if (phase === 'hide') await page.keyboard.press('Escape');
        await expect(surface).toBeVisible();
        await expect(page.locator('[data-split-fragment]')).toHaveCount(0);
        await expect(surface).toHaveCount(0);
      }
    });

    test(`configures explode geometry per phase with ${engine}`, async ({ page }) => {
      await gotoPage(page, 'playground?cenario=explosao');
      const field = (name: string) => page.locator(`[data-field="${name}"]`);
      await field('engine').selectOption(engine);
      for (const [index, phase] of ['show', 'attention', 'hide'].entries()) {
        await field(`${phase}-rows`).fill(phase === 'show' ? '20' : String(index + 2));
        await field(`${phase}-columns`).fill(phase === 'show' ? '20' : '3');
        await field(`${phase}-distance`).fill('200');
        await field(`${phase}-rotation`).fill('360');
        await field(`${phase}-duration`).fill('1000');
      }
      for (const option of [
        'rows: 20',
        'columns: 20',
        'rows: 3',
        'rows: 4',
        'columns: 3',
        'distance: 200',
        'rotation: 360',
      ])
        await expect(code(page)).toContainText(option);
      const fragments = page.locator('[data-split-fragment]');
      const surface = page.locator('canvas[data-split-fragments="400"]');
      const dialog = page.getByRole('dialog', { name: 'body-dialog' });
      await page.locator('[data-action="open"]').click();
      await expect(surface).toBeVisible();
      await expect(fragments).toHaveCount(0);
      await expect(surface).toHaveCount(0);
      await expect(dialog).not.toHaveClass(/split-animating/);

      await page.locator('.split-container-backdrop--blocking').click({ position: { x: 8, y: 8 } });
      await expect(fragments).toHaveCount(9);
      await expect(fragments).toHaveCount(0);
      await expect(dialog).not.toHaveClass(/split-animating/);

      await page.keyboard.press('Escape');
      await expect(fragments).toHaveCount(12);
      await expect(fragments).toHaveCount(0);
      await expect(dialog).toBeHidden();
    });

    test(`explodes twice on attention and keeps the dialog open with ${engine}`, async ({
      page,
    }) => {
      await gotoPage(page, 'playground');
      const field = (name: string) => page.locator(`[data-field="${name}"]`);
      await field('mode').selectOption('dialog');
      await field('target').selectOption('esquerdo');
      await field('animation').check();
      await field('engine').selectOption(engine);
      await field('show-preset').selectOption('none');
      await field('attentionEnabled').check();
      await field('attention-preset').selectOption('explode');
      await field('attention-duration').fill('1200');
      await field('attention-count').fill('2');
      await expect(code(page)).toContainText('explodeOnAttentionAnim(');
      await expect(code(page)).toContainText('count: 2');
      await page.locator('[data-action="open"]').click();
      const dialog = page.getByRole('dialog', { name: 'Esquerdo' });
      await expect(dialog).toBeVisible();
      await page.mouse.click(8, 8);
      const fragments = page.locator('[data-split-fragment]');
      await expect(fragments).toHaveCount(16);
      const opacity = await fragments
        .first()
        .evaluate((el) =>
          (el.getAnimations()[0].effect as KeyframeEffect)
            .getKeyframes()
            .map((frame) => Number(frame.opacity)),
        );
      expect(opacity).toEqual([1, 0, 1, 0, 1]);
      await expect(fragments).toHaveCount(0);
      await expect(dialog).toBeVisible();
      await expect(dialog).toHaveCSS('opacity', '1');
    });

    test(`reassembles and explodes the dialog with ${engine}`, async ({ page }) => {
      await gotoPage(page, 'playground');
      const field = (name: string) => page.locator(`[data-field="${name}"]`);
      await field('mode').selectOption('dialog');
      await field('target').selectOption('esquerdo');
      await field('animation').check();
      await field('engine').selectOption(engine);
      for (const phase of ['show', 'hide']) {
        await field(`${phase}-preset`).selectOption('explode');
        await field(`${phase}-easing`).selectOption('easeInOut');
        await field(`${phase}-distance`).fill('200');
        await field(`${phase}-duration`).fill('1000');
      }
      const fragments = page.locator('[data-split-fragment]');
      await page.locator('[data-action="open"]').click();
      for (const phase of ['show', 'hide']) {
        if (phase === 'hide') await page.keyboard.press('Escape');
        await expect(fragments).toHaveCount(16);
        const aligned = await fragments.first().evaluate((el) => {
          const shell = el.previousElementSibling as HTMLElement;
          const piece = el as HTMLElement;
          return (
            piece.offsetWidth === shell.offsetWidth &&
            piece.offsetHeight === shell.offsetHeight &&
            piece.offsetLeft === shell.offsetLeft &&
            piece.offsetTop === shell.offsetTop &&
            piece.textContent === shell.textContent
          );
        });
        expect(aligned).toBe(true);
        const travel = await fragments.first().evaluate((el) => {
          const animation = el.getAnimations()[0];
          animation.pause();
          const positions = [450, 550].map((time) => {
            animation.currentTime = time;
            const matrix = new DOMMatrix(getComputedStyle(el).transform);
            return Math.hypot(matrix.m41, matrix.m42);
          });
          animation.play();
          return positions[1] - positions[0];
        });
        expect(phase === 'show' ? -travel : travel).toBeGreaterThan(20);
        const frames = await fragments.first().evaluate((el) => {
          const effect = el.getAnimations()[0].effect as KeyframeEffect;
          return effect.getKeyframes().map((frame) => Number(frame.opacity));
        });
        expect(frames).toEqual(phase === 'show' ? [0, 1] : [1, 0]);
        await expect(fragments).toHaveCount(0);
      }
    });

    test(`plays the shared slide-and-spin descriptor with ${engine}`, async ({ page }) => {
      await gotoPage(page, 'playground');
      const field = (name: string) => page.locator(`[data-field="${name}"]`);
      await field('mode').selectOption('dialog');
      await field('target').selectOption('esquerdo');
      await field('animation').check();
      await field('engine').selectOption(engine);
      await field('show-preset').selectOption('none');
      await field('attentionEnabled').check();
      await expect(code(page)).not.toContainText('function slideComGiroOnAttentionAnim');
      await field('attention-preset').selectOption('slide-com-giro');
      await expect(code(page)).toContainText('function slideComGiroOnAttentionAnim');
      await expect(code(page)).not.toContainText('./attention-slide');
      await field('attention-origin').selectOption('right');
      await field('attention-distance').fill('48');
      await field('attention-duration').fill('800');
      await field('attention-easing').selectOption('linear');
      await page.locator('[data-action="open"]').click();
      const dialog = page.getByRole('dialog', { name: 'Esquerdo' });
      await expect(dialog).toBeVisible();
      await page.mouse.click(8, 8);
      await expect.poll(() => dialog.evaluate((el) => el.getAnimations().length)).toBe(1);

      const motion = await dialog.evaluate((el) => {
        const [animation] = el.getAnimations();
        animation.pause();
        const positions = [0, 100, 400, 500, 799].map((time) => {
          animation.currentTime = time;
          const matrix = new DOMMatrix(getComputedStyle(el).transform);
          return [matrix.m41, matrix.b];
        });
        animation.finish();
        return positions;
      });
      expect(motion[0]).toEqual([0, 0]);
      expect(motion[1][0]).toBeCloseTo(12);
      expect(motion[1][1]).toBeCloseTo(1);
      expect(motion[2][0]).toBeCloseTo(48);
      expect(motion[3][0]).toBeCloseTo(36);
      expect(motion[3][1]).toBeCloseTo(-1);
      expect(motion[4][0]).toBeLessThan(0.2);
      await expect(dialog).not.toHaveClass(/split-animating/);
      expect(await dialog.evaluate((el) => getComputedStyle(el).transform)).toBe('none');
    });

    test(`fades the backdrop with ${engine} timing and pulses only the panel`, async ({ page }) => {
      await gotoPage(page, 'playground');
      const field = (name: string) => page.locator(`[data-field="${name}"]`);
      await field('mode').selectOption('dialog');
      await field('target').selectOption('esquerdo');
      await field('animation').check();
      await field('engine').selectOption(engine);
      await field('show-preset').selectOption('scale');
      await field('hide-preset').selectOption('fade');
      for (const phase of ['show', 'hide']) {
        await field(`${phase}-duration`).fill('500');
        await field(`${phase}-delay`).fill('70');
      }
      await field('attentionEnabled').check();
      await field('attention-duration').fill('350');
      await field('attention-count').fill('3');
      await expect(code(page)).toContainText('count: 3');
      await page.locator('[data-action="open"]').click();
      const dialog = page.getByRole('dialog', { name: 'Esquerdo' });
      const backdrop = page.locator('.split-container-backdrop--visible');
      const timing = (el: Element) => {
        const effect = el.getAnimations()[0]?.effect as KeyframeEffect | undefined;
        return effect
          ? {
              delay: effect.getTiming().delay,
              duration: effect.getTiming().duration,
              opacity: effect.getKeyframes().map((frame) => Number(frame['opacity'])),
            }
          : null;
      };
      await expect
        .poll(() => backdrop.evaluate(timing))
        .toEqual({
          delay: 70,
          duration: 500,
          opacity: [0, 1],
        });
      await expect(dialog).not.toHaveClass(/split-animating/);

      await page.mouse.click(8, 8);
      await expect.poll(() => dialog.evaluate((el) => el.getAnimations().length)).toBe(1);
      expect(await backdrop.evaluate((el) => el.getAnimations().length)).toBe(0);
      await expect(dialog).toBeVisible();
      await expect(dialog).not.toHaveClass(/split-animating/);

      await page.keyboard.press('Escape');
      await expect
        .poll(() => backdrop.evaluate(timing))
        .toEqual({
          delay: 70,
          duration: 500,
          opacity: [1, 0],
        });
      await expect(backdrop).toBeHidden();
    });
  }

  test('shows and generates animation options according to the effective preset', async ({
    page,
  }) => {
    await gotoPage(page, 'playground');
    const field = (name: string) => page.locator(`[data-field="${name}"]`);
    await field('animation').check();
    await expect(field('show-origin')).toHaveCount(0);
    await field('mode').selectOption('dialogo-demo');
    await expect(field('show-origin')).toBeVisible();
    await expect(field('show-scale')).toBeVisible();
    await expect(field('hide-origin')).toHaveCount(0);
    await field('attentionEnabled').check();
    await expect(field('attention-origin')).toBeVisible();
    await expect(field('attention-distance')).toHaveCount(0);
    await field('attention-origin').selectOption('bottom');
    await expect(code(page)).toContainText("origin: 'bottom'");

    for (const preset of ['pulse', 'collapse', 'pop', 'slide']) {
      await field('attention-preset').selectOption(preset);
      await expect(field('attention-origin')).toHaveValue('bottom');
      await expect(field('attention-distance')).toHaveCount(preset === 'slide' ? 1 : 0);
    }
    await field('attention-distance').fill('32');
    await expect(code(page)).toContainText('distance: 32');
    await field('attention-preset').selectOption('fade');
    await expect(field('attention-origin')).toHaveCount(0);
    await expect(code(page)).not.toContainText("origin: 'bottom'");
    await expect(code(page)).not.toContainText('distance: 32');
  });

  test('creates a persistent Content, reopens the same instance and destroys it', async ({
    page,
  }) => {
    await gotoPage(page, 'playground');
    const field = (name: string) => page.locator(`[data-field="${name}"]`);
    const action = (name: string) => page.locator(`[data-action="${name}"]`);
    await field('target').selectOption('body-right');
    await field('persist').check();
    await action('create').click();
    const panel = container(page, 'body-right');
    await expect(panel).toHaveCount(0);
    await action('ref-open').click();
    const note = panel.locator('textarea');
    await note.fill('rascunho persistente');
    await panel.locator('.split-tab__close').click();
    await expect(panel).toBeHidden();
    await expect(note).toHaveCount(0);
    await action('ref-open').click();
    await expect(note).toHaveValue('rascunho persistente');
    await action('ref-destroy').click();
    await expect(panel).toBeHidden();
    await expect(note).toHaveCount(0);
    await expect(action('ref-open')).toBeDisabled();
  });

  test('resizes a reused Panel and hides the tabless handle when movement is blocked', async ({
    page,
  }) => {
    await gotoPage(page, 'playground');
    const field = (name: string) => page.locator(`[data-field="${name}"]`);
    await page.locator('[data-edit="body-right"]').click();
    await field('presetWidth').fill('290px');
    await field('useDefaultPreset').check();
    await field('tabsShowWhenMultiple').check();
    await field('canMoveContent').uncheck();
    await field('target').selectOption('body-right');
    await page.locator('[data-action="open"]').click();
    const panel = container(page, 'body-right');
    const width = () => panel.evaluate((el) => el.getBoundingClientRect().width);
    await expect.poll(width).toBe(290);
    await expect(panel.getByRole('button', { name: 'Mover conteúdo' })).toHaveCount(0);
    await field('panelSize').selectOption('custom');
    await field('panelWidth').fill('380px');
    await page.locator('[data-action="open"]').click();
    await expect.poll(width).toBe(380);
    await expect(panel.getByRole('tab')).toHaveCount(2);
  });

  for (const engine of ['css', 'keyframes']) {
    test(`snaps and dismisses a bottom Panel with the ${engine} exit`, async ({ page }) => {
      await gotoPage(page, 'playground');
      const field = (name: string) => page.locator(`[data-field="${name}"]`);
      await page.locator('[data-enable="body-bottom"]').check();
      await page.locator('[data-edit="body-bottom"]').click();
      await field('size').fill('300px');
      await field('gesturesDismiss').check();
      await field('snapPoints').fill('160px, 300px, 420px');
      await field('animation').check();
      await field('engine').selectOption(engine);
      await field('hide-preset').selectOption('slide');
      await field('hide-duration').fill('450');
      await field('target').selectOption('body-bottom');
      await page.locator('[data-action="open"]').click();
      const panel = container(page, 'body-bottom');
      await expect(panel).toBeVisible();
      await expect(panel).not.toHaveClass(/split-animating/);
      const handle = panel.locator('.split-gesture-handle');
      const box = (await handle.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 126, { steps: 18 });
      await page.mouse.up();
      const height = () => panel.evaluate((el) => el.getBoundingClientRect().height);
      await expect.poll(height).toBe(160);

      const snap = (await handle.boundingBox())!;
      const x = snap.x + snap.width / 2;
      const y = snap.y + snap.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x, y + 62, { steps: 10 });
      await expect
        .poll(() => panel.evaluate((el) => getComputedStyle(el).translate))
        .toContain('62px');
      await page.mouse.up();
      await expect(panel).toHaveClass(/split-animating/);
      const t = await panel.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m42);
      expect(t).toBeGreaterThanOrEqual(55);
      await expect(panel).toBeHidden();
    });
  }

  test('centers one stacked Panel as a dialog while the other stays in body-right push', async ({
    page,
  }) => {
    await gotoPage(page, 'playground');
    const field = (name: string) => page.locator(`[data-field="${name}"]`);
    await page.locator('[data-edit="body-right"]').click();
    await field('mode').selectOption('push');
    await field('size').fill('320px');
    await field('stackEnabled').check();
    await field('openPreference').selectOption('painel');
    await field('dialogChoice').check();
    await field('target').selectOption('body-right');
    const open = page.locator('[data-action="open"]');
    await open.click();
    await open.click();

    const panels = container(page, 'body-right');
    await expect(panels).toHaveCount(2);
    const targetKey = await panels.last().getAttribute('data-panel-key');
    const target = panels.and(page.locator(`[data-panel-key="${targetKey}"]`));
    await target.getByRole('button', { name: 'Opções do painel' }).click();
    await page.getByRole('menuitem', { name: 'Diálogo central' }).click();
    await expect(target).toHaveAttribute('role', 'dialog');
    await expect(panels.first()).toHaveClass(/split-layout--push/);

    const viewport = page.viewportSize()!;
    const dialog = (await target.boundingBox())!;
    const right = (await panels.first().boundingBox())!;
    expect(dialog.x + dialog.width / 2).toBeCloseTo(viewport.width / 2, 0);
    expect(dialog.y + dialog.height / 2).toBeCloseTo(viewport.height / 2, 0);
    expect(right.x + right.width).toBeCloseTo(viewport.width, 0);
    expect(await page.locator('body').evaluate((el) => getComputedStyle(el).paddingRight)).toBe(
      '320px',
    );
  });

  test('accumulates the body push for stacked panels and restores it when an older one closes', async ({
    page,
  }) => {
    await gotoPage(page, 'playground');
    const field = (name: string) => page.locator(`[data-field="${name}"]`);
    await page.locator('[data-edit="body-right"]').click();
    await field('mode').selectOption('push');
    await field('size').fill('160px');
    await field('stackEnabled').check();
    await field('openPreference').selectOption('painel');
    await field('target').selectOption('body-right');
    await page.locator('[data-action="open"]').click();
    await page.locator('[data-action="open"]').click();
    await expect(container(page, 'body-right')).toHaveCount(2);
    const padding = () => page.locator('body').evaluate((el) => getComputedStyle(el).paddingRight);
    await expect.poll(padding).toBe('320px');
    await container(page, 'body-right').first().locator('.split-close-all-button').click();
    await expect(container(page, 'body-right')).toHaveCount(1);
    await expect.poll(padding).toBe('160px');
  });

  test('a click-through backdrop closes immediately and the outside control receives the click', async ({
    page,
  }) => {
    await gotoPage(page, 'playground');
    const field = (name: string) => page.locator(`[data-field="${name}"]`);
    await field('mode').selectOption('dialog');
    await field('target').selectOption('esquerdo');
    await field('backdrop').selectOption('custom');
    await field('backdrop-blockOutsideClick').selectOption('false');
    await field('backdrop-closeOnOutsideClick').selectOption('true');
    await page.locator('[data-action="open"]').click();
    const dialog = page.getByRole('dialog', { name: 'Esquerdo' });
    await expect(dialog).toBeVisible();
    const backdrop = page.locator('.split-container-backdrop--visible');
    expect(await backdrop.evaluate((el) => el.getAnimations().length)).toBe(0);
    await field('label').click();
    await expect(field('label')).toBeFocused();
    await expect(dialog).toBeHidden();
    await expect(backdrop).toBeHidden();
  });

  test('each container option changes the selected container and the generated code', async ({
    page,
  }) => {
    await gotoPage(page, 'playground');
    await expect(page.locator('[data-field="editing"]')).toHaveText('esquerdo');
    await page.locator('[data-field="label"]').fill('Meu painel');
    await expect(code(page)).toContainText("label: 'Meu painel'");
    await page.locator('[data-field="maxTabs"]').fill('2');
    await expect(code(page)).toContainText('max: 2');
    await page.locator('[data-field="onFull"]').selectOption('replace-oldest');
    await expect(code(page)).toContainText("onFull: 'replace-oldest'");
    await page.locator('[data-field="onReject"]').selectOption('cancel');
    await expect(code(page)).toContainText("onReject: 'cancel'");
    await page.locator('[data-field="closeWhenEmpty"]').check();
    await expect(code(page)).toContainText('closeWhenEmpty: true');
    await page.locator('[data-field="size"]').fill('240px');
    await expect(code(page)).toContainText("size: '240px'");
    await page.locator('[data-field="animation"]').check();
    await expect(code(page)).toContainText('show: fadeOnShowAnim()');
    await page.locator('[data-field="engine"]').selectOption('keyframes');
    for (const phase of ['show', 'hide']) {
      await page.locator(`[data-field="${phase}-duration"]`).fill('150');
    }
    await expect(code(page)).toContainText("animationEngine: 'keyframes'");
    await expect(code(page)).toContainText('show: fadeOnShowAnim({');
    await expect(code(page)).toContainText('hide: fadeOnHideAnim({');
    await expect(code(page)).toContainText('duration: 150,');
    // Different per phase: fade in, slide out toward the bottom by 40px, scale presets.
    await page.locator('[data-field="show-preset"]').selectOption('fade');
    await page.locator('[data-field="hide-preset"]').selectOption('slide');
    await page.locator('[data-field="hide-origin"]').selectOption('bottom');
    await page.locator('[data-field="hide-distance"]').fill('40');
    await page.locator('[data-field="show-easing"]').selectOption('spring-bouncy');
    await page.locator('[data-field="hide-easing"]').selectOption('cubic');
    await page.locator('[data-field="hide-cubic"]').fill('0.3, 0, 0.2, 1');
    for (const snippet of [
      "import { provideSplitWindows, cubicBezier, spring } from '@split-window/angular';",
      'show: fadeOnShowAnim({',
      'easing: spring({ stiffness: 200, damping: 12 }),',
      'hide: slideOnHideAnim({',
      'easing: cubicBezier([0.3, 0, 0.2, 1]),',
      "origin: 'bottom',",
      'distance: 40,',
    ])
      await expect(code(page)).toContainText(snippet);
    await page.locator('[data-field="hide-cubic"]').fill('2, 0, 0, 1');
    await expect(page.locator('[data-field="error"]')).toContainText('slide.hide.easing');
    await page.locator('[data-field="hide-cubic"]').fill('0.3, 0, 0.2, 1');
    await page.locator('[data-field="show-preset"]').selectOption('scale');
    await page.locator('[data-field="show-scale"]').fill('1.2');
    await page.locator('[data-field="show-origin"]').selectOption('left');
    await expect(code(page)).toContainText('show: scaleOnShowAnim({');
    await expect(code(page)).toContainText('from: 1.2,');
    await expect(page.locator('[data-field="error"]')).toHaveCount(0);
    await page.locator('[data-field="panelClass"]').fill('demo-drawer');
    await expect(code(page)).toContainText("panelClass: 'demo-drawer'");
    await page.locator('[data-field="expandMaxWidth"]').fill('60vw');
    await expect(code(page)).toContainText("maxWidth: '60vw'");
    await page.locator('[data-field="expandMargin"]').fill('12');
    await expect(code(page)).toContainText('margin: 12');
    await page.locator('[data-field="expandAlign"]').selectOption('end');
    await expect(code(page)).toContainText("align: 'end'");
    await page.locator('[data-field="dropZoneWidth"]').fill('300');
    await expect(code(page)).toContainText('width: 300');
    await page.locator('[data-field="expand"]').uncheck();
    await expect(code(page)).toContainText('expand: false');

    await page.locator('[data-field="target"]').selectOption('esquerdo');
    await page.locator('[data-field="title"]').fill('Pedido');
    await page.locator('[data-field="groupKey"]').fill('vendas');
    await page.locator('[data-field="text"]').fill('Olá');
    await page.locator('[data-field="activate"]').uncheck();
    await page.locator('[data-field="closable"]').uncheck();
    await page.locator('[data-field="confirmClose"]').check();
    await page.locator('[data-field="lockToContainer"]').check();
    for (const text of [
      "containerKey: 'esquerdo'",
      "title: 'Pedido'",
      "groupKey: 'vendas'",
      "text: 'Olá'",
      'activate: false',
      'closable: false',
      'canClose',
      'canMove',
    ]) {
      await expect(code(page)).toContainText(text);
    }

    await page.locator('[data-action="open-3"]').click();
    // maxTabs 2 + replace-oldest: the oldest inactive tab is replaced
    await expect(tabLabels(page, 'esquerdo')).toHaveCount(2);
    await expect(container(page, 'esquerdo').locator('.split-tab__close')).toHaveCount(0);
    await expect(container(page, 'esquerdo').locator('.split-expand-button')).toHaveCount(0);
    await expect(container(page, 'esquerdo')).toHaveClass(/demo-drawer/);
  });

  test('containers of the page and of the body can be enabled, edited and set as default', async ({
    page,
  }) => {
    await gotoPage(page, 'playground');
    await expect(page.locator('[data-field="effective-default"]')).toHaveText('body-right');

    await page.locator('[data-enable="body-left"]').check();
    await page.locator('[data-edit="body-left"]').click();
    await expect(page.locator('[data-field="editing"]')).toHaveText('body-left');
    await page.locator('[data-field="mode"]').selectOption('push');
    await page.locator('[data-field="size"]').fill('300px');
    await expect(code(page)).toContainText("mode: 'push'");
    await page.locator('[data-default="body-left"]').check();
    await expect(page.locator('[data-field="effective-default"]')).toHaveText('body-left');
    await expect(code(page)).toContainText("registry.setDefaultContainer('body-left')");
    await page.locator('[data-action="open"]').click();
    await expect(tabLabels(page, 'body-left')).toHaveText(['Nova aba']);
    await expect(page.locator('.split-body-host--left')).toBeVisible();

    await page.locator('[data-enable="direito"]').check();
    await expect(code(page)).toContainText("registry.registerContainer('direito', hostDireito");
    await page.locator('[data-field="target"]').selectOption('direito');
    await page.locator('[data-field="title"]').fill('No push');
    await page.locator('[data-action="open"]').click();
    await expect(tabLabels(page, 'direito')).toHaveText(['No push']);

    // Disabling the default goes back to the automatic default.
    await page.locator('[data-enable="body-left"]').uncheck();
    await expect(page.locator('[data-field="effective-default"]')).toHaveText('body-right');
    await expect(page.locator('.split-body-host--left')).toHaveCount(0);
  });

  test('errors are shown on the page', async ({ page }) => {
    await gotoPage(page, 'playground');
    await page.locator('[data-field="maxTabs"]').fill('1');
    await page.locator('[data-field="target"]').selectOption('esquerdo');
    await page.locator('[data-action="open-3"]').click();
    await expect(page.locator('[data-field="error"]')).toContainText('SplitContainerFullError');
  });

  test('reset restores the defaults', async ({ page }) => {
    await gotoPage(page, 'playground');
    await page.locator('[data-field="maxTabs"]').fill('2');
    await page.locator('[data-enable="body-top"]').check();
    await page.locator('[data-action="reset"]').click();
    await expect(code(page)).toContainText(
      "registry.registerContainer('esquerdo', hostEsquerdo, {\n  label: 'Esquerdo',\n  side: 'left',\n});",
    );
    await expect(code(page)).not.toContainText('maxTabs');
    await expect(code(page)).not.toContainText('top');
  });
});
