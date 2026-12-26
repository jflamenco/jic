/** Medidas como las acepta DevExtreme: número = px, texto tal cual («90%», «auto», «60vw»), función = se evalúa. */
export type Medida = number | string | (() => number | string) | null | undefined;

export function aCss(medida: Medida): string | null {
  const v = typeof medida === 'function' ? medida() : medida;
  if (v == null || v === '') return null;
  return typeof v === 'number' ? `${v}px` : /^\d+(\.\d+)?$/.test(v) ? `${v}px` : v;
}

let siguiente = 0;
/** Un id de DOM único para enlazar etiqueta y campo. */
export function idUnico(prefijo = 'jic'): string {
  return `${prefijo}-${++siguiente}`;
}
