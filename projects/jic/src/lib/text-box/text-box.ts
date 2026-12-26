import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  ElementRef,
  computed,
  contentChildren,
  input,
  signal,
  viewChild,
  forwardRef,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { JicButton } from '../button/button';
import type { BotonDeCampo } from '../select-box/select-box';
import { JicEditor } from '../nucleo/editor';
import { ESTILOS_CAMPO } from '../nucleo/estilos-campo';
import { JicIcono } from '../nucleo/icono';

/** `<dxi-text-box-button>`: un botón propio dentro de la caja, antes o después del texto. */
@Directive({ selector: 'jici-text-box-button' })
export class JicTextBoxButton {
  readonly name = input<string>();
  readonly location = input<'before' | 'after'>('after');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- las opciones de jic-button, como en DevExtreme.
  readonly options = input<any>();
}

export type TextBoxMode = 'text' | 'search' | 'password' | 'email' | 'tel' | 'url';

@Component({
  selector: 'jic-text-box',
  providers: [{ provide: JicEditor, useExisting: forwardRef(() => JicTextBox) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JicIcono, JicButton, NgTemplateOutlet],
  styles: [ESTILOS_CAMPO],
  template: `
    <div class="campo">
      @if (labelMode() === 'outside' && label()) {
        <label class="etiqueta-fuera" [for]="idCampo()">{{ label() }}</label>
      }
      <div class="caja" [attr.data-modo]="stylingMode()" [class.foco]="enfocado()" [class.invalido]="invalido()">
        @if (mode() === 'search') {
          <span class="prefijo"><jic-icono nombre="search" /></span>
        }
        @for (b of botones().antes; track $index) {
          <ng-container *ngTemplateOutlet="botonPropio; context: { $implicit: b }" />
        }
        <input
          #campo
          [id]="idCampo()"
          [type]="tipo()"
          [value]="valor() ?? ''"
          [placeholder]="placeholderVisible()"
          [readOnly]="readOnly()"
          [disabled]="disabled()"
          [attr.maxlength]="maxLength() ?? null"
          [attr.aria-label]="labelMode() === 'hidden' ? label() || null : null"
          [attr.aria-invalid]="invalido() || null"
          [attr.autocomplete]="mode() === 'password' ? 'current-password' : null"
          (input)="alEscribir($event)"
          (change)="alEscribir($event)"
          (keyup)="alEscribir($event)"
          (blur)="alEscribir($event); salir($event)"
          (focus)="entrar($event)"
          (keydown.enter)="alEnter($event)"
        />
        @if (etiquetaDentro()) {
          <label class="etiqueta" [class.arriba]="etiquetaArriba()" [for]="idCampo()">{{ label() }}</label>
        }
        @if (borrable()) {
          <button type="button" class="boton-campo" tabindex="-1" aria-label="Borrar" (click)="borrar($event)">
            <jic-icono nombre="close" />
          </button>
        }
        @if (mode() === 'password' && !ojoPropio()) {
          <button
            type="button"
            class="boton-campo"
            tabindex="-1"
            [attr.aria-label]="verClave() ? 'Ocultar' : 'Mostrar'"
            (click)="verClave.set(!verClave())"
          >
            <jic-icono [nombre]="verClave() ? 'eye-crossed' : 'eye'" />
          </button>
        }
        @for (b of botones().despues; track $index) {
          <ng-container *ngTemplateOutlet="botonPropio; context: { $implicit: b }" />
        }
        <ng-content />
      </div>
      @if (mensajeError(); as error) {
        <span class="mensaje-error">{{ error }}</span>
      }
    </div>

    <ng-template #botonPropio let-b>
      <jic-button
        class="boton-propio"
        [icon]="b.options?.icon ?? ''"
        [text]="b.options?.text ?? ''"
        [hint]="b.options?.hint"
        [stylingMode]="b.options?.stylingMode ?? 'text'"
        [disabled]="!!b.options?.disabled"
        [elementAttr]="b.options?.elementAttr"
        (onClick)="b.options?.onClick?.($event)"
      />
    </ng-template>
  `,
})
export class JicTextBox extends JicEditor<string> {
  readonly mode = input<TextBoxMode>('text');
  readonly maxLength = input<number | string | null | undefined>();
  /** Como en DevExtreme: eventos separados por espacio que confirman el valor ('change' por defecto). */
  readonly valueChangeEvent = input<string>('change');
  /** Aceptado por compatibilidad: la máscara llega en una fase posterior. */
  readonly mask = input<string | undefined>();
  /** Los botones de DevExtreme: los propios (objetos) se pintan; 'clear' lo da `showClearButton`. */
  readonly buttons = input<BotonDeCampo[] | undefined>();
  private readonly botonesHijos = contentChildren(JicTextBoxButton);
  /** Lo que `getButton(nombre).option(…)` cambió de cada botón propio. */
  private readonly ajustesDeBoton = signal<Record<string, Record<string, unknown>>>({});
  protected readonly botones = computed(() => {
    const ajustes = this.ajustesDeBoton();
    const todos = [
      ...(this.buttons() ?? []).filter((b): b is Exclude<BotonDeCampo, string> => typeof b === 'object'),
      ...this.botonesHijos().map((b) => ({ name: b.name(), location: b.location(), options: b.options() })),
    ].map((b) => (b.name && ajustes[b.name] ? { ...b, options: { ...b.options, ...ajustes[b.name] } } : b));
    return { antes: todos.filter((b) => b.location === 'before'), despues: todos.filter((b) => b.location !== 'before') };
  });

  /** Un botón propio llamado 'password' (como el del login de HSCloud) reemplaza al ojo de JIC. */
  protected readonly ojoPropio = computed(() => this.botones().despues.some((b) => b.name === 'password'));

  /** `getButton('nombre').option('icon', …)`, como DevExtreme, para un botón propio. */
  getButton(nombre: string): { option(opcion: string, valor?: unknown): unknown } | undefined {
    const b = [...this.botones().antes, ...this.botones().despues].find((x) => x.name === nombre);
    if (!b) return undefined;
    return {
      option: (opcion: string, ...valor: unknown[]) => {
        if (!valor.length) return (b.options as Record<string, unknown> | undefined)?.[opcion];
        this.ajustesDeBoton.update((a) => ({ ...a, [nombre]: { ...a[nombre], [opcion]: valor[0] } }));
        return undefined;
      },
    };
  }

  protected readonly verClave = signal(false);
  protected readonly tipo = computed(() => {
    const m = this.mode();
    if (m === 'password') return this.verClave() ? 'text' : 'password';
    return m === 'search' ? 'search' : m;
  });
  private readonly eventos = computed(() => new Set(this.valueChangeEvent().split(/\s+/)));
  private readonly entrada = viewChild<ElementRef<HTMLInputElement>>('campo');

  protected campo(): HTMLElement | undefined {
    return this.entrada()?.nativeElement;
  }

  protected alEscribir(event: Event): void {
    if (!this.eventos().has(event.type) && !(event.type === 'blur' && this.eventos().has('change'))) return;
    this.fijarValor((event.target as HTMLInputElement).value, event);
  }

  protected alEnter(event: Event): void {
    this.fijarValor((event.target as HTMLInputElement).value, event);
    this.onEnterKey.emit({ component: this, element: this.elemento, event });
  }

  protected borrar(event: Event): void {
    this.fijarValor('', event);
    this.focus();
  }
}

export const JicTextBoxModule = [JicTextBox, JicTextBoxButton] as const;
