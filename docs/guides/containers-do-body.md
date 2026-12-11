# Containers do body

Os Containers do body têm cinco chaves reservadas (`body-left`, `body-right`, `body-top`, `body-bottom` e `body-dialog`). Nas quatro laterais, o modo padrão abre um Painel com abas sobre a página. Em `body-dialog`, cada Content abre no próprio Painel por padrão. Os Painéis são montados na primeira abertura e fecham quando ficam vazios (`closeWhenEmpty: true`).

Nenhum lado vem habilitado. `useBodyContainers()` sem argumentos equivale a `{ right: true, dialog: true, default: 'right' }`. Com um objeto, habilita só os lados informados: `true` usa apenas os `defaults`, e um objeto sobrescreve qualquer opção para aquele lado. As opções aceitas são as de container, com o lado vindo da chave. `size` define a largura nas laterais e a altura no topo e rodapé (padrão `'420px'`). `mode: 'push'` faz o painel empurrar a página em vez de abrir por cima (`overlay`, o padrão); veja [Modos e animação](modos-e-animacao.md).

Também dá para ligar direto no provide, sem `provideAppInitializer`: `provideSplitWindows({ bodyContainers: true })` equivale a `useBodyContainers()`, e um objeto é repassado como está. Os padrões de `containerDefaults.body` valem nas duas formas. O modo pode sobrescrevê-los. `useBodyContainers().defaults` e as opções do lado têm prioridade sobre o modo.

`body-dialog` usa um diálogo centralizado na viewport por padrão. Para um Painel em `body-right` assumir essa apresentação, inclua `dialog` em `allowedModes` do lado direito.

Com `mode: 'dialog'`, a chave continua identificando o container, e `position.horizontal` e `position.vertical` definem a posição. Nesse layout, `size` define a largura e `backdrop` controla o fundo e a interação fora do painel. Veja [Dialog](modos-e-animacao.md#dialog).

## Exemplo

```ts
import { slideAnim } from '@split-window/core/animations/slide';

provideSplitWindows({
  bodyContainers: true, // body-right as the default, plus body-dialog
  containerDefaults: { body: { mode: 'push', animation: slideAnim() } },
});
```

```ts
registry.useBodyContainers(); // the same, at run time
```

```ts
registry.useBodyContainers({
  defaults: { maxTabs: 8, onFull: 'replace-lru' },
  left: { size: '320px' },
  right: true,
  top: { size: '30vh' },
  bottom: { size: '35vh', maxTabs: 4, onFull: 'reject', onReject: 'redirect-default' },
  default: 'left',
});
```

```ts
registry.useBodyContainers({
  right: { size: '40vw', backdrop: true },
  default: 'right',
});
```

```ts
registry.useBodyContainers({
  // push: the page gets padding-right while the panel is open; animated
  right: { size: '360px', mode: 'push', animation: slideAnim() },
  default: 'right',
});
```

Abrindo num lado específico:

```ts
manager.open(NoteTabComponent, { containerKey: 'body-left', title: 'Aba left' });
```

## Regras

- **Reconfiguração:** `useBodyContainers` pode ser chamado de novo, antes ou depois de registrar outros containers. A configuração nova substitui a anterior: lados não informados são desabilitados, e as abas abertas neles recebem `dismiss('container-removed')`.
- Lados mantidos conservam as abas e recebem as opções novas. Um `maxTabs` menor que o número de abas abertas só vale para as próximas chegadas.
- O padrão só muda se `default` for informado. `default` apontando para um lado não habilitado lança `SplitContainerNotFoundError`.
- Desabilitar o lado que é o padrão faz o padrão voltar a ser automático: o primeiro container que restou.
- `mode: 'push'` soma `size` ao padding de `pushTarget` (padrão `document.body`) enquanto o container está aberto e define `--split-body-offset-<lado>` no `<html>`.
- `backdrop: true` bloqueia a página atrás do container enquanto ele está aberto. Use `backdrop: { closeOnOutsideClick: true }` para fechar ao clicar fora. Veja [Backdrop](modos-e-animacao.md#backdrop).
- `open()` com `containerKey` de um lado não habilitado lança `SplitContainerNotFoundError` com a mensagem "O container 'body-left' não está habilitado. Habilite-o com useBodyContainers()."
- `registerContainer('body-…')` e `unregisterContainer('body-…')` lançam `SplitReservedContainerKeyError`; os lados só são controlados por `useBodyContainers`.
- Durante um arraste, um container do body fechado aparece como painel flutuante na sua borda da janela.
- O tamanho padrão vem de `bodySize` no `provideSplitWindows()`; a camada usa `--split-body-z-index` e o backdrop `--split-backdrop-bg`.

## Links

- Tela de demonstração: [`#/body`](http://localhost:4200/#/body)
- Fonte: [apps/demo-angular/src/app/pages/body.page.ts](../../apps/demo-angular/src/app/pages/body.page.ts)
