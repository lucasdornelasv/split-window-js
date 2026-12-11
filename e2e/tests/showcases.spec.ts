import { expect, test } from '@playwright/test';

test.describe('Catálogo de exemplos', () => {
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
