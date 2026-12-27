import { ChangeDetectionStrategy, Component, ElementRef, inject, input, output } from '@angular/core';
import { JicIcono } from '../nucleo/icono';

/**
 * `<dx-speed-dial-action>`: el botón redondo que flota abajo a la derecha de la pantalla (el «agregar» del celular).
 * HSCloud usa una sola acción por pantalla, así que no se agrupan en un menú como en DevExtreme.
 */
@Component({
  selector: 'jic-speed-dial-action',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JicIcono],
  host: { '[style.display]': "visible() ? null : 'none'" },
  styles: `
    button {
      position: fixed;
      inset-block-end: 24px;
      inset-inline-end: 24px;
      z-index: 10;
      display: grid;
      place-items: center;
      inline-size: 56px;
      block-size: 56px;
      border: 0;
      border-radius: 50%;
      background: var(--jic-acento);
      color: var(--jic-texto-sobre-acento);
      font-size: 20px;
      box-shadow: var(--jic-sombra-flotante);
      cursor: pointer;
      transition: transform var(--jic-transicion);
    }
    button:hover {
      transform: scale(1.06);
    }
    button:focus-visible {
      outline: 3px solid var(--jic-foco);
      outline-offset: 2px;
    }
  `,
  template: `<button type="button" [title]="label()" [attr.aria-label]="label()" (click)="pulsar($event)">
    <jic-icono [nombre]="icon()" />
  </button>`,
})
export class JicSpeedDialAction {
  readonly icon = input('add');
  readonly label = input('Agregar');
  readonly visible = input(true);
  readonly onClick = output<{ component: JicSpeedDialAction; element: HTMLElement; event: Event }>();
  private readonly elemento: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected pulsar(event: Event): void {
    this.onClick.emit({ component: this, element: this.elemento, event });
  }
}

export const JicSpeedDialActionModule = [JicSpeedDialAction] as const;
