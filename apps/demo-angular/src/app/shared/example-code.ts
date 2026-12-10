/** An expression already written as TypeScript, such as a callback or an easing helper. */
export class Code {
  constructor(readonly text: string) {}
}

const identifier = /^[a-zA-Z_$][\w$]*$/;

/** Formats demo configurations as TypeScript with valid string escapes and trailing commas. */
export function literal(value: unknown, indent = ''): string {
  if (value instanceof Code) return value.text.replace(/\n/g, `\n${indent}`);
  if (typeof value === 'string') {
    const escaped = JSON.stringify(value).slice(1, -1).replace(/\\"/g, '"').replace(/'/g, "\\'");
    return `'${escaped}'`;
  }
  const nextIndent = indent + '  ';
  if (Array.isArray(value)) {
    if (!value.length) return '[]';
    return `[\n${value.map((item) => `${nextIndent}${literal(item ?? null, nextIndent)},`).join('\n')}\n${indent}]`;
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value).filter(([, entry]) => entry !== undefined);
    if (!entries.length) return '{}';
    const fields = entries.map(([key, entry]) => {
      const field = identifier.test(key) ? key : literal(key);
      return `${nextIndent}${field}: ${literal(entry, nextIndent)},`;
    });
    return `{\n${fields.join('\n')}\n${indent}}`;
  }
  return JSON.stringify(value) ?? 'undefined';
}
