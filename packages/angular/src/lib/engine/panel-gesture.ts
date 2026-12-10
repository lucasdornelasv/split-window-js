import type { SplitBodySide } from '@split-window/core';

export interface GestureAxis {
  side: SplitBodySide;
  axis: 'width' | 'height';
  sign: 1 | -1;
}

export function gestureAxis(side: SplitBodySide): GestureAxis {
  return {
    side,
    axis: side === 'top' || side === 'bottom' ? 'height' : 'width',
    sign: side === 'top' || side === 'left' ? -1 : 1,
  };
}

export function gestureOffset(axis: GestureAxis, distance: number): { x: number; y: number } {
  const offset = axis.sign * distance;
  return axis.axis === 'width' ? { x: offset, y: 0 } : { x: 0, y: offset };
}

export function pointerCoordinate(axis: GestureAxis, event: PointerEvent): number {
  return axis.axis === 'width' ? event.clientX : event.clientY;
}

export function gesturePosition(
  startSize: number,
  outward: number,
  stops: readonly number[],
  dismiss: boolean,
): { size: number; distance: number } {
  const min = stops[0] ?? startSize;
  const max = stops.at(-1) ?? startSize;
  return {
    size: Math.min(max, Math.max(min, startSize - outward)),
    distance: dismiss ? Math.max(0, outward - (startSize - min)) : 0,
  };
}

export function shouldDismissGesture(distance: number, size: number, speed: number): boolean {
  return distance >= Math.max(48, size / 4) || (distance >= 12 && speed > 0.55);
}

export function closestStop(stops: readonly number[], size: number): number | undefined {
  return stops.reduce<number | undefined>(
    (closest, stop) =>
      closest === undefined || Math.abs(stop - size) < Math.abs(closest - size) ? stop : closest,
    undefined,
  );
}
