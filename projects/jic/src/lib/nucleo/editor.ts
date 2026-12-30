import {
  Directive,
  ElementRef,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
} from '@angular/core';
import { Medida, aCss, aplicarAtributos, idUnico } from './medida';

export type LabelMode = 'static' | 'floating' | 'hidden' | 'outside';
export type EditorStylingMode = 'outlined' | 'filled' | 'underlined';
/** El nombre que le da devextreme-angular/common. */
export type EditorStyle = EditorStylingMode;

/**
 * La forma de los eventos de DevExtreme que HSCloud lee: `e.value`, `e.previousValue`, `e.component`, `e.event`.
 * `value` va tipado sin null, como en DevExtreme: así `(onValueChanged)="f($event.value)"` compila igual que hoy.
 */
export interface ValueChangedEvent<T> {
  value: T;
  previousValue: T;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- DevExtreme lo tipa así y HSCloud llama métodos sobre él.
  component: any;
  element: HTMLElement;
  event?: Event;
}

export interface EditorEvent {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- igual que DevExtreme.
  component: any;
  element: HTMLElement;
  event?: Event;
}

/**
 * Lo común de los editores (texto, número, fecha, combo, área): etiqueta en sus cuatro modos, los tres estilos, sólo
 * lectura, deshabilitado, botón de borrar, ancho y el par `value`/`onValueChanged`, que se dispara también cuando el
 * valor cambia desde el código, como en DevExtreme.
 */
@Directive({
  host: {
    '[style.inline-size]': 'anchoCss()',
    '[class.jic-deshabilitado]': 'disabled()',
    '[class.jic-solo-lectura]': 'readOnly()',
    '[attr.title]': 'hint() || null',
    '[style.display]': 'visible() ? null : "none"',
  },
})
export abstract class JicEditor<T> {
  /** Entra con null o undefined; `valueChange` sale con el tipo del control, como en DevExtreme (`[(value)]` sigue igual). */
  readonly value = input<T | null | undefined>(null);
  readonly valueChange = output<T>();
  /** El valor vigente: el de la entrada, o el último que eligió el usuario hasta que la entrada cambie. */
  protected readonly valor = linkedSignal(() => this.value());
  readonly label = input<string>('');
  // Como DevExtreme en el tema Fluent (el de HSCloud): con `label` y sin `labelMode`, la etiqueta va arriba, fuera del campo.
  readonly labelMode = input<LabelMode>('outside');
  readonly placeholder = input<string>('');
  readonly stylingMode = input<EditorStylingMode>('outlined');
  readonly readOnly = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly showClearButton = input(false, { transform: booleanAttribute });
  readonly width = input<Medida>();
  readonly hint = input<string | undefined>();
  readonly visible = input(true);
  readonly inputId = input<string | undefined>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- DevExtreme los acepta sueltos (HSCloud pasa hasta un texto).
  readonly inputAttr = input<any>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly elementAttr = input<any>();
  readonly isValid = input(true);
  readonly validationError = input<{ message?: string } | null | undefined>();
  /** Aceptados por compatibilidad; el aspecto de foco/hover lo da el tema. */
  readonly focusStateEnabled = input(true);
  readonly hoverStateEnabled = input(true);

  readonly onValueChanged = output<ValueChangedEvent<T>>();
  readonly onFocusIn = output<EditorEvent>();
  readonly onFocusOut = output<EditorEvent>();
  readonly onEnterKey = output<EditorEvent>();
  readonly onInitialized = output<EditorEvent>();

  protected readonly elemento: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly enfocado = signal(false);
  protected readonly idCampo = computed(() => this.inputId() ?? this.inputAttr()?.['id'] ?? this.idAuto);
  protected readonly anchoCss = computed(() => aCss(this.width()));
  protected readonly vacio = computed(() => this.estaVacio(this.valor()));
  protected readonly etiquetaArriba = computed(
    () => this.labelMode() !== 'floating' || this.enfocado() || !this.vacio() || !!this.placeholder(),
  );
  protected readonly etiquetaDentro = computed(() => !!this.label() && (this.labelMode() === 'static' || this.labelMode() === 'floating'));
  protected readonly placeholderVisible = computed(() =>
    this.labelMode() === 'floating' && this.label() && !this.enfocado() ? '' : this.placeholder() || this.placeholderPorDefecto(),
  );
  protected readonly borrable = computed(() => this.showClearButton() && !this.readOnly() && !this.disabled() && !this.vacio());
  protected readonly invalido = computed(() => this.isValid() === false || this.mensajeError() !== null);
  /** El error que puso un validador (jic-validator); null si está bien. */
  readonly errorPropio = signal<string | null>(null);
  /** El error del propio editor, como una fecha mal escrita: gana a las reglas, como el `editorSpecific` de DevExtreme. */
  readonly errorDelEditor = signal<string | null>(null);
  /** El texto bajo el campo: el del editor, el del validador o, con `[isValid]="false"`, el de `validationError`. */
  protected readonly mensajeError = computed(
    () => this.errorDelEditor() ?? this.errorPropio() ?? (this.isValid() === false ? (this.validationError()?.message ?? null) : null),
  );

