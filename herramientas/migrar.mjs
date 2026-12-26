#!/usr/bin/env node
/**
 * Pasa pantallas de DevExtreme a JIC: etiquetas dx-/dxi-/dxo- → jic-/jici-/jico-, *dxTemplate → *jicTemplate, y los
 * imports (DxButtonModule → JicButtonModule, DxPopupComponent → JicPopup, confirm/notify) a 'jic'.
 *
 * Uso: node herramientas/migrar.mjs <archivo o carpeta>... [--aplicar] [--forzar] [--datos]
 *   Sin --aplicar sólo informa. Un componente (su .ts y su .html) se migra completo o no se toca: si usa un control
 *   que JIC todavía no tiene, o un atributo enlazado ([x], (x)) que el control JIC no declara, se informa y se salta,
 *   porque Angular no compilaría. --forzar lo migra igual.
 *
 * Los imports de datos (CustomStore, DataSource, ArrayStore) se quedan en DevExtreme salvo con --datos: los stores
 * viajan entre servicios y pantallas, y una pantalla de DevExtreme no acepta un store de JIC. Los controles JIC sí
 * aceptan los de DevExtreme, así que se pasan todos juntos al final, cuando ya no quede ninguna pantalla con dx-.
 *
 * Lo que JIC tiene se lee de sus propias fuentes (input()/model()/output() de cada control), así que este script no
 * lleva una lista aparte que pueda quedar vieja.
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'projects', 'jic', 'src', 'lib');
const args = process.argv.slice(2);
const aplicar = args.includes('--aplicar');
const forzar = args.includes('--forzar');
const datos = args.includes('--datos');
const rutas = args.filter((a) => !a.startsWith('--'));
if (!rutas.length) {
  console.error('Uso: node herramientas/migrar.mjs <archivo o carpeta>... [--aplicar] [--forzar]');
  process.exit(1);
}

// ---------- Qué tiene JIC ----------
function archivosDe(dir, ext) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return n === 'node_modules' ? [] : archivosDe(p, ext);
    return ext.some((e) => p.endsWith(e)) && !p.endsWith('.spec.ts') ? [p] : [];
  });
}

/** selector → { clase, miembros } con lo heredado de la clase base (JicEditor). */
function leerJic() {
  const clases = new Map();
  for (const archivo of archivosDe(raiz, ['.ts'])) {
    const s = readFileSync(archivo, 'utf8');
    const re =
      /@(?:Component|Directive)\(\{([\s\S]*?)\}\)\s*(?:\/\/[^\n]*\n\s*)*export (?:abstract )?class (\w+)(?:<[^>]*>)?(?: extends (\w+))?/g;
    let m;
    while ((m = re.exec(s))) {
      const selector = /selector:\s*'([^']+)'/.exec(m[1])?.[1];
      const fin = s.indexOf('\nexport ', m.index + m[0].length);
      const cuerpo = s.slice(m.index, fin < 0 ? undefined : fin);
      const miembros = new Set([...cuerpo.matchAll(/readonly (\w+) = (?:input|model|output)\b/g)].map((x) => x[1]));
      for (const x of cuerpo.matchAll(/readonly (\w+) = model\b/g)) miembros.add(`${x[1]}Change`);
      clases.set(m[2], { selector, base: m[3], miembros });
    }
  }
  const porEtiqueta = new Map();
  for (const [clase, c] of clases) {
    const todos = new Set(c.miembros);
    for (let b = c.base; b && clases.get(b); b = clases.get(b).base) clases.get(b).miembros.forEach((x) => todos.add(x));
    for (const sel of (c.selector ?? '')
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean))
      porEtiqueta.set(sel, { clase, miembros: todos });
  }
  return porEtiqueta;
}
const jic = leerJic();
/** Todo lo que JIC exporta por nombre (módulos, clases, tipos), para no traducir un import a algo que no existe. */
const EXPORTADOS = new Set(
  archivosDe(raiz, ['.ts']).flatMap((a) =>
    [...readFileSync(a, 'utf8').matchAll(/^export (?:abstract )?(?:const|class|interface|type|function) (\w+)/gm)].map((x) => x[1]),
  ),
);
// Los widget="dx…" y editorType="dx…" que la barra y el formulario saben armar (las claves de WIDGETS en toolbar/widget.ts).
const WIDGETS = new Set(
  [...(/WIDGETS[^{]*\{([^}]*)\}/.exec(readFileSync(join(raiz, 'toolbar', 'widget.ts'), 'utf8'))?.[1] ?? '').matchAll(/(\w+):/g)].map(
    (x) => x[1],
  ),
);
const clasePorDx = new Map([...jic.values()].map((v) => [v.clase.replace(/^Jic/, ''), v.clase]));

