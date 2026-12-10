# Eventos

Cada `SplitWindowRef` expõe observables do ciclo de vida da aba e da movimentação. O manager expõe streams globais para quem observa todas as abas (`tabMoved`, `tabRejected`), e também o estado dos containers (`containerStateChanged`) e as transições de abrir/fechar (`containerTransitions`). Os eventos de movimentação disparam tanto no arraste quanto no `moveTo()` programático, porque os dois passam pelo mesmo método.

`result` e `asRequest()` acompanham uma abertura. Os eventos da ref podem acompanhar várias aberturas de um Content persistente e completam em `destroyed`. Os do manager e do registry completam quando o injector de ambiente é destruído.

## Exemplo

```ts
const ref = manager.open(NoteTabComponent, { containerKey: 'eventos-a' });

ref.activated.subscribe(() => ...);
ref.deactivated.subscribe(() => ...);
ref.titleChanged.subscribe(({ title, label }) => ...);
ref.dragStarted.subscribe(() => ...);
ref.dragEnded.subscribe(({ moved }) => ...);
ref.reordered.subscribe(({ from, to }) => ...);
ref.containerChanged.subscribe(({ fromKey, toKey, index, label }) => ...);
ref.closePrevented.subscribe(({ trigger, reason }) => ...);
ref.closed.subscribe((result) => ...);      // before destroy
ref.dismissed.subscribe((reason) => ...);   // before destroy
ref.attached.subscribe(({ containerKey, panelKey, reason }) => ...);
ref.detached.subscribe(({ containerKey, panelKey, reason }) => ...);
ref.hidden.subscribe(() => ...);           // after exit and removal from the Panel
ref.destroyed.subscribe(() => ...);        // after the instance is destroyed

manager.tabMoved.subscribe((e) => ...);
manager.tabRejected.subscribe((e) => ...);
manager.containerStateChanged.subscribe(({ key, open, expanded }) => ...);
manager.containerTransitions.subscribe(({ key, phase, state }) => ...);
```

| Evento                      | Onde    | Quando                                                 | Payload                                                    |
| --------------------------- | ------- | ------------------------------------------------------ | ---------------------------------------------------------- |
| `result`                    | Ref     | Observable: emite no `close`, recebe erro no `dismiss` | resultado ou motivo                                        |
| `closed` / `dismissed`      | Ref     | Ao fechar, antes de destruir                           | resultado ou motivo                                        |
| `closePrevented`            | Ref     | `canClose` recusou um pedido                           | `{ trigger, reason }`                                      |
| `hidden`                    | Ref     | Depois do encerramento visual                          | —                                                          |
| `activated` / `deactivated` | Ref     | Ganhou ou perdeu a posição de aba ativa                | —                                                          |
| `titleChanged`              | Ref     | `setTitle()` ou número recalculado ao mover            | `{ title, label }`                                         |
| `dragStarted` / `dragEnded` | Ref     | Início e fim do arraste (válido ou cancelado)          | — / `{ moved }`                                            |
| `reordered`                 | Ref     | Nova posição no mesmo container                        | `{ from, to }`                                             |
| `containerChanged`          | Ref     | Mudou de container                                     | `{ fromKey, toKey, index, label }`                         |
| `attached` / `detached`     | Ref     | Content entrou ou saiu de um Painel                    | `{ containerKey, panelKey, reason }`                       |
| `destroyed`                 | Ref     | A instância foi destruída                              | —                                                          |
| `tabMoved`                  | Manager | Qualquer `reordered` ou `containerChanged`             | `{ ref, type, fromKey, toKey, fromIndex, toIndex, label }` |
| `tabRejected`               | Manager | Aba recusada por limite                                | `{ context, resolution, redirectTo? }`                     |
| `containerStateChanged`     | Manager | Container aberto, fechado, expandido ou restaurado     | `{ key, open, expanded }`                                  |
| `containerTransitions`      | Manager | Transição de abrir/fechar: início, andamento, fim      | `{ key, phase, state, progress? }`                         |

## Regras

- Com animação, `hidden` da última aba de um container `closeWhenEmpty` só emite quando o container termina de sair; `closed`/`dismissed` continuam imediatos.

- Soltar no mesmo lugar, ou fora de uma lista válida, gera só `dragEnded` com `moved: false`.
- Fechar a aba ativa emite `closed`/`dismissed` da aba, `activated` da vizinha e, por último, `hidden`.
- Ao mover para outro container, a ordem é: `titleChanged` (se o rótulo mudou), `containerChanged` e `tabMoved`.
- `tabMoved.type` é `'reordered'` ou `'containerChanged'`. `tabRejected.resolution` é `'throw'`, `'cancel'`, `'redirect'` ou `'move-refused'` (movimentos).
- Uma abertura rejeitada por `onReject: 'cancel'` termina o Observable da tentativa. Uma ref criada por `create()` pode tentar abrir novamente.
- Mover um Content emite `detached` para a origem e `attached` para o destino. Reordenar, mudar o modo e transferir o Painel inteiro preservam o vínculo entre o Content e o Painel.
- Dentro do componente, prefira os signals do `SplitActiveWindow` (`containerKey()`, `label()`, `isActive()`), que já seguem esses eventos.
- Para tratar a aba como uma requisição RxJS, use `ref.asRequest()` (emite o resultado do `close`) e `ref.attachTo(subscription)` (liga a aba a uma `Subscription`); veja o [início rápido](inicio-rapido.md#a-aba-como-requisição).

## Clique no backdrop

`manager.backdropClick` emite `{ key, originalEvent }` quando o backdrop intercepta um clique. Em `manager.containerTransitions`, a fase opcional `attention` indica a animação do painel em resposta a esse clique. O log da tela [Modos e animação](modos-e-animacao.md#backdrop) mostra os dois eventos.

## Links

- Tela de demonstração: [`#/eventos`](http://localhost:4200/#/eventos)
- Fonte: [apps/demo-angular/src/app/pages/events.page.ts](../../apps/demo-angular/src/app/pages/events.page.ts)

## Eventos da hierarquia

O core cria `SplitContentRef` (também exportado como `SplitWindowRef`), `SplitPanelRef` e `SplitContainerRef`. Use `content.panel()`, `content.container()` e `panel.container()` para navegar a hierarquia. O registry permite buscar refs por chave com `getPanelRef()` e `getContainerRef()`.

| Referência | Eventos                                                                                                                                                                                                        |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Content    | `panelChanged`, `containerRefChanged` e `tabChanged` informam a mudança de vínculo ou de apresentação. No `SplitActiveContentRef` do Angular, o evento de vínculo com o Container se chama `containerChanged`. |
| Panel      | `containerChanged`, `contentsChanged`, `activeContentChanged`, `opened`, `closed`, `expandedChanged`, `showTabsChanged`, `modeChanged`, `modeKeyChanged`, `sizeChanged` e `destroyed`.                         |
| Container  | `optionsChanged`, `panelsChanged` e `unregistered`. O registry também emite `containerRegistered` e `containerUnregistered`.                                                                                   |

As mudanças dos refs trazem `previous` e `current`. Um Content persistido recebe `null` ao perder o vínculo e pode receber um novo Painel ou Container ao reabrir. Transferir um Painel inteiro preserva a identidade do Painel e muda o Container no Painel e nos Contents.
