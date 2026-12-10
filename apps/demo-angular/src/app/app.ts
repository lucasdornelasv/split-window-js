import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { DEMO_GROUPS, DEMO_PAGES } from './app.routes';
import { ExampleIndex } from './shared/example-index';

@Component({
  selector: 'demo-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="layout" [class.menu-open]="menuOpen()">
      <header class="masthead">
        <a class="brand" routerLink="/inicio" (click)="menuOpen.set(false)">SplitWindow</a>
        <button
          class="demo-button menu-button"
          type="button"
          aria-controls="demo-navigation"
          [attr.aria-expanded]="menuOpen()"
          (click)="menuOpen.update(toggle)"
        >
          {{ menuOpen() ? 'Fechar menu' : 'Menu' }}
        </button>
      </header>
      <nav id="demo-navigation" class="nav" aria-label="Telas de demonstração">
        @for (group of groups; track group.title) {
          <div class="nav-group">
            <p>{{ group.title }}</p>
            @for (page of group.pages; track page.path) {
              <a
                [routerLink]="'/' + page.path"
                routerLinkActive="active"
                ariaCurrentWhenActive="page"
                [attr.data-page]="page.path"
                (click)="menuOpen.set(false)"
                >{{ page.title }}</a
              >
            }
          </div>
        }
      </nav>
      <main class="main">
        <div class="main-inner">
          @if (examples().length > 1) {
            <nav class="example-index" aria-label="Exemplos desta página">
              <span>Nesta página</span>
              <ul>
                @for (example of examples(); track example.id) {
                  <li>
                    <a
                      [routerLink]="pagePath()"
                      queryParamsHandling="merge"
                      [queryParams]="{ exemplo: example.id }"
                      [attr.aria-current]="selected() === example.id ? 'location' : null"
                      (click)="repeatJump(example.id)"
                      >{{ example.title }}</a
                    >
                  </li>
                }
              </ul>
            </nav>
          }
          <router-outlet />
        </div>
      </main>
    </div>
  `,
  styles: `
    .layout {
      display: grid;
      grid-template-columns: 224px minmax(0, 1fr);
      grid-template-rows: auto 1fr;
      min-height: 100dvh;
    }
    .masthead,
    .nav {
      grid-column: 1;
      background: var(--demo-surface);
      border-right: 1px solid var(--demo-border);
    }
    .masthead {
      grid-row: 1;
      padding: 1.2rem 0.9rem 0.7rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .brand {
      font-size: 1.2rem;
      font-weight: 770;
      color: var(--demo-fg);
      text-decoration: none;
    }
    .nav {
      grid-row: 2;
      padding: 0.45rem 0.7rem 1.25rem;
      position: sticky;
      top: 0;
      align-self: start;
      max-height: 100dvh;
      overflow: auto;
    }
    .layout {
      background: linear-gradient(
        to right,
        var(--demo-surface) 223px,
        var(--demo-border) 224px,
        var(--demo-page) 224px
      );
    }
    .nav-group + .nav-group {
      margin-top: 0.8rem;
    }
    .nav-group p {
      margin: 0 0 0.23rem;
      padding-inline: 0.45rem;
      color: var(--demo-muted);
      font-size: 0.78rem;
      font-weight: 700;
    }
    .nav a {
      display: block;
      padding: 0.36rem 0.48rem;
      border-radius: 6px;
      color: var(--demo-fg);
      text-decoration: none;
      font-size: 0.89rem;
    }
    .nav a:hover {
      background: var(--demo-accent-soft);
    }
    .nav a.active {
      background: var(--demo-accent-soft);
      color: var(--demo-accent);
      font-weight: 700;
    }
    .menu-button {
      display: none;
    }
    .main {
      grid-column: 2;
      grid-row: 1 / 3;
      min-width: 0;
      padding: clamp(0.9rem, 2.4vw, 2.5rem);
    }
    .main-inner {
      max-width: 1320px;
      margin-inline: auto;
      min-width: 0;
    }
    .example-index {
      border-bottom: 1px solid var(--demo-border);
      margin-block-end: 1rem;
      padding-block-end: 0.55rem;
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 0.35rem 0.8rem;
      font-size: 0.85rem;
    }
    .example-index span {
      color: var(--demo-muted);
      font-weight: 670;
      white-space: nowrap;
    }
    .example-index ul {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem 0.8rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .example-index a {
      color: var(--demo-accent);
      text-underline-offset: 0.2em;
    }
    .example-index a[aria-current] {
      font-weight: 750;
    }
    @media (max-width: 720px) {
      .layout {
        display: block;
        background: var(--demo-page);
      }
      .masthead {
        position: sticky;
        top: 0;
        z-index: 20;
        border-width: 0 0 1px;
        padding: 0.65rem 0.9rem;
      }
      .menu-button {
        display: inline-block;
      }
      .nav {
        display: none;
        position: static;
        border-width: 0 0 1px;
        max-height: none;
      }
      .menu-open .nav {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(135px, 100%), 1fr));
        gap: 0.75rem;
      }
      .nav-group + .nav-group {
        margin-top: 0;
      }
    }
  `,
})
export class App {
  private readonly router = inject(Router);
  private readonly activeUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  readonly pagePath = computed(() => this.activeUrl().split(/[?#]/)[0]);
  readonly selected = computed(() =>
    this.router.parseUrl(this.activeUrl()).queryParamMap.get('exemplo'),
  );
  readonly groups = DEMO_GROUPS.map((title) => ({
    title,
    pages: DEMO_PAGES.filter((page) => page.group === title),
  }));
  readonly examples = inject(ExampleIndex).items;
  readonly menuOpen = signal(false);
  readonly toggle = (open: boolean) => !open;

  constructor() {
    effect((onCleanup) => {
      const selected = this.selected();
      const example = this.examples().find((item) => item.id === selected);
      if (!example) return;
      const frame = requestAnimationFrame(() => this.jump(example.element));
      onCleanup(() => cancelAnimationFrame(frame));
    });
    effect((onCleanup) => {
      this.pagePath();
      const frame = requestAnimationFrame(() => {
        if (!this.selected()) window.scrollTo({ top: 0 });
      });
      onCleanup(() => cancelAnimationFrame(frame));
    });
  }

  repeatJump(id: string): void {
    if (this.selected() !== id) return;
    const item = this.examples().find((example) => example.id === id);
    if (item) this.jump(item.element);
  }

  private jump(element: HTMLElement): void {
    element.scrollIntoView({ block: 'start' });
    element.querySelector('h2')?.focus({ preventScroll: true });
  }
}
