import { Directive, ElementRef, booleanAttribute, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { Medida, aCss, idUnico } from './medida';

export type LabelMode = 'static' | 'floating' | 'hidden' | 'outside';
export type EditorStylingMode = 'outlined' | 'filled' | 'underlined';

/** La forma de los eventos de DevExtreme que HSCloud lee: `e.value`, `e.previousValue`, `e.component`, `e.event`. */
export interface ValueChangedEvent<T> {
  value: T | null | undefined;
  previousValue: T | null | undefined;
  component: unknown;
  element: HTMLElement;
  event?: Event;
}

export interface EditorEvent {
  component: unknown;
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
  readonly value = model<T | null | undefined>(null);
  readonly label = input<string>('');
  readonly labelMode = input<LabelMode>('static');
  readonly placeholder = input<string>('');
  readonly stylingMode = input<EditorStylingMode>('outlined');
  readonly readOnly = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly showClearButton = input(false, { transform: booleanAttribute });
  readonly width = input<Medida>();
  readonly hint = input<string | undefined>();
  readonly visible = input(true);
  readonly inputId = input<string | undefined>();
  readonly inputAttr = input<Record<string, string> | undefined>();
  readonly elementAttr = input<Record<string, string> | undefined>();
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
  protected readonly vacio = computed(() => this.estaVacio(this.value()));
  protected readonly etiquetaArriba = computed(
    () => this.labelMode() !== 'floating' || this.enfocado() || !this.vacio() || !!this.placeholder(),
  );
  protected readonly etiquetaDentro = computed(() => !!this.label() && (this.labelMode() === 'static' || this.labelMode() === 'floating'));
  protected readonly placeholderVisible = computed(() =>
    this.labelMode() === 'floating' && this.label() && !this.enfocado() ? '' : this.placeholder() || this.placeholderPorDefecto(),
  );
  protected readonly borrable = computed(() => this.showClearButton() && !this.readOnly() && !this.disabled() && !this.vacio());
  protected readonly invalido = computed(() => this.isValid() === false || this.errorPropio() !== null);
  /** El error que puso un validador (jic-validator); null si está bien. */
  readonly errorPropio = signal<string | null>(null);

  private readonly idAuto = idUnico('jic-campo');
  private ultimoEmitido: T | null | undefined = null;
  private eventoPendiente: Event | undefined;
  private iniciado = false;

  get instance(): this {
    return this;
  }

  constructor() {
    effect(() => {
      const actual = this.value();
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
        this.onValueChanged.emit({ value: actual, previousValue: anterior, component: this, element: this.elemento, event });
      });
    });
    queueMicrotask(() => this.onInitialized.emit({ component: this, element: this.elemento }));
  }

  /** Cambio que hizo el usuario: guarda el evento para que `onValueChanged` lo lleve en `e.event`. */
  protected fijarValor(nuevo: T | null | undefined, event?: Event): void {
    if (this.iguales(nuevo, this.value())) return;
    this.eventoPendiente = event;
    this.value.set(nuevo);
  }

  /** El texto de ayuda cuando no se pasa `placeholder` (el combo dice «Seleccione...», como DevExtreme en español). */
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
  option(nombre: string, valor?: unknown): unknown {
    const s = (this as unknown as Record<string, unknown>)[nombre] as { (): unknown; set?: (v: unknown) => void } | undefined;
    if (typeof s !== 'function') return undefined;
    if (arguments.length < 2) return s();
    if (!s.set) throw new Error(`jic: la opción «${nombre}» se cambia desde la plantilla, no con option()`);
    if (nombre === 'value') this.fijarValor(valor as T);
    else s.set(valor);
    return undefined;
  }

  /** Lo que DevExtreme llama `element()`. */
  element(): HTMLElement {
    return this.elemento;
  }
}
