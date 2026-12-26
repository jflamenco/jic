/** Las reglas de `dxi-validation-rule`, con la misma forma que DevExtreme para que `[validationRules]` pase igual. */
export type TipoDeRegla = 'required' | 'email' | 'pattern' | 'stringLength' | 'range' | 'numeric' | 'compare' | 'custom' | 'async';

export interface ValidationRule {
  type: TipoDeRegla;
  message?: string;
  pattern?: RegExp | string;
  min?: number | Date | string;
  max?: number | Date | string;
  trim?: boolean;
  ignoreEmptyValue?: boolean;
  reevaluate?: boolean;
  comparisonTarget?: () => unknown;
  comparisonType?: '==' | '!=' | '===' | '!==' | '<' | '<=' | '>' | '>=';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- DevExtreme pasa un objeto con value, rule, data, column…
  validationCallback?: (opciones: any) => boolean | Promise<unknown>;
  isValid?: boolean;
}

/** Lo que la regla recibe además del valor: la fila o el formData, para `validationCallback`. */
export interface ContextoDeRegla {
  data?: unknown;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  column?: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  validator?: any;
  formItem?: unknown;
}

/** Los textos de DevExtreme en español, para que los mensajes por defecto no cambien al migrar. */
const MENSAJES: Record<TipoDeRegla, string> = {
  required: 'Obligatorio',
  email: 'El correo electrónico no es válido',
  pattern: 'El valor no coincide con el patrón',
  stringLength: 'La longitud del valor no es correcta',
  range: 'El valor está fuera del rango',
  numeric: 'El valor debe ser un número',
  compare: 'Los valores no coinciden',
  custom: 'El valor no es válido',
  async: 'El valor no es válido',
};

const CORREO = /^[\d\w.+_-]+@[\d\w._-]+\.[\w]+$/i;

export function mensajeDe(regla: ValidationRule, nombre?: string): string {
  if (regla.message) return regla.message;
  return regla.type === 'required' && nombre ? `${nombre} es obligatorio` : MENSAJES[regla.type];
}

export function vacio(valor: unknown): boolean {
  return valor == null || valor === '' || (Array.isArray(valor) && valor.length === 0) || (typeof valor === 'string' && !valor.trim());
}

/** true si la regla se cumple; una promesa cuando es `async` o el `validationCallback` devuelve una. */
export function cumpleRegla(regla: ValidationRule, valor: unknown, ctx: ContextoDeRegla = {}): boolean | Promise<boolean> {
  if (regla.type === 'required')
    return regla.trim === false ? valor != null && valor !== '' && !(Array.isArray(valor) && !valor.length) : !vacio(valor);
  if (regla.ignoreEmptyValue !== false && vacio(valor) && regla.type !== 'custom' && regla.type !== 'async' && regla.type !== 'compare')
    return true;
  switch (regla.type) {
    case 'email':
      return CORREO.test(String(valor));
    case 'pattern': {
      const re = typeof regla.pattern === 'string' ? new RegExp(regla.pattern) : regla.pattern;
      return !re || re.test(String(valor));
    }
    case 'numeric':
      return valor !== '' && Number.isFinite(Number(valor));
    case 'stringLength': {
      const largo = String(regla.trim === false ? valor : String(valor).trim()).length;
      return (regla.min == null || largo >= Number(regla.min)) && (regla.max == null || largo <= Number(regla.max));
    }
    case 'range': {
      const n = comoNumero(valor);
      return (regla.min == null || n >= comoNumero(regla.min)) && (regla.max == null || n <= comoNumero(regla.max));
    }
    case 'compare':
      return comparar(valor, regla.comparisonTarget?.(), regla.comparisonType ?? '==');
    case 'custom':
    case 'async': {
      if (!regla.validationCallback) return true;
      if (regla.type === 'custom' && regla.ignoreEmptyValue && vacio(valor)) return true;
      const r = regla.validationCallback({ value: valor, rule: regla, ...ctx });
      return r instanceof Promise ? r.then(resultadoAsincrono, () => false) : !!r;
    }
  }
}

/** DevExtreme acepta que la promesa resuelva en booleano o en `{ isValid, message }`. */
function resultadoAsincrono(r: unknown): boolean {
  return typeof r === 'object' && r !== null && 'isValid' in r ? (r as { isValid: boolean }).isValid !== false : !!r;
}

function comoNumero(v: unknown): number {
  return v instanceof Date ? v.getTime() : typeof v === 'string' && isNaN(Number(v)) ? new Date(v).getTime() : Number(v);
}

function comparar(a: unknown, b: unknown, tipo: NonNullable<ValidationRule['comparisonType']>): boolean {
  const x = a instanceof Date ? a.getTime() : a;
  const y = b instanceof Date ? b.getTime() : b;
  switch (tipo) {
    case '==':
      return x == y;
    case '!=':
      return x != y;
    case '===':
      return x === y;
    case '!==':
      return x !== y;
    case '<':
      return (x as number) < (y as number);
    case '<=':
      return (x as number) <= (y as number);
    case '>':
      return (x as number) > (y as number);
    case '>=':
      return (x as number) >= (y as number);
  }
}

export interface ResultadoDeValidacion {
  isValid: boolean;
  status: 'valid' | 'invalid' | 'pending';
  brokenRule?: ValidationRule;
  brokenRules: ValidationRule[];
  validationRules: ValidationRule[];
  value: unknown;
  /** Para reglas asíncronas: se resuelve con el resultado final. */
  complete?: Promise<ResultadoDeValidacion>;
}

/**
 * Evalúa las reglas en orden y se queda con la primera que falla (DevExtreme muestra una sola). Si alguna es
 * asíncrona, el resultado queda `pending` y `complete` trae el definitivo.
 */
export function validarValor(reglas: ValidationRule[], valor: unknown, ctx: ContextoDeRegla = {}, nombre?: string): ResultadoDeValidacion {
  const base = { validationRules: reglas, value: valor };
  const pendientes: Promise<ValidationRule | null>[] = [];
  for (const regla of reglas) {
    const r = cumpleRegla(regla, valor, ctx);
    if (r instanceof Promise) {
      pendientes.push(r.then((ok) => (ok ? null : regla)));
      continue;
    }
    if (!r) {
      const rota = { ...regla, message: mensajeDe(regla, nombre), isValid: false };
      return { ...base, isValid: false, status: 'invalid', brokenRule: rota, brokenRules: [rota] };
    }
  }
  if (!pendientes.length) return { ...base, isValid: true, status: 'valid', brokenRules: [] };
  const complete = Promise.all(pendientes).then((rotas): ResultadoDeValidacion => {
    const rota = rotas.find((x) => x);
    if (!rota) return { ...base, isValid: true, status: 'valid', brokenRules: [] };
    const conMensaje = { ...rota, message: mensajeDe(rota, nombre), isValid: false };
    return { ...base, isValid: false, status: 'invalid', brokenRule: conMensaje, brokenRules: [conMensaje] };
  });
  return { ...base, isValid: true, status: 'pending', brokenRules: [], complete };
}
