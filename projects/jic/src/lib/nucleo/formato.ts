/**
 * Formatos de número y fecha con la sintaxis que usa HSCloud con DevExtreme (patrones LDML como «#,##0.00», «#0.##%»,
 * «dd/MM/yyyy», y los objetos `{ type: 'fixedPoint', precision: 2 }`), para que un `format` se copie sin cambios.
 * Separadores fijos «,» y «.» porque así se muestran hoy las cifras en HSCloud.
 */
export type FormatoNumero =
  | string
  | ((valor: number) => string)
  | { type?: string; precision?: number; currency?: string; formatter?: (valor: number) => string }
  | null
  | undefined;

interface Patron {
  prefijo: string;
  sufijo: string;
  agrupar: boolean;
  minEnteros: number;
  minDecimales: number;
  maxDecimales: number;
  porcentaje: boolean;
  /** La sección tras «;» («#,##0.00;(#,##0.00)»): cómo se ven los negativos, sin signo. */
  negativo?: Patron;
}

const cachePatrones = new Map<string, Patron>();

/**
 * Separa el patrón en literales y la parte numérica; un '%' sin comillas multiplica por 100, entre comillas no. Un «;» sin
 * comillas abre la sección de los negativos.
 */
function leerPatron(patron: string): Patron {
  const guardado = cachePatrones.get(patron);
  if (guardado) return guardado;
  let prefijo = '';
  let sufijo = '';
  let numero = '';
  let porcentaje = false;
  let negativo: Patron | undefined;
  for (let i = 0; i < patron.length; i++) {
    const c = patron[i];
    if (c === "'") {
      const fin = patron.indexOf("'", i + 1);
      const literal = fin < 0 ? patron.slice(i + 1) : patron.slice(i + 1, fin);
      if (numero) sufijo += literal;
      else prefijo += literal;
      i = fin < 0 ? patron.length : fin;
    } else if (c === ';') {
      negativo = leerPatron(patron.slice(i + 1));
      break;
    } else if ('#0,.'.includes(c) && !sufijo) {
      numero += c;
    } else {
      if (c === '%') porcentaje = true;
      if (numero) sufijo += c;
      else prefijo += c;
    }
  }
  const [entera, decimal = ''] = numero.split('.');
  const p: Patron = {
    prefijo,
    sufijo,
    agrupar: entera.includes(','),
    minEnteros: Math.max((entera.match(/0/g) ?? []).length, 1),
    minDecimales: (decimal.match(/0/g) ?? []).length,
    maxDecimales: decimal.replace(/[^0#]/g, '').length,
    porcentaje,
    negativo,
  };
  cachePatrones.set(patron, p);
  return p;
}

const cacheIntl = new Map<string, Intl.NumberFormat>();
function intl(min: number, max: number, agrupar: boolean, enteros = 1): Intl.NumberFormat {
  const clave = `${min}|${max}|${agrupar}|${enteros}`;
  let f = cacheIntl.get(clave);
  if (!f) {
    f = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: min,
      maximumFractionDigits: max,
      useGrouping: agrupar,
      minimumIntegerDigits: enteros,
    });
    cacheIntl.set(clave, f);
  }
  return f;
}

function cifra(p: Patron, v: number): string {
  return intl(p.minDecimales, p.maxDecimales, p.agrupar, p.minEnteros).format(v);
}

export function formatearNumero(valor: number | null | undefined, formato?: FormatoNumero): string {
  if (valor == null || Number.isNaN(valor)) return '';
  if (!formato) return String(valor);
  if (typeof formato === 'function') return formato(valor);
  if (typeof formato === 'object') {
    if (formato.formatter) return formato.formatter(valor);
    const precision = formato.precision;
    switch (formato.type) {
      case 'fixedPoint':
        return intl(precision ?? 0, precision ?? 0, true).format(valor);
      case 'percent':
        return intl(precision ?? 0, precision ?? 0, true).format(valor * 100) + '%';
      case 'currency':
        return new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: formato.currency ?? 'USD',
          minimumFractionDigits: precision ?? 2,
          maximumFractionDigits: precision ?? 2,
        }).format(valor);
      default:
        return precision == null ? String(valor) : intl(precision, precision, false).format(valor);
    }
  }
  if (formato === 'fixedPoint') return intl(0, 0, true).format(valor);
  if (formato === 'percent') return intl(0, 0, true).format(valor * 100) + '%';
  if (formato === 'decimal') return String(valor);
  const p = leerPatron(formato);
  const v = p.porcentaje ? valor * 100 : valor;
  if (p.negativo && v < 0) {
    const texto = cifra(p.negativo, -v);
    // Un -0.001 que redondea a cero se muestra «0.00», no «(0.00)».
    return /[1-9]/.test(texto) ? p.negativo.prefijo + texto + p.negativo.sufijo : p.prefijo + cifra(p, -v) + p.sufijo;
  }
  return p.prefijo + cifra(p, v) + p.sufijo;
}

/** El número que escribió el usuario según el formato: quita miles y literales y deshace el %. null si no es número. */
export function interpretarNumero(texto: string, formato?: FormatoNumero): number | null {
  const limpio = texto.replace(/[^\d.\-]/g, '');
  if (!limpio || limpio === '-' || limpio === '.') return null;
  const n = Number(limpio);
  if (Number.isNaN(n)) return null;
  const porcentaje =
    (typeof formato === 'string' && (formato === 'percent' || leerPatron(formato).porcentaje)) ||
    (typeof formato === 'object' && formato?.type === 'percent');
  return porcentaje ? n / 100 : n;
}

