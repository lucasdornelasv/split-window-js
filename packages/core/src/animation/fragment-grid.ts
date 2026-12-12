import type { AnimationPlayer, FragmentGrid, ResolvedAnimation } from './animation-descriptor.js';

// Structural browser types keep the core independent of lib.dom.
interface Surface {
  style: { cssText: string; clipPath: string };
  offsetWidth: number;
  offsetHeight: number;
  offsetLeft: number;
  offsetTop: number;
  cloneNode(deep: boolean): Surface;
  querySelectorAll(selector: string): ArrayLike<Surface>;
  after(node: Bitmap): void;
}
interface Bitmap extends Surface {
  width: number;
  height: number;
  src: string;
  decode(): Promise<void>;
  remove(): void;
  setAttribute(name: string, value: string): void;
  getContext(kind: '2d'): {
    globalAlpha: number;
    setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void;
    clearRect(x: number, y: number, w: number, h: number): void;
    drawImage(image: Bitmap, ...coords: number[]): void;
  } | null;
}
interface Browser {
  document: { createElement(tag: string): Bitmap };
  XMLSerializer: new () => { serializeToString(node: Surface): string };
  getComputedStyle(
    node: Surface,
  ): ArrayLike<string> & { opacity: string; getPropertyValue(key: string): string };
  requestAnimationFrame(fn: () => void): number;
  cancelAnimationFrame(id: number): void;
}

function snapshot(view: Browser, shell: Surface, w: number, h: number) {
  const copy = shell.cloneNode(true);
  const originals = [shell, ...Array.from(shell.querySelectorAll('*'))];
  const copies = [copy, ...Array.from(copy.querySelectorAll('*'))];
  originals.forEach((node, i) => {
    const style = view.getComputedStyle(node);
    copies[i].style.cssText =
      Array.from(style, (key) => key + ':' + style.getPropertyValue(key) + ';').join('') +
      'animation:none;transition:none;';
  });
  copy.style.cssText += ';position:static;margin:0;transform:none;opacity:1;';
  const html = new view.XMLSerializer().serializeToString(copy);
  const image = view.document.createElement('img');
  image.src =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject width="100%" height="100%">${html}</foreignObject></svg>`,
    );
  return image;
}

export function playGrid<T>(
  plan: ResolvedAnimation<T>,
  grid: FragmentGrid,
  source: T,
  window: unknown,
  play: (plan: ResolvedAnimation<T>) => AnimationPlayer,
): AnimationPlayer {
  const view = window as Browser;
  const shell = source as unknown as Surface;
  const w = shell.offsetWidth,
    h = shell.offsetHeight;
  const canvas = view.document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx || !w || !h) return play(plan);
  const raster = view.document.createElement('canvas');
  raster.width = w;
  raster.height = h;
  const buffer = raster.getContext('2d');
  if (!buffer) return play(plan);
  const image = snapshot(view, shell, w, h);
  const { rows, columns, tiles, relative } = grid;
  const tw = w / columns,
    th = h / rows;
  const padX = Math.min(
    w,
    Math.ceil(
      tiles.reduce((max, t) => Math.max(max, Math.abs(t.dx)), 0) * (relative ? w / 100 : 1),
    ),
  );
  const padY = Math.min(
    h,
    Math.ceil(
      tiles.reduce((max, t) => Math.max(max, Math.abs(t.dy)), 0) * (relative ? h / 100 : 1),
    ),
  );
  canvas.width = w + 2 * padX;
  canvas.height = h + 2 * padY;
  canvas.style.cssText = `position:absolute;pointer-events:none;left:${shell.offsetLeft - padX}px;top:${shell.offsetTop - padY}px;width:${canvas.width}px;height:${canvas.height}px;`;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.setAttribute('data-split-fragments', String(tiles.length));
  const oldClip = shell.style.clipPath;
  shell.style.clipPath = 'inset(100%)';
  let id = 0,
    stopped = false;
  let player: AnimationPlayer | undefined;
  function clear() {
    if (stopped) return;
    stopped = true;
    view.cancelAnimationFrame(id);
    canvas.remove();
    shell.style.clipPath = oldClip;
  }
  // The engine drives the real shell's opacity, including easing, delay and repeats.
  const draw = () => {
    const alpha = Number(view.getComputedStyle(shell).opacity);
    const progress = 1 - alpha;
    const scale = 1 - progress * 0.76;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = alpha;
    for (let i = 0; i < tiles.length; i++) {
      const tile = tiles[i];
      const x = (i % columns) * tw,
        y = Math.floor(i / columns) * th;
      const angle = (tile.spin * progress * Math.PI) / 180;
      const a = Math.cos(angle) * scale,
        b = Math.sin(angle) * scale;
      ctx.setTransform(
        a,
        b,
        -b,
        a,
        padX + x + tw / 2 + tile.dx * progress * (relative ? w / 100 : 1),
        padY + y + th / 2 + tile.dy * progress * (relative ? h / 100 : 1),
      );
      ctx.drawImage(raster, x, y, tw, th, -tw / 2, -th / 2, tw, th);
    }
    id = view.requestAnimationFrame(draw);
  };
  const finished = image
    .decode()
    .then(
      () => true,
      () => false,
    )
    .then((ready) => {
      if (stopped) return;
      if (!ready) clear();
      player = play(plan);
      if (ready) {
        buffer.drawImage(image, 0, 0);
        shell.after(canvas);
        draw();
      }
      return player.finished;
    })
    .catch((error) => {
      clear();
      player?.dispose();
      throw error;
    });
  return {
    finished,
    cancel() {
      clear();
      player?.cancel();
    },
    dispose() {
      clear();
      player?.dispose();
    },
  };
}
