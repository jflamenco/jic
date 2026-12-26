import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { JsonPipe } from '@angular/common';
import {
  JicButtonModule,
  JicCheckBoxModule,
  JicLoadIndicatorModule,
  JicLoadPanelModule,
  JicNumberBoxModule,
  JicPopupModule,
  JicTextAreaModule,
  JicTextBoxModule,
  alert,
  confirm,
  notify,
} from 'jic';

/** Banco de pruebas: cada control con los atributos que HSCloud usa de verdad, en claro/oscuro y normal/compacto. */
@Component({
  selector: 'demo-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    JicButtonModule,
    JicTextBoxModule,
    JicNumberBoxModule,
    JicCheckBoxModule,
    JicTextAreaModule,
    JicLoadIndicatorModule,
    JicLoadPanelModule,
    JicPopupModule,
    JsonPipe,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly oscuro = signal(false);
  protected readonly compacto = signal(false);
  protected readonly popup = signal(false);
  protected readonly cargando = signal(false);
  protected readonly bitacora = signal<string[]>([]);

  protected nombre = 'Ana Martínez';
  protected buscar = '';
  protected clave = '';
  protected monto: number | null = 1234.5;
  protected porcentaje: number | null = 0.15;
  protected cantidad: number | null = 3;
  protected activo: boolean | null = true;
  protected tres: boolean | null = null;
  protected nota = '';
  protected alta = { descripcion: '', precio: null as number | null, exento: false };

  protected readonly opcionesGuardar = { text: 'Guardar', type: 'default', stylingMode: 'contained', onClick: () => this.guardar() };
  protected readonly opcionesCancelar = { text: 'Cancelar', type: 'danger', stylingMode: 'text', onClick: () => this.popup.set(false) };

  protected anotar(texto: string): void {
    this.bitacora.update((b) => [`${new Date().toLocaleTimeString()}  ${texto}`, ...b].slice(0, 8));
  }

  protected alternarTema(): void {
    this.oscuro.update((v) => !v);
    document.documentElement.classList.toggle('theme-dark', this.oscuro());
  }

  protected alternarCompacto(): void {
    this.compacto.update((v) => !v);
    document.documentElement.classList.toggle('dx-compact', this.compacto());
  }

  protected async preguntar(): Promise<void> {
    const si = await confirm('¿Anular la factura <b>F-001-0042</b>? Esta acción no se puede deshacer.', 'Anular factura');
    this.anotar(`confirm → ${si}`);
  }

  protected avisar(): void {
    alert('El paciente tiene una alergia registrada.', 'Atención').then(() => this.anotar('alert cerrado'));
  }

  protected notificar(tipo: 'success' | 'error' | 'warning' | 'info'): void {
    notify({ message: tipo === 'error' ? 'No se pudo guardar el cargo.' : 'Cargo guardado.', type: tipo, displayTime: 2500 });
  }

  protected cargar(): void {
    this.cargando.set(true);
    setTimeout(() => this.cargando.set(false), 1800);
  }

  protected guardar(): void {
    this.anotar(`guardar ${JSON.stringify(this.alta)}`);
    this.popup.set(false);
    notify('Producto creado.', 'success', 2000);
  }

  protected antesDeCerrar(e: { cancel: boolean | Promise<boolean> }): void {
    if (this.alta.descripcion) e.cancel = confirm('Hay cambios sin guardar. ¿Cerrar de todos modos?', 'Cerrar').then((si) => !si);
  }
}