  private readonly idAuto = idUnico('jic-campo');
  private ultimoEmitido: T | null | undefined = null;
  private eventoPendiente: Event | undefined;
  private iniciado = false;

  get instance(): this {
    return this;
  }

  constructor() {
    effect(() => {
      const actual = this.valor();
      untracked(() => {
        if (!this.iniciado) {
          this.iniciado = true;
          this.ultimoEmitido = actual;
          return;
        }
        if (this.iguales(actual, this.ultimoEmitido)) return;
        const anterior = this.ultimoEmitido;
        this.ultimoEmitido = actual;
        const event = this.eventoPendiente;
        this.eventoPendiente = undefined;
        this.onValueChanged.emit({ value: actual as T, previousValue: anterior as T, component: this, element: this.elemento, event });
      });
    });
    queueMicrotask(() => this.onInitialized.emit({ component: this, element: this.elemento }));
    effect((limpiar) => limpiar(aplicarAtributos(this.elemento, this.elementAttr())));
  }

  /** Cambio que hizo el usuario: guarda el evento para que `onValueChanged` lo lleve en `e.event`. */
  protected fijarValor(nuevo: T | null | undefined, event?: Event): void {
    if (this.iguales(nuevo, this.valor())) return;
    this.eventoPendiente = event;
    this.valor.set(nuevo);
    this.valueChange.emit(nuevo as T);
  }

  /** El texto de ayuda cuando no se pasa `placeholder` (el combo dice «Seleccionar...», como DevExtreme en español). */
  protected placeholderPorDefecto(): string {
    return '';
  }

  protected estaVacio(v: T | null | undefined): boolean {
    return v == null || (v as unknown) === '';
  }

  protected iguales(a: T | null | undefined, b: T | null | undefined): boolean {
    return a === b;
  }

  protected entrar(event: FocusEvent): void {
    this.enfocado.set(true);
    this.onFocusIn.emit({ component: this, element: this.elemento, event });
  }

  protected salir(event: FocusEvent): void {
    this.enfocado.set(false);
    this.onFocusOut.emit({ component: this, element: this.elemento, event });
  }

  /** El campo nativo, para `focus()`. Cada editor dice cuál es. */
  protected abstract campo(): HTMLElement | undefined;

  focus(): void {
    this.campo()?.focus();
  }

  blur(): void {
    this.campo()?.blur();
  }

  reset(): void {
    this.fijarValor(null);
  }

  /**
   * `instance.option('value', x)` de DevExtreme: lee cualquier opción y escribe las que son modelo (value, opened…).
   * Las demás son entradas de Angular y se cambian desde la plantilla.
   */
  /** Lo pone `jicWidget` al crear el control: así `option()` también cambia una entrada, como en DevExtreme. */
  ajustarEntrada?: (nombre: string, valor: unknown) => boolean;

  option(nombre: string | Record<string, unknown>, valor?: unknown): unknown {
    if (typeof nombre === 'object') {
      for (const [n, v] of Object.entries(nombre)) this.option(n, v);
      return undefined;
    }
    if (nombre === 'value') {
      if (arguments.length < 2) return this.valor();
      this.fijarValor(valor as T);
      return undefined;
    }
    const s = (this as unknown as Record<string, unknown>)[nombre] as { (): unknown; set?: (v: unknown) => void } | undefined;
    if (typeof s !== 'function') return undefined;
    if (arguments.length < 2) return s();
    if (!s.set) {
      if (this.ajustarEntrada?.(nombre, valor)) return undefined;
      throw new Error(`jic: la opción «${nombre}» se cambia desde la plantilla, no con option()`);
    }
    s.set(valor);
    return undefined;
  }

  /** Lo que DevExtreme llama `element()`. */
  element(): HTMLElement {
    return this.elemento;
  }
}
