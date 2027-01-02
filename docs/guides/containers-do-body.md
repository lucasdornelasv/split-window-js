# Containers do body

Os Containers do body têm seis chaves reservadas (`body-left`, `body-right`, `body-top`, `body-bottom`, `body-dialog` e `body-toast`). Nas quatro laterais, o modo padrão abre um Painel com abas sobre a página. Em `body-dialog`, cada Content abre no próprio Painel por padrão. Os Painéis são montados na primeira abertura e fecham quando ficam vazios (`closeWhenEmpty: true`).

Nenhum lado vem habilitado. `useBodyContainers()` sem argumentos equivale a `{ right: true, dialog: true, default: 'right' }`. Com um objeto, habilita só os lados informados: `true` usa apenas os `defaults`, e um objeto sobrescreve qualquer opção para aquele lado. As opções aceitas são as de container, com o lado vindo da chave. `size` define a largura nas laterais e a altura no topo e rodapé (padrão `'420px'`). `mode: 'push'` faz o painel empurrar a página em vez de abrir por cima (`overlay`, o padrão); veja [Modos e animação](modos-e-animacao.md).

Também dá para ligar direto no provide, sem `provideAppInitializer`: `provideSplitWindows({ bodyContainers: true })` equivale a `useBodyContainers()`, e um objeto é repassado como está. Os padrões de `containerDefaults.body` valem nas duas formas. O modo pode sobrescrevê-los. `useBodyContainers().defaults` e as opções do lado têm prioridade sobre o modo.

`body-dialog` usa um diálogo centralizado na viewport por padrão. Para um Painel em `body-right` assumir essa apresentação, inclua `dialog` em `allowedModes` do lado direito.

Com `mode: 'dialog'`, a chave continua identificando o container, e `position.horizontal` e `position.vertical` definem a posição. Nesse layout, `size` define a largura e `backdrop` controla o fundo e a interação fora do painel. Veja [Dialog](modos-e-animacao.md#dialog).

## Toast

Habilite `body-toast` com `toast: true` ou um objeto. Cada `open()` cria um Painel com um Content. `position.horizontal` aceita `left`, `center` e `right`. `position.vertical` aceita `top`, `center` e `bottom`. A posição padrão é o canto inferior direito da viewport.

```ts
provideSplitWindows({
  bodyContainers: {
    right: true,
    default: 'right',
    toast: {
      position: { horizontal: 'center', vertical: 'top', margin: 16 },
      panel: { defaultSize: { width: 360 } },
      stack: { max: 4, onReject: 'cancel' },
    },
  },
});

const ref = manager.open(AvisoSalvoComponent, {
  containerKey: 'body-toast',
  title: 'Alterações salvas',
});
```

Os toasts mais recentes entram no início da pilha no topo ou no centro vertical e no fim da pilha na base. No centro vertical, o conjunto inteiro é centralizado. O Painel permanece na pilha e conta para `stack.max` até o fim da animação de saída. Reconfigurar `position` muda a pilha inteira de lugar.

O toast abre acima dos painéis flutuantes da biblioteca, sem backdrop e sem mover o foco. Um `title` explícito é anunciado ao abrir. O botão de fechar e `ref.dismiss()` usam o guard `canClose`. Os toasts continuam visíveis durante um diálogo modal da biblioteca, com seus controles temporariamente inertes.

`toast` é um nome de modo reservado e seu layout pertence a `body-toast`. Uma definição registrada com outro nome pode usar `extends: 'toast'` e ser selecionada na configuração desse Container. Veja o [exemplo de toasts na tela Modos](http://localhost:4200/#/modos?exemplo=pilha-toast).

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
