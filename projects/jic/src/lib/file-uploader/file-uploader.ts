import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  booleanAttribute,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { JicButton } from '../button/button';
import { JicIcono } from '../nucleo/icono';
import { Medida, aCss } from '../nucleo/medida';

export interface FileUploaderValueChangedEvent {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  component: any;
  element: HTMLElement;
  value: File[];
  previousValue: File[];
  event?: Event;
}

/**
 * `<dx-file-uploader uploadMode="useForm">`: elige archivos con el botón o soltándolos encima, filtra por extensión y
 * tamaño, y entrega `e.value` con los `File` elegidos. No sube nada por sí mismo: la pantalla los manda al servidor.
 */
@Component({
  selector: 'jic-file-uploader',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JicButton, JicIcono],
  host: {
    '[style.inline-size]': 'anchoCss()',
    '[class.jic-deshabilitado]': 'disabled()',
    '[class.encima]': 'encima()',
  },
  styles: `
    :host {
      display: block;
      font: var(--jic-tam) / 1.43 var(--jic-fuente);
      color: var(--jic-texto);
    }
    :host(.jic-deshabilitado) {
      opacity: 0.55;
      pointer-events: none;
    }
    .zona {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: var(--jic-espacio);
      border-radius: var(--jic-radio);
    }
    .zona.con-texto {
      padding: var(--jic-espacio);
      border: 1px dashed var(--jic-borde);
    }
    :host(.encima) .zona {
      border-color: var(--jic-acento);
      background: var(--jic-seleccion);
    }
    .texto {
      color: var(--jic-texto-secundario);
    }
    input {
      display: none;
    }
    ul {
      margin: var(--jic-espacio) 0 0;
      padding: 0;
      list-style: none;
      display: grid;
      gap: 2px;
    }
    li {
      display: flex;
      align-items: center;
      gap: var(--jic-espacio);
      min-block-size: var(--jic-alto);
    }
    .nombre {
      flex: 1;
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .tamano,
    .error {
      font-size: var(--jic-tam-chico);
      color: var(--jic-texto-secundario);
    }
    .error {
      color: var(--jic-peligro);
    }
  `,
  template: `
    <div
      class="zona"
      [class.con-texto]="!!labelText()"
      (dragover)="arrastrar($event, true)"
      (dragleave)="arrastrar($event, false)"
      (drop)="soltar($event)"
    >
      <jic-button [text]="selectButtonText()" icon="upload" [disabled]="disabled() || readOnly()" (onClick)="abrir()" />
      @if (labelText()) {
        <span class="texto">{{ labelText() }}</span>
      }
      <input #campo type="file" [accept]="accept()" [multiple]="multiple()" [disabled]="disabled()" (change)="elegir($event)" />
    </div>
    @if (showFileList() && archivos().length) {
      <ul>
        @for (a of archivos(); track $index) {
          <li>
            <jic-icono nombre="file" />
            <span class="nombre" [title]="a.name">{{ a.name }}</span>
            @if (motivo(a); as m) {
              <span class="error">{{ m }}</span>
            } @else {
              <span class="tamano">{{ tamano(a.size) }}</span>
            }
            <jic-button icon="close" stylingMode="text" hint="Quitar" (onClick)="quitar(a, $event.event)" />
          </li>
        }
      </ul>
    }
  `,
})
export class JicFileUploader {
  readonly value = input<File[] | null | undefined>([]);
  readonly valueChange = output<File[]>();
  readonly accept = input('');
  readonly multiple = input(false, { transform: booleanAttribute });
  readonly uploadMode = input<'useForm' | 'instantly' | 'useButtons' | (string & {})>('instantly');
  readonly selectButtonText = input('Seleccionar archivo');
  readonly labelText = input('o arrastre un archivo aquí');
  readonly showFileList = input(true);
  readonly allowedFileExtensions = input<string[]>([]);
  readonly maxFileSize = input(0);
  readonly minFileSize = input(0);
  readonly invalidFileExtensionMessage = input('Tipo de archivo no permitido');
  readonly invalidMaxFileSizeMessage = input('El archivo es demasiado grande');
  readonly invalidMinFileSizeMessage = input('El archivo es demasiado pequeño');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly readOnly = input(false, { transform: booleanAttribute });
  readonly width = input<Medida>();
  readonly name = input<string>();
  readonly onValueChanged = output<FileUploaderValueChangedEvent>();

  private readonly elemento: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly campo = viewChild.required<ElementRef<HTMLInputElement>>('campo');
  protected readonly archivos = linkedSignal<File[]>(() => this.value() ?? []);
  protected readonly encima = signal(false);
  protected readonly anchoCss = computed(() => aCss(this.width()));

  get instance(): this {
    return this;
  }

  protected abrir(): void {
    this.campo().nativeElement.click();
  }

  protected elegir(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.fijar([...(input.files ?? [])], event);
    // Para que elegir el mismo archivo otra vez vuelva a avisar.
    input.value = '';
  }

  protected arrastrar(event: DragEvent, encima: boolean): void {
    if (this.disabled() || this.readOnly()) return;
    event.preventDefault();
    this.encima.set(encima);
  }

  protected soltar(event: DragEvent): void {
    event.preventDefault();
    this.encima.set(false);
    if (this.disabled() || this.readOnly()) return;
    const lista = [...(event.dataTransfer?.files ?? [])].filter((a) => this.aceptado(a));
    this.fijar(this.multiple() ? lista : lista.slice(0, 1), event);
  }

  protected quitar(archivo: File, event: Event): void {
    this.fijar(
      this.archivos().filter((a) => a !== archivo),
      event,
    );
  }

  /** Por qué no se acepta un archivo (extensión o tamaño), o null. */
  protected motivo(a: File): string | null {
    const ext = this.allowedFileExtensions();
    if (ext.length && !ext.some((e) => a.name.toLowerCase().endsWith(e.toLowerCase()))) return this.invalidFileExtensionMessage();
    if (this.maxFileSize() && a.size > this.maxFileSize()) return this.invalidMaxFileSizeMessage();
    if (this.minFileSize() && a.size < this.minFileSize()) return this.invalidMinFileSizeMessage();
    return null;
  }

  protected tamano(bytes: number): string {
    return bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${(bytes / 1024).toFixed(0)} KB` : `${(bytes / 1048576).toFixed(1)} MB`;
  }

  /** Lo que coincide con `accept` (extensiones y tipos, también `image/*`), para lo que se suelta encima. */
  private aceptado(a: File): boolean {
    const reglas = this.accept()
      .split(',')
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean);
    if (!reglas.length) return true;
    const nombre = a.name.toLowerCase();
    const tipo = a.type.toLowerCase();
    return reglas.some((r) => (r.startsWith('.') ? nombre.endsWith(r) : r.endsWith('/*') ? tipo.startsWith(r.slice(0, -1)) : tipo === r));
  }

  private fijar(archivos: File[], event?: Event): void {
    const previousValue = this.archivos();
    this.archivos.set(archivos);
    this.valueChange.emit(archivos);
    this.onValueChanged.emit({ component: this, element: this.elemento, value: archivos, previousValue, event });
  }

  reset(): void {
    this.fijar([]);
  }

  option(nombre: string, valor?: unknown): unknown {
    if (nombre !== 'value') return (this as unknown as Record<string, () => unknown>)[nombre]?.();
    if (arguments.length < 2) return this.archivos();
    this.fijar((valor as File[]) ?? []);
    return undefined;
  }
}

export const JicFileUploaderModule = [JicFileUploader] as const;
