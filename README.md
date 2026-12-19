# SplitWindow

Biblioteca de abas em containers, no estilo das abas de um navegador desktop: numeração por grupo + título, reordenação e movimentação entre containers por arraste sem destruir o componente, tela cheia e fechamento com confirmação.

- **Core independente de framework** (`@split-window/core`): estado e regras (registry, stacks, numeração, limites, fechamento, arraste, tela cheia, eventos RxJS e erros). Não cria nada na tela.
- **Adaptador Angular** (`@split-window/angular`): API no formato do `NgbOffcanvas`/`NgbModal`, `open(content, options)` devolve uma ref, com a diferença de que existem **vários containers registrados por chave**, cada um com seu stack de abas: divs da aplicação em qualquer posição da página ou painéis fixos nas bordas da janela.

## Pacotes

| Pacote                                                                        | Conteúdo                                                                                                                                                | Peer dependencies                                          |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| [`@split-window/core`](packages/core/README.md)                               | Estado, regras e contrato `SplitWindowEngine` para adaptadores. Inclui `@split-window/core/testing` (engine falsa).                                     | `rxjs`                                                     |
| [`@split-window/angular`](packages/angular/README.md)                         | `provideSplitWindows`, `SplitWindowManager`, `SplitContainerRegistry`, `SplitActiveWindow`, diretiva `splitContainer`, shell e drag and drop com o CDK. | `@angular/core`, `@angular/common`, `@angular/cdk`, `rxjs` |
| [`@split-window/css-animation`](packages/css-animation/README.md)             | Motor de animação por classes de estado e `transitionend`.                                                                                              | —                                                          |
| [`@split-window/keyframes-animation`](packages/keyframes-animation/README.md) | Motor de animação com Web Animations (keyframes).                                                                                                       | —                                                          |

Os pacotes são versionados juntos (mesma versão).

## Instalação

```bash
npm install @split-window/angular @split-window/core @angular/cdk
```

## Configuração mínima

```ts
// app.config.ts
import { type ApplicationConfig } from '@angular/core';
import { provideSplitWindows } from '@split-window/angular';

export const appConfig: ApplicationConfig = {
  providers: [
    // body-right como padrão e body-dialog para diálogos
    provideSplitWindows({ bodyContainers: true }),
  ],
};
```

```ts
// qualquer componente
import { SplitWindowManager } from '@split-window/angular';

export class NotasComponent {
  private readonly manager = inject(SplitWindowManager);

  open() {
    const ref = this.manager.open(NoteTabComponent, { title: 'Nota' });
    ref.result.subscribe({
      next: (value) => console.log('closed with', value),
      error: () => {},
    });
  }
}
```

Abrir três vezes gera as abas "Nota", "Nota (2)" e "Nota (3)" no painel da direita. Dentro do componente aberto, injete `SplitActiveWindow` para fechar, renomear ou acompanhar o container atual.

## Guias

Um guia por tela do app de demonstração ([índice](docs/guides/README.md)):

| Guia                                                    | Demo           |
| ------------------------------------------------------- | -------------- |
| [Início rápido](docs/guides/inicio-rapido.md)           | `#/inicio`     |
| [Containers](docs/guides/containers.md)                 | `#/containers` |
| [Containers do body](docs/guides/containers-do-body.md) | `#/body`       |
| [Modos e animação](docs/guides/modos-e-animacao.md)     | `#/modos`      |
| [Abas e numeração](docs/guides/abas-e-numeracao.md)     | `#/abas`       |
| [Limite de abas](docs/guides/limite-de-abas.md)         | `#/limite`     |
| [Fechamento](docs/guides/fechamento.md)                 | `#/fechamento` |
| [Drag and drop](docs/guides/drag-and-drop.md)           | `#/arraste`    |
| [Tela cheia](docs/guides/tela-cheia.md)                 | `#/tela-cheia` |
| [Eventos](docs/guides/eventos.md)                       | `#/eventos`    |
| [Erros](docs/guides/erros.md)                           | `#/erros`      |
| [Aparência](docs/guides/aparencia.md)                   | `#/aparencia`  |
| [Playground](docs/guides/playground.md)                 | `#/playground` |

Referência da API do core: `npm run docs:api` (gera `docs/api`). A especificação completa está em [split-window-plano.md](split-window-plano.md).

## Desenvolvimento