/** Los decimales máximos que admite el formato, para no dejar teclear de más. null = sin límite. */
export function decimalesDelFormato(formato?: FormatoNumero): number | null {
  if (!formato || typeof formato === 'function') return null;
  if (typeof formato === 'object') return formato.precision ?? null;
  if (formato === 'fixedPoint' || formato === 'percent') return 0;
  if (formato === 'decimal') return null;
  return leerPatron(formato).maxDecimales;
}

// ---------- Fechas ----------

const ALIAS_FECHA: Record<string, string> = {
  shortDate: 'dd/MM/yyyy',
  shortTime: 'HH:mm',
  shortDateShortTime: 'dd/MM/yyyy HH:mm',
  longDate: "EEEE d 'de' MMMM yyyy",
  monthAndYear: 'MMMM yyyy',
  year: 'yyyy',
};

const MESES = Array.from({ length: 12 }, (_, m) => new Intl.DateTimeFormat('es', { month: 'long' }).format(new Date(2026, m, 1)));
const DIAS = Array.from({ length: 7 }, (_, d) => new Intl.DateTimeFormat('es', { weekday: 'long' }).format(new Date(2026, 0, 4 + d)));
export const NOMBRES_MES = MESES;
export const NOMBRES_DIA = DIAS;

const TOKEN_FECHA = /'[^']*'|yyyy|yy|MMMM|MMM|MM|M|EEEE|EEE|dd|d|HH|H|hh|h|mm|m|ss|s|a/g;
const dos = (n: number) => String(n).padStart(2, '0');

export function formatearFecha(fecha: Date | string | number | null | undefined, formato = 'dd/MM/yyyy'): string {
  const f = aFecha(fecha);
  if (!f) return '';
  const patron = ALIAS_FECHA[formato] ?? formato;
  return patron.replace(TOKEN_FECHA, (t) => {
    switch (t) {
      case 'yyyy':
        return String(f.getFullYear());
      case 'yy':
        return dos(f.getFullYear() % 100);
      case 'MMMM':
        return MESES[f.getMonth()];
      case 'MMM':
        return MESES[f.getMonth()].slice(0, 3);
      case 'MM':
        return dos(f.getMonth() + 1);
      case 'M':
        return String(f.getMonth() + 1);
      case 'EEEE':
        return DIAS[f.getDay()];
      case 'EEE':
        return DIAS[f.getDay()].slice(0, 3);
      case 'dd':
        return dos(f.getDate());
      case 'd':
        return String(f.getDate());
      case 'HH':
        return dos(f.getHours());
      case 'H':
        return String(f.getHours());
      case 'hh':
        return dos(f.getHours() % 12 || 12);
      case 'h':
        return String(f.getHours() % 12 || 12);
      case 'mm':
        return dos(f.getMinutes());
      case 'm':
        return String(f.getMinutes());
      case 'ss':
        return dos(f.getSeconds());
      case 's':
        return String(f.getSeconds());
      case 'a':
        return f.getHours() < 12 ? 'a. m.' : 'p. m.';
      default:
        return t.slice(1, -1);
    }
  });
}

/**
 * Convierte lo que entrega el servidor a fecha. «2026-12-26» se toma como día local (no UTC): es justo el error que
 * corre un día atrás las fechas del PACS.
 */
export function aFecha(valor: Date | string | number | null | undefined): Date | null {
  if (valor == null || valor === '') return null;
  if (valor instanceof Date) return Number.isNaN(valor.getTime()) ? null : valor;
  if (typeof valor === 'number') return new Date(valor);
  const soloDia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (soloDia) return new Date(+soloDia[1], +soloDia[2] - 1, +soloDia[3]);
  const soloHora = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(valor);
  if (soloHora) {
    const h = new Date();
    h.setHours(+soloHora[1], +soloHora[2], +(soloHora[3] ?? 0), 0);
    return h;
  }
  const f = new Date(valor);
  return Number.isNaN(f.getTime()) ? null : f;
}

/** Lee lo tecleado según el formato de pantalla (sólo las partes numéricas: d, M, y, H, m, s). null si no cuadra. */
export function interpretarFecha(texto: string, formato = 'dd/MM/yyyy'): Date | null {
  const patron = ALIAS_FECHA[formato] ?? formato;
  const partes = patron.match(TOKEN_FECHA)?.filter((t) => /^(yyyy|yy|MM|M|dd|d|HH|H|mm|m|ss|s)$/.test(t)) ?? [];
  const numeros = texto.match(/\d+/g) ?? [];
  if (!partes.length || numeros.length < partes.length) return null;
  const hoy = new Date();
  let [anio, mes, dia, hora, minuto, segundo] = [hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 0, 0, 0];
  partes.forEach((p, i) => {
    const n = +numeros[i];
    if (p.startsWith('y')) anio = p === 'yy' || n < 100 ? 2000 + n : n;
    else if (p.startsWith('M')) mes = n - 1;
    else if (p.startsWith('d')) dia = n;
    else if (p.startsWith('H')) hora = n;
    else if (p.startsWith('m')) minuto = n;
    else if (p.startsWith('s')) segundo = n;
  });
  const f = new Date(anio, mes, dia, hora, minuto, segundo);
  return f.getMonth() === mes && f.getDate() === dia ? f : null;
}

/** El valor que entrega el control según `dateSerializationFormat` (p. ej. «yyyy-MM-dd», «HH:mm:ss»); sin él, Date. */
export function serializarFecha(fecha: Date | null, formato?: string | null): Date | string | null {
  if (!fecha) return null;
  return formato ? formatearFecha(fecha, formato) : fecha;
}
