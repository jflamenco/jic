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

/**
 * Lo que DevExtreme hace con `elementAttr`: pone esos atributos en el elemento raíz del control (las clases se suman a
 * las que ya tenga). Devuelve con qué deshacerlo cuando el objeto cambie.
 */
export function aplicarAtributos(el: HTMLElement, attrs: Record<string, unknown> | null | undefined): () => void {
  if (!attrs || typeof attrs !== 'object') return () => undefined;
  const clases = String(attrs['class'] ?? '')
    .split(/\s+/)
    .filter(Boolean);
  el.classList.add(...clases);
  const otros = Object.entries(attrs).filter(([k, v]) => k !== 'class' && v != null && v !== false);
  for (const [k, v] of otros) el.setAttribute(k, v === true ? 'true' : String(v));
  return () => {
    el.classList.remove(...clases);
    for (const [k] of otros) el.removeAttribute(k);
  };
}
