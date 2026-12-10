import { Injectable, signal } from '@angular/core';

interface ExampleEntry {
  id: string;
  title: string;
  element: HTMLElement;
}

@Injectable({ providedIn: 'root' })
export class ExampleIndex {
  private readonly entries = signal<readonly ExampleEntry[]>([]);
  readonly items = this.entries.asReadonly();

  add(entry: ExampleEntry): () => void {
    this.entries.update((items) => [...items, entry]);
    return () => this.entries.update((items) => items.filter((item) => item !== entry));
  }
}
