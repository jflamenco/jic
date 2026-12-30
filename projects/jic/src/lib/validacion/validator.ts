import { Component, DestroyRef, Directive, contentChildren, effect, inject, input, output, untracked } from '@angular/core';
import { JicEditor } from '../nucleo/editor';
import { ContextoDeRegla, ResultadoDeValidacion, ValidationRule, validarValor } from './reglas';

/** `<dxi-validation-rule>` dentro de un validador, un ítem de formulario o una columna. */
@Directive({ selector: 'jici-validation-rule, jici-validator-validation-rule, jici-form-validation-rule, jici-data-grid-validation-rule' })
export class JicValidationRule {
  readonly type = input.required<ValidationRule['type']>();
  readonly message = input<string>();
  readonly pattern = input<RegExp | string>();
  readonly min = input<number | Date | string>();
  readonly max = input<number | Date | string>();
  readonly trim = input<boolean>();
  readonly ignoreEmptyValue = input<boolean>();
  readonly reevaluate = input<boolean>();
  readonly comparisonTarget = input<() => unknown>();
  readonly comparisonType = input<ValidationRule['comparisonType']>();
  readonly validationCallback = input<ValidationRule['validationCallback']>();

  regla(): ValidationRule {
    const r: ValidationRule = { type: this.type() };
    for (const k of [
      'message',
      'pattern',
      'min',
      'max',
      'trim',
      'ignoreEmptyValue',
      'reevaluate',
      'comparisonTarget',
      'comparisonType',
      'validationCallback',
    ] as const) {
      const v = this[k]();
      if (v !== undefined) (r as unknown as Record<string, unknown>)[k] = v;
    }
    return r;
  }
}

/** Lo que valida un grupo: el validador de un campo o, en un formulario, cada ítem con reglas. */
export interface Validable {
  validate(): ResultadoDeValidacion;
  reset(): void;
  /** Enfoca el campo, para llevar al usuario al primer error. */
  focus(): void;
}

export interface ResultadoDeGrupo {
  isValid: boolean;
  status: 'valid' | 'invalid' | 'pending';
  brokenRules: ValidationRule[];
  validators: Validable[];
  complete?: Promise<ResultadoDeGrupo>;
}

/**
 * `<dx-validation-group>`: valida a la vez todos los validadores y formularios que tiene dentro. `instance.validate()`
 * enfoca el primer campo con error, como DevExtreme.
 */
@Component({
  selector: 'jic-validation-group',
  template: '<ng-content />',
  styles: ':host { display: block; }',
})
export class JicValidationGroup {
  private readonly miembros = new Set<Validable>();

  get instance(): this {
    return this;
  }

  registrar(v: Validable): () => void {
    this.miembros.add(v);
    return () => this.miembros.delete(v);
  }

  validate(): ResultadoDeGrupo {
    return validarTodos([...this.miembros]);
  }

  reset(): void {
    for (const v of this.miembros) v.reset();
  }
}

/** Valida una lista y junta el resultado con la forma del `validationGroup.validate()` de DevExtreme. */
export function validarTodos(validables: Validable[]): ResultadoDeGrupo {
  const resultados = validables.map((v) => ({ v, r: v.validate() }));
  const juntar = (lista: { v: Validable; r: ResultadoDeValidacion }[]): ResultadoDeGrupo => {
    const rotos = lista.filter((x) => !x.r.isValid);
    rotos[0]?.v.focus();
    return {
      isValid: !rotos.length,
      status: rotos.length ? 'invalid' : 'valid',
      brokenRules: rotos.flatMap((x) => x.r.brokenRules),
      validators: validables,
    };
  };
  const pendientes = resultados.filter((x) => x.r.complete);
  if (!pendientes.length) return juntar(resultados);
  const complete = Promise.all(resultados.map(async ({ v, r }) => ({ v, r: r.complete ? await r.complete : r }))).then(juntar);
  const sincronos = resultados.filter((x) => !x.r.complete && !x.r.isValid);
  return {
    isValid: !sincronos.length,
    status: sincronos.length ? 'invalid' : 'pending',
    brokenRules: sincronos.flatMap((x) => x.r.brokenRules),
    validators: validables,
    complete,
  };
}

