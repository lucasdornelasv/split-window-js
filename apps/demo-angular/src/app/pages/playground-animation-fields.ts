import type { SplitAnimationPhase } from '@split-window/core';

interface FieldBase {
  key: string;
  label: string;
  attentionOnly?: boolean;
}

type AnimationField = FieldBase &
  (
    | { kind: 'number'; min?: number; max?: number; step?: number }
    | { kind: 'text'; supports?: (value: string) => boolean }
    | { kind: 'select'; choices: readonly string[] }
  );

function numberField(key: string, label: string, min?: number, max?: number): AnimationField {
  return { kind: 'number', key, label, min, max };
}

const angleFields: readonly AnimationField[] = [
  numberField('fromAngle', 'Ângulo inicial (°)'),
  numberField('toAngle', 'Ângulo final ou de pico (°)'),
  { kind: 'number', key: 'returnAngle', label: 'Ângulo de retorno (°)', attentionOnly: true },
  {
    kind: 'number',
    key: 'count',
    label: 'Balanços',
    min: 1,
    max: 100,
    step: 1,
    attentionOnly: true,
  },
];
function cssSupports(property: string, value: string): boolean {
  return typeof CSS === 'undefined' || CSS.supports(property, value);
}

function radiusField(key: string, label: string, attentionOnly = false): AnimationField {
  return {
    key,
    label,
    kind: 'text',
    attentionOnly,
    supports: (value) => cssSupports('clip-path', `circle(${value} at 50% 50%)`),
  };
}

function colorField(label: string, supportsEffect: (value: string) => boolean): AnimationField {
  return {
    kind: 'text',
    key: 'color',
    label,
    supports: (value) => cssSupports('color', value) && supportsEffect(value),
  };
}

const radiusFields: readonly AnimationField[] = [
  {
    kind: 'text',
    key: 'centerX',
    label: 'Centro X (comprimento CSS)',
    supports: (value) => cssSupports('clip-path', `circle(10px at ${value} 50%)`),
  },
  {
    kind: 'text',
    key: 'centerY',
    label: 'Centro Y (comprimento CSS)',
    supports: (value) => cssSupports('clip-path', `circle(10px at 50% ${value})`),
  },
  radiusField('fromRadius', 'Raio inicial (comprimento CSS)'),
  radiusField('toRadius', 'Raio final ou de pico (comprimento CSS)'),
  radiusField('returnRadius', 'Raio de retorno (comprimento CSS)', true),
];

const fields: Readonly<Partial<Record<string, readonly AnimationField[]>>> = {
  tilt: [{ kind: 'select', key: 'axis', label: 'Eixo', choices: ['x', 'y', 'z'] }, ...angleFields],
  flip: [
    { kind: 'select', key: 'axis', label: 'Eixo', choices: ['x', 'y'] },
    numberField('perspective', 'Perspectiva (px)', Number.MIN_VALUE),
    ...angleFields,
  ],
  iris: radiusFields,
  blurFade: [
    numberField('fromBlur', 'Desfoque inicial (px)', 0),
    numberField('toBlur', 'Desfoque final ou de pico (px)', 0),
    {
      kind: 'number',
      key: 'returnBlur',
      label: 'Desfoque de retorno (px)',
      min: 0,
      attentionOnly: true,
    },
  ],
  lift: [
    numberField('fromElevation', 'Elevação inicial (px)', 0),
    numberField('toElevation', 'Elevação final ou de pico (px)', 0),
    {
      kind: 'number',
      key: 'returnElevation',
      label: 'Elevação de retorno (px)',
      min: 0,
      attentionOnly: true,
    },
    numberField('blur', 'Desfoque da sombra (px)', 0),
    colorField('Cor da sombra (CSS)', (value) =>
      cssSupports('box-shadow', `0px 12px 24px ${value}`),
    ),
  ],
  stretch: [
    { kind: 'select', key: 'axis', label: 'Eixo', choices: ['x', 'y'] },
    numberField('fromScale', 'Escala inicial', Number.MIN_VALUE),
    numberField('toScale', 'Escala final ou de pico', Number.MIN_VALUE),
    {
      kind: 'number',
      key: 'returnScale',
      label: 'Escala de retorno',
      min: Number.MIN_VALUE,
      attentionOnly: true,
    },
  ],
  outlinePulse: [
    numberField('width', 'Espessura do contorno (px)', 0),
    numberField('offset', 'Afastamento do contorno (px)'),
    colorField('Cor do contorno (CSS)', (value) => cssSupports('outline-color', value)),
  ],
  highlightSweep: [
    {
      kind: 'select',
      key: 'direction',
      label: 'Direção da faixa',
      choices: ['left', 'right', 'top', 'bottom'],
    },
    numberField('width', 'Largura da faixa (%)', 0, 100),
    numberField('fromPosition', 'Posição inicial (%)'),
    numberField('toPosition', 'Posição final (%)'),
    colorField('Cor da faixa (CSS)', (value) =>
      cssSupports('background-image', `linear-gradient(90deg, transparent, ${value}, transparent)`),
    ),
  ],
};

export function animationFields(
  preset: string,
  phase: SplitAnimationPhase,
): readonly AnimationField[] {
  const options = fields[preset] ?? [];
  return phase === 'attention' ? options : options.filter((field) => !field.attentionOnly);
}

export function invalidAnimationText(field: AnimationField, value: unknown): boolean {
  return (
    field.kind === 'text' &&
    typeof value === 'string' &&
    !!value.trim() &&
    field.supports?.(value.trim()) === false
  );
}

export function extraAnimationOptions(
  preset: string,
  phase: SplitAnimationPhase,
  values: Readonly<Record<string, string | number | null>>,
): Record<string, string | number> {
  const options: Record<string, string | number> = {};
  for (const field of animationFields(preset, phase)) {
    const value = values[field.key];
    if (field.kind === 'number') {
      if (
        typeof value === 'number' &&
        Number.isFinite(value) &&
        value >= (field.min ?? -Infinity) &&
        value <= (field.max ?? Infinity) &&
        (field.step !== 1 || Number.isInteger(value))
      )
        options[field.key] = value;
    } else if (
      typeof value === 'string' &&
      value.trim() &&
      (field.kind === 'text' ? !invalidAnimationText(field, value) : field.choices.includes(value))
    ) {
      options[field.key] = value.trim();
    }
  }
  return options;
}