// Atributos de Angular o de HTML que van en cualquier etiqueta.
const GLOBALES = new Set(['class', 'style', 'id', 'ngClass', 'ngStyle', 'attr', 'click', 'keydown', 'keyup', 'title', 'aria-label']);

// ---------- Plantillas ----------
const ETIQUETA = /<(dx[io]?-[a-z-]+)\b((?:"[^"]*"|'[^']*'|[^'">])*)>/g;

function revisarPlantilla(html) {
  const faltas = [];
  for (const m of html.matchAll(ETIQUETA)) {
    const dx = m[1];
    const nueva = dx.replace(/^dx/, 'jic');
    const control = jic.get(nueva);
    if (!control) {
      faltas.push(`<${dx}> no existe todavía en JIC`);
      continue;
    }
    for (const [, attr, valor] of m[2].matchAll(/\b(widget|editorType)="(\w+)"/g))
      if (!WIDGETS.has(valor)) faltas.push(`<${dx}> ${attr}="${valor}" no existe todavía en JIC`);
    const sinValores = m[2].replace(/"[^"]*"|'[^']*'/g, '');
    for (const a of sinValores.matchAll(/(\[\(|\[|\()([\w.\-]+)[\]\)]+/g)) {
      const nombre = a[2].split('.')[0];
      if (a[1] === '[' && a[2].includes('.')) continue; // [class.x], [style.x], [attr.x]
      if (GLOBALES.has(nombre) || control.miembros.has(nombre)) continue;
      faltas.push(`<${dx}> ${a[1]}${a[2]}${a[1] === '[(' ? ')]' : a[1] === '[' ? ']' : ')'}`);
    }
  }
  return [...new Set(faltas)];
}

function migrarPlantilla(html) {
  return html.replace(/<(\/?)dx(i|o)?-/g, (_, cierre, tipo = '') => `<${cierre}jic${tipo}-`).replace(/\*dxTemplate\b/g, '*jicTemplate');
}

// ---------- TypeScript ----------
const IMPORT = /import\s+(type\s+)?(\{[^}]*\}|[\w$]+)\s+from\s+'(devextreme(?:-angular)?(?:\/[\w/.-]+)?)';?(\r?\n)?/g;
// Imports que pasan a 'jic' con el mismo nombre; los de import por defecto llevan el nombre que exporta JIC.
const DESTINO_DIRECTO = new Set(['devextreme/ui/dialog', ...(datos ? ['devextreme/common/data'] : [])]);
const POR_DEFECTO = new Map([
  ['devextreme/ui/notify', 'notify'],
  ...(datos
    ? [
        ['devextreme/data/custom_store', 'CustomStore'],
        ['devextreme/data/data_source', 'DataSource'],
        ['devextreme/data/array_store', 'ArrayStore'],
      ]
    : []),
]);
const DE_DATOS = /^devextreme\/(data\/(custom_store|data_source|array_store)|common\/data)$/;
const NOMBRES_DATOS = new Set([
  'CustomStore',
  'DataSource',
  'ArrayStore',
  'LoadOptions',
  'CustomStoreOptions',
  'DataSourceOptions',
  'ArrayStoreOptions',
]);

function revisarTs(ts) {
  const faltas = [];
  for (const m of ts.matchAll(IMPORT)) {
    const origen = m[3];
    if (origen.startsWith('devextreme-angular')) {
      for (const n of m[2]
        .replace(/[{}]/g, '')
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean)) {
        const sin = n.replace(/^Dx[io]?(?=[A-Z])/, '').replace(/(Module|Component)$/, '');
        const existe = n.endsWith('Module')
          ? EXPORTADOS.has(`Jic${sin}Module`)
          : n.startsWith('Dx')
            ? clasePorDx.has(sin)
            : EXPORTADOS.has(n);
        if (!existe) faltas.push(`import ${n} de ${origen}`);
      }
    } else if (!datos && DE_DATOS.test(origen)) {
      continue;
    } else if (origen === 'devextreme/common/data') {
      for (const n of m[2]
        .replace(/[{}]/g, '')
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean))
        if (!NOMBRES_DATOS.has(n)) faltas.push(`import ${n} de ${origen}`);
    } else if (!DESTINO_DIRECTO.has(origen) && !POR_DEFECTO.has(origen)) {
      faltas.push(`import de ${origen}`);
    }
  }
  return faltas;
}

