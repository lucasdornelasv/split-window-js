import { expect, test } from '@playwright/test';

test.describe('Catálogo de exemplos', () => {
  test('empilha toasts no centro do viewport e fecha o vão ao remover um card', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/modos?exemplo=pilha-toast');
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page
      .locator('[data-example="pilha-toast"]')
      .getByRole('button', { name: 'Reiniciar' })
      .click();
    const open = page.getByRole('button', { name: 'Abrir toast', exact: true });
    await open.click();
    await open.click();
    await open.click();

    const stack = page.locator('[data-split-part="toast-stack"]');
    const cards = stack.locator('split-container');
    await expect(stack).toHaveAttribute('data-placement', 'center-center');
    await expect(cards).toHaveCount(3);
    await expect(cards.first()).toContainText('Aviso 3');
    await expect(cards.last()).toContainText('Aviso 1');
    await expect(open).toBeFocused();

    const bounds = async () => {
      const top = (await cards.first().boundingBox())!;
      const bottom = (await cards.last().boundingBox())!;
      return { top, bottom, centerY: (top.y + bottom.y + bottom.height) / 2 };
    };
    const before = await bounds();
    expect(before.centerY).toBeCloseTo(422, 0);
    expect(before.top.x).toBeGreaterThanOrEqual(16);
    expect(before.top.x + before.top.width).toBeLessThanOrEqual(374);

    await cards.nth(1).getByRole('button', { name: 'Fechar aba: Aviso 2' }).click();
    await expect(cards).toHaveCount(2);
    const after = await bounds();
    expect(after.top.y).toBeGreaterThan(before.top.y);
    expect(after.centerY).toBeCloseTo(422, 0);
    expect(errors).toEqual([]);
  });

  test('devolve o foco à ação do toast depois de fechar um modal', async ({ page }) => {
    await page.goto('/#/modos?exemplo=pilha-toast');
    await page.getByRole('button', { name: 'Abrir toast', exact: true }).click();
    const stack = page.locator('[data-split-part="toast-stack"]');
    const close = stack.getByRole('button', { name: 'Fechar aba: Aviso 1' });
    await close.focus();
    await page
      .locator('[data-action="open-stack-dialog"]')
      .evaluate((button: HTMLButtonElement) => button.click());
    await expect(stack).toHaveAttribute('inert', '');
    await expect(page.getByRole('dialog')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(stack).not.toHaveAttribute('inert', '');
    await expect(close).toBeFocused();
  });

  test('mantém visível o fim da pilha de toasts na base quando há rolagem', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 260 });
    await page.goto('/#/playground?cenario=pilha-toast');
    await page.locator('[data-field="positionVertical"]').selectOption('bottom');
    const open = page.getByRole('button', { name: 'Abrir Content', exact: true });
    await open.evaluate((button: HTMLButtonElement) => {
      button.click();
      button.click();
    });
    const stack = page.locator('[data-split-part="toast-stack"]');
    await expect(stack.locator('split-container')).toHaveCount(2);
    await expect
      .poll(() => stack.evaluate((element) => element.scrollHeight - element.clientHeight))
      .toBeGreaterThan(0);
    await expect
      .poll(() =>
        stack.evaluate(
          (element) => element.scrollHeight - element.clientHeight - element.scrollTop,
        ),
      )
      .toBeLessThan(2);
  });

  test('abre uma seção por link direto, dá foco ao título e mostra seu código', async ({
    page,
  }) => {
    await page.goto('/#/modos?exemplo=dialogo-ancorado');
    const anchored = page.locator('[data-example="dialogo-ancorado"]');
    await expect(anchored.getByRole('heading', { name: 'Diálogo ancorado no pai' })).toBeFocused();
    await expect(anchored.locator('pre')).toContainText('splitContainer="dialog-parent"');
    const index = page.getByRole('navigation', { name: 'Exemplos desta página' });
    await index.getByRole('link', { name: 'Overlay cobre o conteúdo' }).click();
    await expect(page).toHaveURL(/exemplo=layout-overlay/);
    const overlay = page.locator('[data-example="layout-overlay"]');
    await expect(overlay.getByRole('heading', { name: 'Overlay cobre o conteúdo' })).toBeFocused();
    await overlay.getByRole('button', { name: 'Abrir no overlay' }).click();
    await expect(page.locator('split-container[data-container-key="modo-overlay"]')).toBeVisible();
  });

  test('mantém demonstração e código da mesma seção ao copiar', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: (text: string) => {
            document.documentElement.dataset['copiedCode'] = text;
            return Promise.resolve();
          },
        },
      });
    });
    await page.goto('/#/body');
    const tint = page.locator('[data-example="body-tint"]');
    await tint.getByRole('button', { name: 'Copiar código' }).click();
    await expect(tint.getByRole('status')).toHaveText('Código copiado.');
    const copied = await page.locator('html').getAttribute('data-copied-code');
    expect(copied).toContain('opacity: 0, blur: 8');
    await tint.getByRole('button', { name: 'Ativar cenário' }).click();
    await tint.getByRole('button', { name: 'Abrir diálogo global' }).click();
    const backdrop = page.locator('.split-container-backdrop');
    await expect(backdrop).toHaveCSS('backdrop-filter', 'blur(8px)');
  });

  test('abre um cenário no Playground pelo celular e mantém ações próximas ao resultado', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/inicio');
    const menu = page.getByRole('button', { name: 'Menu', exact: true });
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await menu.click();
    const navigation = page.getByRole('navigation', { name: 'Telas de demonstração' });
    await navigation.getByRole('link', { name: 'Backdrop e gestos' }).click();
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    const blur = page.locator('[data-example="blur-sem-escurecimento"]');
    await blur.getByRole('link', { name: 'Editar no Playground' }).click();
    await expect(page).toHaveURL(/playground\?cenario=dialogo-blur/);
    await expect(page.locator('[data-field="scenario"]')).toHaveValue('dialogo-blur');
    await expect(page.locator('[data-field="editing"]')).toHaveText('esquerdo');
    const sizes = await page.evaluate(() => ({
      viewport: innerWidth,
      document: document.documentElement.scrollWidth,
      toolbar: document.querySelector('.pg-toolbar')!.getBoundingClientRect().top,
      editor: document.querySelector('[data-editor]')!.getBoundingClientRect().top,
    }));
    expect(sizes.document).toBe(sizes.viewport);
    expect(sizes.toolbar).toBeLessThan(sizes.editor);
    await page.getByRole('button', { name: 'Abrir Content', exact: true }).click();
    await expect(page.locator('split-container[data-container-key="esquerdo"]')).toBeVisible();
  });

  test('troca o motor mantendo o mesmo descriptor e atualiza o código', async ({ page }) => {
    await page.goto('/#/modos?exemplo=transicoes');
    const example = page.locator('[data-example="transicoes"]');
    await example
      .getByRole('combobox', { name: 'Motor do mesmo descriptor' })
      .selectOption('keyframes');
    await expect(example.locator('pre.code')).toContainText("animationEngine: 'keyframes'");
    await expect(example.locator('pre.code')).toContainText('offset: 0.5');
    await example.getByRole('button', { name: 'Abrir diálogo animado' }).click();
    await expect(
      page.locator('split-container[data-container-key="animacao-atencao"]'),
    ).toBeVisible();
    await expect(example.locator('[data-log="transitions"]')).toContainText(
      'animacao-atencao: show',
    );
  });

  test('observa aba e pais separadamente na seção dos refs', async ({ page }) => {
    await page.goto('/#/eventos?exemplo=refs-da-hierarquia');
    const example = page.locator('[data-example="refs-da-hierarquia"]');
    await example.getByRole('button', { name: 'Abrir Content observado' }).click();
    await example.getByRole('button', { name: 'Abrir segundo Content' }).click();
    await expect(example.locator('[data-log="hierarchy"]')).toContainText(
      'tabChanged: aba visível',
    );
    await example.getByRole('button', { name: 'Mover para o destino' }).click();
    await expect(example.locator('[data-log="hierarchy"]')).toContainText(
      'containerChanged: refs-destino',
    );
    await expect(
      example.locator('split-container[data-container-key="refs-destino"]'),
    ).toBeVisible();
  });
});
