# Containers

Um Container é uma área registrada por chave, ligada a uma `div` da aplicação. Ele pode ser registrado pelo template, com a diretiva `splitContainer`, ou por código, com `registry.registerContainer(key, host, options)`. Ao abrir ou mover um Content para o Container, a biblioteca monta um Painel se precisar. Cada Painel tem a própria barra de controles.

O container de cada `open()` é resolvido em cascata, `options.containerKey ?? padrão`. O padrão é definido por `setDefaultContainer(key)`, pelo input `splitContainerDefault` da diretiva ou pelo `default` de `useBodyContainers`. Sem nenhum desses, o padrão é automático: o **primeiro container configurado**, na ordem de registro. Uma chave informada que não existe lança `SplitContainerNotFoundError`, em vez de cair no padrão em silêncio.

## Exemplo

```html
<!-- by directive, anywhere in the page -->
<div splitContainer="esquerdo"></div>
<div splitContainer="direito" [splitContainerOptions]="{ name: 'Direito' }"></div>
```

```ts
// by code
registry.registerContainer('programatico', hostElement, { tabs: { max: 4 } });

// open in a container, or in the default one
manager.open(NoteTabComponent, { containerKey: 'esquerdo', title: 'Esquerdo' });
registry.setDefaultContainer('direito');
manager.open(NoteTabComponent); // goes to 'direito'
```

No demo, o container programático é registrado no `ngAfterViewInit` (quando o `viewChild` do host já existe) e desregistrado no `ngOnDestroy`:

```ts
ngAfterViewInit(): void {
  this.registry.registerContainer('programatico', this.host().nativeElement, { tabs: { max: 4 } });
}

ngOnDestroy(): void {
  this.registry.unregisterContainer('programatico');
}
```

## Regras

- Para trocar as opções sem desregistrar o container, use `registry.updateContainerOptions(key, options)` ou atualize o input `splitContainerOptions`. A nova configuração substitui as opções locais e as abas abertas são preservadas.

