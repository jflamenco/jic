/**
 * Sanitizador del editor: deja las etiquetas y estilos de formato que el editor produce y quita todo lo demás (scripts,
 * eventos, `javascript:`, iframes). El de Angular borra `style`, y con él colores, tamaños, fuentes y alineaciones.
 * Se arma en un `<template>`: su contenido no carga imágenes ni corre nada mientras se revisa.
 */
const ETIQUETAS = new Set(
  'p br div span font b strong i em u s strike del sub sup ul ol li h1 h2 h3 h4 h5 h6 blockquote pre code a img table thead tbody tfoot tr td th hr'.split(
    ' ',
  ),
);
const ATRIBUTOS = new Set([
  'style',
  'href',
  'src',
  'alt',
  'title',
  'colspan',
  'rowspan',
  'face',
  'color',
  'size',
  'width',
  'height',
  'target',
]);
const ESTILOS = new Set([
  'color',
  'background-color',
  'font-size',
  'font-family',
  'font-weight',
  'font-style',
  'text-decoration',
  'text-align',
  'width',
  'border',
  'border-collapse',
  'padding',
]);
const ENLACE = /^(https?:|mailto:|tel:|#|\/)/i;
const IMAGEN = /^(https?:|data:image\/(png|jpe?g|gif|webp);base64,|\/)/i;

export function limpiarHtml(html: string): string {
  if (!html) return '';
  const t = document.createElement('template');
  t.innerHTML = html;
  limpiarNodo(t.content);
  return t.innerHTML;
}

function limpiarNodo(raiz: ParentNode): void {
  for (const n of Array.from(raiz.childNodes)) {
    if (n.nodeType === Node.COMMENT_NODE) {
      n.remove();
      continue;
    }
    if (!(n instanceof Element)) continue;
    const etiqueta = n.localName;
    if (!ETIQUETAS.has(etiqueta)) {
      // Lo de adentro de una etiqueta extraña se conserva como texto; script, style e iframe se van enteros.
      if (['script', 'style', 'iframe', 'object', 'embed', 'template'].includes(etiqueta)) n.remove();
      else {
        limpiarNodo(n);
        n.replaceWith(...Array.from(n.childNodes));
      }
      continue;
    }
    for (const a of Array.from(n.attributes)) {
      const nombre = a.name.toLowerCase();
      const valor = a.value.trim();
      if (!ATRIBUTOS.has(nombre)) n.removeAttribute(a.name);
      else if (nombre === 'href' && !ENLACE.test(valor)) n.removeAttribute(a.name);
      else if (nombre === 'src' && !IMAGEN.test(valor)) n.removeAttribute(a.name);
      else if (nombre === 'style') {
        const estilos = valor
          .split(';')
          .map((d) => d.split(':').map((x) => x.trim()))
          .filter(([p, v]) => p && v && ESTILOS.has(p.toLowerCase()) && !/url\(|expression|javascript:/i.test(v))
          .map(([p, v]) => `${p.toLowerCase()}: ${v}`);
        if (estilos.length) n.setAttribute('style', estilos.join('; '));
        else n.removeAttribute('style');
      }
    }
    if (etiqueta === 'a' && n.getAttribute('target')) n.setAttribute('rel', 'noopener noreferrer');
    limpiarNodo(n);
  }
}
