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

/** Los textos de `devextreme/localization/messages/es.json`, que HSCloud cargaba: sin nombre y con el nombre del campo. */
const MENSAJES: Record<TipoDeRegla, [string, (n: string) => string]> = {
  required: ['Obligatorio', (n) => `${n} es obligatorio`],
  email: ['Email inválido', (n) => `${n} inválido`],
  pattern: ['Valor no coincide con el patrón', (n) => `${n} no coincide con el patrón`],
  stringLength: ['El tamaño del valor es incorrecto', (n) => `El tamaño de ${n} es incorrecto`],
  range: ['Valor fuera de rango', (n) => `${n} fuera de rango`],
  numeric: ['El valor debe ser un número', (n) => `${n} debe ser un número`],
  compare: ['Valores no coinciden', (n) => `${n} no coinciden`],
  custom: ['Valor inválido', (n) => `${n} inválido`],
  async: ['Valor inválido', (n) => `${n} inválido`],
};

const CORREO = /^[\d\w.+_-]+@[\d\w._-]+\.[\w]+$/i;

export function mensajeDe(regla: ValidationRule, nombre?: string): string {
  if (regla.message) return regla.message;
  const [simple, conNombre] = MENSAJES[regla.type];
  return nombre ? conNombre(nombre) : simple;
}

/** La regla `required` de DevExtreme: null, `false` y el texto en blanco no cuentan; un arreglo, cada elemento. */
function lleno(valor: unknown, recortar = true): boolean {
  return cadaUno(valor, (v) => v != null && v !== false && (recortar ? String(v).trim() : String(v)) !== '');
}

/** DevExtreme valida un arreglo elemento por elemento, y uno vacío como null. */
function cadaUno(valor: unknown, cumple: (v: unknown) => boolean): boolean {
  return Array.isArray(valor) ? (valor.length ? valor.every(cumple) : cumple(null)) : cumple(valor);
}

export function vacio(valor: unknown): boolean {
  return !lleno(valor);
}

/** true si la regla se cumple; una promesa cuando es `async` o el `validationCallback` devuelve una. */
export function cumpleRegla(regla: ValidationRule, valor: unknown, ctx: ContextoDeRegla = {}): boolean | Promise<boolean> {
  // Como en DevExtreme: email, pattern, numeric y range dejan pasar el vacío salvo `ignoreEmptyValue: false`; las demás, sólo con `true`.
  const ignorar = ['email', 'pattern', 'numeric', 'range'].includes(regla.type)
    ? regla.ignoreEmptyValue !== false
    : !!regla.ignoreEmptyValue;
  const porElemento = (cumple: (v: unknown) => boolean) => cadaUno(valor, (v) => (ignorar && vacio(v)) || cumple(v));
  switch (regla.type) {
    case 'required':
      return lleno(valor, regla.trim !== false);
    case 'email':
      return porElemento((v) => CORREO.test(String(v)));
    case 'pattern': {
      const re = typeof regla.pattern === 'string' ? new RegExp(regla.pattern) : regla.pattern;
      return porElemento((v) => !re || re.test(String(v)));
    }
    case 'numeric':
      return porElemento((v) => v !== '' && v != null && Number.isFinite(Number(v)));
    case 'range':
      return porElemento((v) => {
        const n = comoNumero(v);
        return (
          v != null && v !== '' && (regla.min == null || n >= comoNumero(regla.min)) && (regla.max == null || n <= comoNumero(regla.max))
        );
      });
    case 'stringLength': {
      const texto = regla.trim === false ? String(valor ?? '') : String(valor ?? '').trim();
      if (ignorar && !texto) return true;
      return (regla.min == null || texto.length >= Number(regla.min)) && (regla.max == null || texto.length <= Number(regla.max));
    }
    case 'compare':
      return porElemento((v) => comparar(v, regla.comparisonTarget?.(), regla.comparisonType ?? '=='));
    case 'custom':
    case 'async': {
      if (!regla.validationCallback || (ignorar && vacio(valor))) return true;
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