function migrarTs(ts) {
  const nombres = [];
  const MARCA = '\u0000JIC\u0000';
  // El import de 'jic' queda donde estaba el primero de DevExtreme; los demás se quitan con su salto de línea.
  const lugar = () => (nombres.length ? '' : MARCA);
  let salida = ts.replace(IMPORT, (todo, tipo, que, origen) => {
    if (POR_DEFECTO.has(origen)) {
      const marca = lugar();
      const nombre = POR_DEFECTO.get(origen);
      nombres.push(que.trim() === nombre ? nombre : `${nombre} as ${que.trim()}`);
      return marca;
    }
    if (DESTINO_DIRECTO.has(origen)) {
      const marca = lugar();
      nombres.push(
        ...que
          .replace(/[{}]/g, '')
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean),
      );
      return marca;
    }
    if (!origen.startsWith('devextreme-angular')) return todo;
    const marca = lugar();
    for (const n of que
      .replace(/[{}]/g, '')
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)) {
      const sin = n.replace(/^Dx[io]?(?=[A-Z])/, '').replace(/(Module|Component)$/, '');
      nombres.push(n.endsWith('Module') ? `Jic${sin}Module` : n.startsWith('Dx') ? (clasePorDx.get(sin) ?? n) : n);
    }
    return marca;
  });
  salida = salida
    .replace(/\bDx[io]?([A-Z]\w*)Module\b/g, (t, n) => (EXPORTADOS.has(`Jic${n}Module`) ? `Jic${n}Module` : t))
    .replace(/\bDx(\w+)Component\b/g, (t, n) => clasePorDx.get(n) ?? t);
  // Plantilla en línea (template: `...`).
  salida = salida.replace(/(template:\s*`)([\s\S]*?)(`)/g, (_, a, html, b) => a + migrarPlantilla(html) + b);
  if (nombres.length) salida = salida.replace(MARCA, `import { ${[...new Set(nombres)].sort().join(', ')} } from 'jic';\n`);
  return salida;
}

// ---------- Recorrido por componente ----------
function listar(ruta) {
  if (!existsSync(ruta)) return [];
  if (statSync(ruta).isDirectory()) return archivosDe(ruta, ['.ts', '.html']);
  return [ruta];
}

const archivos = [...new Set(rutas.flatMap((r) => listar(resolve(r))))];
const grupos = new Map();
for (const a of archivos) {
  const base = a.replace(/\.(component\.)?(ts|html)$/, '');
  if (!grupos.has(base)) grupos.set(base, []);
  grupos.get(base).push(a);
}

let migrados = 0;
let saltados = 0;
const usanDx = (s) => /<dx[io]?-|from\s+'devextreme/.test(s);
for (const [base, lista] of grupos) {
  const contenidos = lista.map((a) => [a, readFileSync(a, 'utf8')]).filter(([, s]) => usanDx(s));
  if (!contenidos.length) continue;
  const faltas = contenidos.flatMap(([a, s]) =>
    a.endsWith('.html') ? revisarPlantilla(s) : [...revisarTs(s), ...revisarPlantilla((/template:\s*`([\s\S]*?)`/.exec(s) ?? ['', ''])[1])],
  );
  const nombre = relative(process.cwd(), base);
  if (faltas.length && !forzar) {
    saltados++;
    console.log(`✗ ${nombre}\n    ${faltas.join('\n    ')}`);
    continue;
  }
  migrados++;
  console.log(`✓ ${nombre}${faltas.length ? ' (forzado)' : ''}`);
  // Los estilos que retocan clases internas de DevExtreme dejan de aplicar: se avisan para revisarlos a mano.
  for (const hoja of [`${base}.scss`, `${base}.component.scss`].filter(existsSync)) {
    const clases = [...new Set(readFileSync(hoja, 'utf8').match(/\.dx-[\w-]+/g) ?? [])];
    if (clases.length) console.log(`    ⚠ ${relative(process.cwd(), hoja)} retoca ${clases.join(', ')}`);
  }
  if (aplicar) for (const [a, s] of contenidos) writeFileSync(a, a.endsWith('.html') ? migrarPlantilla(s) : migrarTs(s));
}
console.log(
  `\n${migrados} componente(s) ${aplicar ? 'migrados' : 'listos para migrar'}, ${saltados} esperan controles o atributos de JIC.`,
);