O repositório usa **npm workspaces** (`packages/core`, `packages/css-animation`, `packages/keyframes-animation`, `packages/angular` e `e2e`) com o Angular CLI; o app de demonstração fica em `apps/demo-angular`.

```bash
npm install
```

| Comando                                            | O que faz                                                                                                                                                                        |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm start`                                        | Sobe o app de demonstração (`ng serve demo-angular`), em `http://localhost:4200`.                                                                                                |
| `npm run build`                                    | Compila o core e os motores de animação (`tsc`), o adaptador Angular (ng-packagr) e o app de demonstração. Também: `build:core`, `build:engines`, `build:angular`, `build:demo`. |
| `npm test`                                         | Testes do core (Vitest, sem DOM, com cobertura), dos motores de animação e do adaptador Angular (zoneless e com `zone.js`). Também: `test:engines`.                              |
| `npm run test:core` / `npm run test:core:coverage` | Só o core, com ou sem cobertura.                                                                                                                                                 |
| `npm run test:angular`                             | Só o adaptador Angular, zoneless (`ng test angular --watch=false`).                                                                                                              |
| `npm run test:angular -- -c zone`                  | Adaptador Angular com `zone.js`.                                                                                                                                                 |
| `npm run e2e`                                      | Playwright em Chromium, Firefox e WebKit sobre o app de demonstração (sobe o servidor na porta 4300). Rode `npx playwright install` antes, na primeira vez.                      |
| `npm run lint`                                     | ESLint (`eslint .`).                                                                                                                                                             |
| `npm run format` / `npm run format:check`          | Prettier.                                                                                                                                                                        |
| `npm run typecheck`                                | `tsc --noEmit` no core, nos motores, no adaptador, no app e no e2e.                                                                                                              |
| `npm run docs:api`                                 | Referência da API do core e dos motores com TypeDoc, em `docs/api`.                                                                                                              |
| `npm run release -- --dry-run`                     | Mostra os arquivos que seriam empacotados no npm após o build.                                                                                                                   |

Os testes end-to-end usam só roles e atributos `data-*`; `DEMO_URL` (ou `DEMO_COMMAND` e `DEMO_PORT`) permite rodá-los contra outro servidor.

## Demo no GitHub Pages

O workflow [pages.yml](.github/workflows/pages.yml) compila o demo em cada push na `main` e publica `dist/demo-angular/browser`. A fonte do site em **Settings → Pages** deve ser **GitHub Actions**. Depois de habilitar a fonte, o primeiro deploy também pode ser iniciado em **Actions → Demo no GitHub Pages → Run workflow**.

[Abrir o demo](https://lucasdornelasv.github.io/split-window-js/) · [Modos e animação](https://lucasdornelasv.github.io/split-window-js/#/modos) · [Playground](https://lucasdornelasv.github.io/split-window-js/#/playground)

## Publicação

Os pacotes são publicados no npm na organização [`@split-window`](https://www.npmjs.com/org/split-window), todos com a mesma versão.

1. Rode `npm run version:set -- <versão>`, atualize o `CHANGELOG.md` e rode `npm install` para sincronizar o lockfile.
2. Faça o commit e envie a `main`. Crie e envie a tag correspondente à versão. Por exemplo, `git tag v0.7.0 && git push origin v0.7.0`.
3. O workflow valida a versão de todos os pacotes, roda lint, checagem de tipos, testes e builds e publica com provenance, na ordem core → motores de animação → Angular. [Workflow de release](.github/workflows/release.yml)

| Formato da tag  | Exemplo         | Canal no npm |
| --------------- | --------------- | ------------ |
| `vX.Y.Z`        | `v0.7.0`        | `latest`     |
| `vX.Y.Z-beta.N` | `v0.8.0-beta.1` | `next`       |

O workflow usa **Trusted Publishing**. Nas configurações de cada um dos quatro pacotes no npm, habilite **Allow publishing** para o repositório `lucasdornelasv/split-window-js` e o workflow `release.yml`. Revise os tokens e as permissões de publicação no npm para restringir outros caminhos de publicação.

Para conferir localmente o conteúdo dos pacotes, rode `npm run build` e `npm run release -- --dry-run`. O pacote Angular é publicado de `packages/angular/dist`. Se uma publicação falhar no meio, execute novamente o mesmo workflow. As versões que já estiverem no npm serão puladas.