- A diretiva registra no `ngOnInit` e desregistra no destroy. Um `open()` no `ngOnInit` de um componente posterior já encontra o container.
- Desregistrar fecha as abas com `dismiss('container-removed')`, sem passar pelo `canClose`. Um container dentro de um `@if` ou de uma rota perde as abas quando o host sai da tela.
- Trocar a chave da diretiva desregistra a antiga e registra a nova. `[splitContainerDefault]="true"` define o padrão; `false` remove o padrão se ele for esse container.
- Registrar uma chave já registrada lança `SplitDuplicateContainerError` (desregistre antes para trocar o host). Chaves `body-*` são reservadas (`SplitReservedContainerKeyError`).
- Desregistrar o container padrão faz o padrão voltar a ser o primeiro container que restou.
- `setDefaultContainer(null)` remove a escolha explícita e volta ao padrão automático. `getDefaultContainer()` devolve o padrão em vigor (explícito ou automático) e `null` só enquanto nenhum container está configurado; `hasExplicitDefaultContainer()` diz se ele foi escolhido.
- `provideSplitWindows({ containerDefaults })` define padrões compartilhados, como `tabs`, `stack`, `openPreference`, `closeWhenEmpty`, `closedDropZone`, `expand` e `backdrop`. Veja a [precedência dos padrões](#precedência-dos-padrões).
- `name` é o nome de exibição cadastrado para o Container. `label` identifica a zona de soltura e fornece o nome acessível do diálogo. Ambos usam a chave como padrão. `closeWhenEmpty` é `false` por padrão nos Containers da aplicação com os layouts `inline`, `push` e `overlay`. Um Painel vazio nesses Containers exibe o texto `labels.emptyContainer`.
- Consultas: `hasContainer(key)`, `getContainerKeys()`, `isContainerOpen(key)`.

## Links

- Tela de demonstração: [`#/containers`](http://localhost:4200/#/containers)
- Fonte: [apps/demo-angular/src/app/pages/containers.page.ts](../../apps/demo-angular/src/app/pages/containers.page.ts)

## Containers, painéis e conteúdos

O Container é o registro identificado por `containerKey`. A diretiva `splitContainer` liga o registro à sua `div`. Cada Painel tem uma `panelKey` própria, um backdrop, um ciclo de animação e um ou mais Contents. Com abas habilitadas, cada Content aparece como uma aba.

```ts
registry.registerContainer('pilha-inline', host, {
  name: 'Resultados',
  stack: { enabled: true, max: 2 },
  tabs: { showWhenMultiple: true, max: 3 },
  openPreference: 'painel',
  closeWhenEmpty: true,
});

const ref = manager.open(NoteTabComponent, {
  containerKey: 'pilha-inline',
  openMode: 'auto',
});

manager.open(NoteTabComponent, { panelKey: ref.panelKey!, openMode: 'tab' });
```

O exemplo de painéis empilhados na tela `#/modos` usa o mesmo registro. Com `stack.enabled: false`, o Container admite um Painel por vez. Com `tabs.enabled: false`, o Painel admite um Content. Por padrão, `dialog` habilita `stack` e desabilita `tabs`. `toast` sempre usa a pilha com um Content por Painel. Os demais modos habilitam `tabs` e desabilitam `stack` por padrão. `showWhenMultiple` exibe as abas a partir do segundo Content, mantendo os controles do Painel visíveis.

Tanto `stack.max` quanto `tabs.max` aceitam um número ou uma função que retorna `true` quando se atingiu o limite. `canOpen` pode recusar mesmo com uma vaga livre. As verificações são síncronas. `tabs.onFull` e `tabs.onReject` seguem as políticas de abas. Para `stack.onFull`, o comportamento disponível é rejeitar a criação. `stack.onReject` decide entre erro, cancelamento ou redirecionamento. Os aliases `maxTabs`, `onFull` e `onReject` antigos continuam disponíveis.

| `openMode` | Destino                                                             |
| ---------- | ------------------------------------------------------------------- |
| `'auto'`   | Tenta `openPreference` (`'tab'` por padrão) e depois a outra opção. |
| `'tab'`    | Primeiro Painel aberto que aceite o Content, na ordem de abertura.  |
| `'painel'` | Um novo Painel, dentro dos limites do Container.                    |

Passe `panelKey` para endereçar diretamente um Painel. `ref.moveTo(panelKey)` transfere um Content preservando sua instância. Use `manager.movePanel(panelKey, containerKey)` para transferir um Painel inteiro. O destino fornece o modo, o backdrop e a animação. O menu de três pontos lista as opções de `allowedModes` para mudar a apresentação dentro do mesmo Container.

Se movimentar um Content abrir o Painel de destino ou fechar o de origem, o Painel correspondente executa `show` ou `hide`. Um Painel que permanece aberto muda de posição imediatamente. Os eventos de transição identificam o Painel e o Container.

## Tamanhos do Painel

Defina os presets em `panel.sizes` e o tamanho inicial em `panel.defaultSize`. Na abertura, `panel.size` aceita o nome de um preset ou um objeto com `width` e `height`. Uma abertura aceita que reutiliza o Painel aplica o tamanho solicitado ao mesmo Painel.

```ts
const options: SplitContainerOptions = {
  mode: 'dialog',
  panel: {
    sizes: {
      compacto: { width: '24rem' },
      amplo: { width: '75vw', height: '70vh' },
    },
    defaultSize: 'compacto',
  },
};

manager.open(NotaComponent, {
  containerKey: 'detalhes',
  panel: { size: 'amplo' },
});
```

Passe `options` em `[splitContainerOptions]` ou no registro por código. Em Containers laterais o tamanho define a largura. Em topo ou rodapé, define a altura. Um tamanho personalizado pode atualizar só uma dimensão. Um preset aplica as dimensões que ele define.

## Precedência dos padrões

O registry do core resolve as opções do Container na seguinte ordem, da menor para a maior prioridade.

1. `containerDefaults` global.
2. Padrões do tipo em `containerDefaults.custom` ou `containerDefaults.body`.
3. Configuração do modo inicial.
4. `useBodyContainers().defaults`, para os lados do body.
5. Opções locais do Container.

As opções de abas, pilha e backdrop são mescladas, e os presets de tamanho são combinados por nome. Cada lado do body pode acrescentar um preset e usar os presets definidos nas camadas anteriores. A validação de um modo alternativo resolve a apresentação que será aplicada ao Painel quando o usuário escolher aquele modo.

## Bloqueio de rolagem

`scrollLock` pode ser definido pelo modo e sobrescrito nas opções do Container. O padrão `false` mantém a rolagem habilitada. `'parent'` bloqueia o ancestral rolável mais próximo da `div` registrada. Se não houver um ancestral rolável, a janela continua livre. `'window'` bloqueia a rolagem da janela. A área de conteúdo do Painel continua rolável.

Uma área compartilhada por vários Painéis fica bloqueada até o último terminar de fechar. Ao mover um Painel, aplica-se a configuração do Container de destino. O bloqueio pode ser usado com ou sem backdrop.

```ts
registry.registerContainer('detalhes', host, {
  mode: 'dialog',
  scrollLock: 'window',
  backdrop: { blur: 8 },
});
```
