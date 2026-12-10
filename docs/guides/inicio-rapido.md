# Início rápido

`provideSplitWindows()` registra o `SplitWindowManager` e o `SplitContainerRegistry`. Os dois não são `providedIn: 'root'`: só existem com o provider, e são criados na primeira injeção. Por isso a aplicação pode injetar só o registry (num `provideAppInitializer`, por exemplo) para configurar os containers em tempo de execução, sem instanciar o manager.

Nenhum container existe por padrão. `provideSplitWindows({ bodyContainers: true })` (ou `registry.useBodyContainers()` sem argumentos) é um atalho para `{ right: true, dialog: true, default: 'right' }`: habilita o Container fixo da borda direita (`body-right`) como padrão e o `body-dialog` para diálogos. A partir daí, `open()` sem `containerKey` abre nele. Sem padrão explícito, o padrão é o primeiro container configurado.

## Exemplo

```ts
// app.config.ts
providers: [
  // body-right as the default container and body-dialog for dialogs
  provideSplitWindows({ bodyContainers: true }),
]

// any component
private manager = inject(SplitWindowManager);

open() {
  const ref = this.manager.open(NoteTabComponent, { title: 'Nota' });
  ref.result.subscribe({ next: (value) => console.log('closed with', value), error: () => {} });
}
```

O componente aberto pode injetar `SplitActiveWindow` (como o `NoteTabComponent` do demo, em [shared/tabs.ts](../../apps/demo-angular/src/app/shared/tabs.ts)):

```ts
export class NoteTabComponent {
  readonly window = inject(SplitActiveWindow);
  // template: {{ window.label() }} em {{ window.containerKey() }}
  //           <button (click)="window.close('done')">Fechar pela aba</button>
}
```

## Regras

- Abrir várias vezes com o mesmo título numera as abas: Nota, Nota (2), Nota (3)…
- `result` é um Observable por abertura. `close(valor)` emite o valor e completa. `dismiss(motivo)` entrega o motivo como erro. `destroy()` completa a abertura em curso.
- O container do body é criado no primeiro `open()` e fecha (fica oculto) quando a última aba fecha.
- Sem `provideSplitWindows()`, injetar o manager ou o registry falha com o erro de injeção do Angular.
- Sem `injector` nas opções, o pai da aba é o `EnvironmentInjector` do manager (como no `NgbModal`).
- `ref.setInputData({ ... })` atualiza os inputs do componente aberto: só os que ele declara (pelo nome da propriedade ou pelo alias), ignorando chaves desconhecidas e valores `undefined`.

## Criar, fechar e reabrir um Content

```ts
const ref = manager.create(NoteTabComponent, { title: 'Rascunho', persist: true });
ref.open();
ref.result.subscribe({ next: (value) => console.log(value), error: () => {} });
await ref.close();
ref.open({ containerKey: 'body-dialog' });
await ref.destroy();
```

`create()` inicializa o Content em memória e `open()` da ref o coloca em um Painel. `manager.open()` usa o mesmo fluxo e inicializa o Content após a admissão. Com `persist: true`, fechar libera a vaga do Painel e mantém a instância em memória. Depois de `hidden`, chame `ref.open()` para começar um novo ciclo e assine o novo `result` ou `asRequest()`.

## A aba como requisição

```ts
const ref = this.manager.open(NoteTabComponent, {
  title: 'Pedido',
  inputs: { text: 'Aguardando' },
});
ref.asRequest<string>().subscribe({
  next: (value) => (this.result = value), // ref.close('done') inside the tab
  complete: () => (this.status = 'finished'), // also on dismiss, with no value
});
ref.setInputData({ text: 'Atualizado' });
```

- `asRequest()` emite o resultado do `close` e completa; no `dismiss` (ou se a abertura foi rejeitada) completa sem valor. As emissões saem no `asapScheduler`.
- Cancelar a inscrição antes da resposta faz `dismiss` da aba (passando pelo `canClose`). Por baixo, é o `ref.attachTo(subscription)`: liga a aba a uma `Subscription` nos dois sentidos (fechar a aba encerra a subscription; encerrar a subscription com a aba aberta faz `dismiss`) e devolve o vínculo, que pode ser desfeito com `unsubscribe()`.
- Numa aba já fechada, `asRequest()` responde a partir do `result`.

## Links

- Tela de demonstração: [`#/inicio`](http://localhost:4200/#/inicio) (rode `npm start`)
- Fonte: [apps/demo-angular/src/app/pages/quick-start.page.ts](../../apps/demo-angular/src/app/pages/quick-start.page.ts)
- Próximo: [Containers](containers.md)
