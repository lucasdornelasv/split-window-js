import type { Routes } from '@angular/router';

export const DEMO_GROUPS = [
  'Primeiros passos',
  'Containers e Painéis',
  'Aparência e interação',
  'Ciclo de vida',
  'Experimente',
] as const;

export const DEMO_PAGES = [
  {
    path: 'inicio',
    group: 'Primeiros passos',
    title: 'Início rápido',
    load: () => import('./pages/quick-start.page'),
  },
  {
    path: 'containers',
    group: 'Containers e Painéis',
    title: 'Containers',
    load: () => import('./pages/containers.page'),
  },
  {
    path: 'body',
    group: 'Containers e Painéis',
    title: 'Containers do body',
    load: () => import('./pages/body.page'),
  },
  {
    path: 'modos',
    group: 'Aparência e interação',
    title: 'Modos e animação',
    load: () => import('./pages/modes.page'),
  },
  {
    path: 'abas',
    group: 'Containers e Painéis',
    title: 'Abas e numeração',
    load: () => import('./pages/tabs.page'),
  },
  {
    path: 'limite',
    group: 'Containers e Painéis',
    title: 'Limite de abas',
    load: () => import('./pages/limits.page'),
  },
  {
    path: 'fechamento',
    group: 'Ciclo de vida',
    title: 'Fechamento',
    load: () => import('./pages/closing.page'),
  },
  {
    path: 'arraste',
    group: 'Aparência e interação',
    title: 'Drag and drop',
    load: () => import('./pages/drag.page'),
  },
  {
    path: 'tela-cheia',
    group: 'Aparência e interação',
    title: 'Tela cheia',
    load: () => import('./pages/fullscreen.page'),
  },
  {
    path: 'eventos',
    group: 'Ciclo de vida',
    title: 'Eventos',
    load: () => import('./pages/events.page'),
  },
  {
    path: 'erros',
    group: 'Ciclo de vida',
    title: 'Erros',
    load: () => import('./pages/errors.page'),
  },
  {
    path: 'paineis',
    group: 'Containers e Painéis',
    title: 'Painéis',
    load: () => import('./pages/panels.page'),
  },
  {
    path: 'aparencia',
    group: 'Aparência e interação',
    title: 'Backdrop e gestos',
    load: () => import('./pages/appearance.page'),
  },
  {
    path: 'playground',
    group: 'Experimente',
    title: 'Playground',
    load: () => import('./pages/playground.page'),
  },
] as const;

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'inicio' },
  ...DEMO_PAGES.map((page) => ({
    path: page.path,
    title: `${page.title} — SplitWindow`,
    loadComponent: () => page.load().then((m) => m.default),
  })),
  { path: '**', redirectTo: 'inicio' },
];
