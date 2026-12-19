import { expect, test } from '@playwright/test';
import { container, dragTab, gotoPage, tab, tabRole } from './helpers';

test.describe('Aparência da biblioteca', () => {
  test('CSS ajusta toolbar e botões sem alterar o padrão do outro painel', async ({ page }) => {
    await gotoPage(page, 'arraste');
    await page.locator('[data-action="seed"]').click();
    const source = container(page, 'origem');
    const destination = container(page, 'destino');
    await expect(source.locator('.split-close-all-button')).toHaveCSS('width', '24px');
    await page.addStyleTag({
      content: `split-container[data-container-key="origem"] {
        --split-toolbar-bg: rgb(12 34 56);
        --split-button-size: 32px;
        --split-tab-radius: 10px;
      }`,
    });
    await expect(source.locator('.split-actions')).toHaveCSS('background-color', 'rgb(12, 34, 56)');
    await expect(source.locator('.split-close-all-button')).toHaveCSS('width', '32px');
    await expect(source.locator('[data-tab-id]').first()).toHaveCSS(
      'border-top-left-radius',
      '10px',
    );
    await expect(destination.locator('.split-close-all-button')).toHaveCSS('width', '24px');
  });

  test('a galeria aplica temas distintos e mantém abas acessíveis', async ({ page }) => {
    await gotoPage(page, 'aparencia');
    const dark = container(page, 'tema-dark');
    const cyan = container(page, 'tema-ciano');
    await expect(dark).toHaveCSS('background-color', 'rgb(17, 24, 39)');
    await expect(cyan).toHaveCSS('background-color', 'rgb(236, 254, 255)');
    await expect(page.getByRole('heading', { name: 'Vermelho arredondado' })).toBeVisible();
    await expect(dark.getByRole('tab', { name: 'Resumo' })).toBeVisible();
  });

  test('templates substituem a aparência e preservam ativação e fechamento', async ({ page }) => {
    await gotoPage(page, 'aparencia');
    const panel = container(page, 'tema-templates');
    await expect(panel.getByRole('button', { name: 'Tela cheia' })).toHaveCount(0);
    const summary = tabRole(page, 'tema-templates', 'Resumo');
    await expect(summary).toHaveAttribute('aria-selected', 'true');
    await summary.focus();
    await page.keyboard.press('ArrowRight');
    await expect(tabRole(page, 'tema-templates', 'Detalhes Prioritária')).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await panel.getByRole('button', { name: 'Fechar todas as abas' }).click();
    await expect(panel.getByRole('tab')).toHaveCount(0);
  });

  test('a aparência acompanha o diálogo e a aba personalizada ao mover', async ({ page }) => {
    await gotoPage(page, 'aparencia');
    await page.getByRole('button', { name: 'Abrir diálogo Dark' }).click();
    await expect(container(page, 'body-dialog')).toHaveCSS('background-color', 'rgb(17, 24, 39)');
    await expect(
      page.locator('[data-split-part="backdrop"][data-container-key="body-dialog"]'),
    ).toHaveCSS('background-color', 'rgba(2, 6, 23, 0.7)');
    await page.keyboard.press('Escape');
    await expect(container(page, 'body-dialog')).not.toBeVisible();
    const bodyCss = await page.addStyleTag({
      content:
        '[data-split-part="body-host"][data-container-key="body-right"] { --split-body-z-index: 1200; }',
    });
    await page.getByRole('button', { name: 'Abrir painel ciano' }).click();
    await expect(
      page.locator('[data-split-part="body-host"][data-container-key="body-right"]'),
    ).toHaveCSS('z-index', '1200');
    await bodyCss.evaluate((style) => {
      style.parentNode?.removeChild(style);
    });
    await expect(
      page.locator('[data-split-part="body-host"][data-container-key="body-right"]'),
    ).toHaveCSS('z-index', '1040');
    const body = container(page, 'body-right');
    await body.getByRole('button', { name: 'Fechar todas as abas' }).click();
    await expect(body).not.toBeVisible();

    const source = container(page, 'tema-templates');
    await source.getByRole('tab', { name: 'Detalhes Prioritária' }).click();
    await source.getByRole('textbox', { name: 'Rascunho' }).fill('Preservar');
    await dragTab(
      page,
      tab(page, 'tema-templates', 'Detalhes Prioritária'),
      tab(page, 'tema-destino', 'Destino'),
      {
        beforeDrop: async () => {
          await expect(page.locator('[data-split-part="drag-preview"]')).toHaveCSS(
            'background-color',
            'rgb(253, 230, 138)',
          );
        },
      },
    );
    const destination = container(page, 'tema-destino');
    const moved = destination.getByRole('tab', { name: 'Detalhes Prioritária' });
    await expect(moved).toBeVisible();
    await moved.click();
    await expect(destination.getByRole('textbox', { name: 'Rascunho' })).toHaveValue('Preservar');
    await expect(destination).toHaveCSS('background-color', 'rgb(236, 254, 255)');
  });

  test('o Playground atualiza o tema em uso e exporta a variável', async ({ page }) => {
    await gotoPage(page, 'playground');
    await page.locator('[data-field="target"]').selectOption('esquerdo');
    await page.getByRole('button', { name: 'Abrir Content', exact: true }).click();
    const shell = container(page, 'esquerdo');
    const tabs = shell.getByRole('tab');
    await expect(tabs).toHaveCount(1);
    const before = await tabs.first().getAttribute('id');
    await page.getByText('Aparência e templates', { exact: true }).first().click();
    const appearance = page.getByTestId('playground-appearance');
    await appearance.getByLabel('Receita de aparência').selectOption('dark');
    await expect(shell).toHaveCSS('background-color', 'rgb(17, 24, 39)');
    await appearance.getByLabel('--split-bg', { exact: true }).fill('#123456');
    await expect(shell).toHaveCSS('background-color', 'rgb(18, 52, 86)');
    await expect(appearance.getByLabel('CSS gerado')).toHaveValue(/--split-bg: #123456/);
    await expect(tabs.first()).toHaveAttribute('id', before!);
    await appearance.getByRole('button', { name: 'Restaurar aparência' }).click();
    await expect(shell).toHaveCSS('background-color', 'rgb(255, 255, 255)');

    await appearance.getByLabel('Escopo').selectOption('panel');
    await appearance.getByLabel('--split-bg', { exact: true }).fill('#123456');
    await appearance.getByLabel('Escopo').selectOption('container');
    await appearance.getByLabel('--split-bg', { exact: true }).fill('#fedcba');
    await expect(shell).toHaveCSS('background-color', 'rgb(18, 52, 86)');
    await expect(appearance.getByLabel('CSS gerado')).toHaveValue(/#fedcba[\s\S]*#123456/);
    await appearance.getByLabel('Grupo de variáveis').selectOption('surface');
    await appearance.getByLabel('--split-content-bg', { exact: true }).fill('rgb(255 0 0 / 0.5)');
    await expect(shell.getByRole('tabpanel')).toHaveCSS('background-color', 'rgba(255, 0, 0, 0.5)');
    await expect(shell.locator('[data-split-part="content"]')).toHaveCSS(
      'background-color',
      'rgba(0, 0, 0, 0)',
    );

    await appearance.getByLabel('Escopo').selectOption('tab');
    await appearance.getByLabel('--split-content-padding', { exact: true }).fill('13px');
    await expect(shell.getByRole('tabpanel')).toHaveCSS('padding-top', '13px');
    await expect(shell.locator('[data-split-part="content"]')).toHaveCSS('padding-top', '0px');
  });
});