export interface ValidatedEvent extends ResultadoDeValidacion {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  component: any;
}

/**
 * `<dx-validator>` dentro de un editor, como DevExtreme: valida cada vez que el valor cambia (lo cambie el usuario o el
 * código), cuando cambian las reglas de un campo ya validado y cuando el grupo llama `validate()`. Al inicio no marca
 * nada, aunque el campo empiece vacío; `reset()` vacía el campo sin marcarlo y un editor deshabilitado no se valida.
 */
@Directive({ selector: 'jic-validator' })
export class JicValidator implements Validable {
  readonly validationRules = input<ValidationRule[]>([]);
  readonly name = input<string>();
  readonly onValidated = output<ValidatedEvent>();
  private readonly hijas = contentChildren(JicValidationRule);
  private readonly editor = inject(JicEditor, { optional: true });
  private vuelta = 0;
  private validado = false;
  /** El vaciado que hace `reset()` llega después como un cambio de valor: ese no se valida. */
  private reiniciando = false;

  constructor() {
    const quitar = inject(JicValidationGroup, { optional: true })?.registrar(this);
    const sub = this.editor?.onValueChanged.subscribe((e) => {
      const delReinicio = this.reiniciando && e.value == null;
      this.reiniciando = false;
      if (!delReinicio) this.validate();
    });
    effect(() => {
      this.reglas();
      untracked(() => this.validado && this.validate());
    });
    inject(DestroyRef).onDestroy(() => {
      quitar?.();
      sub?.unsubscribe();
    });
  }

  get instance(): this {
    return this;
  }

  reglas(): ValidationRule[] {
    return [...this.validationRules(), ...this.hijas().map((h) => h.regla())];
  }

  validate(): ResultadoDeValidacion {
    this.validado = true;
    const r = validarEditor(this.editor, this.reglas(), this.editor?.option('value'), { validator: this }, this.name());
    const vuelta = ++this.vuelta;
    this.mostrar(r);
    r.complete?.then((final) => vuelta === this.vuelta && this.mostrar(final));
    return r;
  }

  reset(): void {
    this.vuelta++;
    this.validado = false;
    this.reiniciando = true;
    this.editor?.reset();
    this.editor?.errorPropio.set(null);
  }

  focus(): void {
    this.editor?.focus();
  }

  private mostrar(r: ResultadoDeValidacion): void {
    if (r.status === 'pending') return;
    this.editor?.errorPropio.set(r.brokenRule?.message ?? null);
    this.onValidated.emit({ ...r, component: this });
  }
}

/**
 * Lo que DevExtreme hace antes de las reglas: un editor deshabilitado pasa sin validar, y el error propio del editor
 * (una fecha mal escrita) gana a las reglas.
 */
export function validarEditor(
  editor: JicEditor<unknown> | null | undefined,
  reglas: ValidationRule[],
  valor: unknown,
  ctx: ContextoDeRegla,
  nombre?: string,
): ResultadoDeValidacion {
  // El editor de un ítem puede no ser un JicEditor (contenido propio): de ahí el `?.()`.
  if (editor?.disabled?.()) return validarValor([], valor);
  const propio = editor?.errorDelEditor?.();
  if (!propio) return validarValor(reglas, valor, ctx, nombre);
  const rota: ValidationRule = { type: 'custom', message: propio, isValid: false };
  return { isValid: false, status: 'invalid', brokenRule: rota, brokenRules: [rota], validationRules: reglas, value: valor };
}

export const JicValidatorModule = [JicValidator, JicValidationRule] as const;
export const JicValidationRuleModule = [JicValidationRule] as const;
export const JicValidationGroupModule = [JicValidationGroup] as const;
