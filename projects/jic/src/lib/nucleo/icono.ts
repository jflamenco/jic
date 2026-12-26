import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { resolverIcono } from './iconos';

@Component({
  selector: 'jic-icono',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'jic-icono', 'aria-hidden': 'true' },
  template: `
    @switch (resuelto()?.tipo) {
      @case ('clase') {
        <i [class]="resuelto()!.valor"></i>
      }
      @case ('imagen') {
        <img [src]="resuelto()!.valor" alt="" />
      }
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      inline-size: 1em;
      block-size: 1em;
      line-height: 1;
      flex: none;
    }
    i {
      display: inline-flex;
      font-size: 1em;
      line-height: 1;
    }
    img {
      inline-size: 1em;
      block-size: 1em;
      object-fit: contain;
    }
  `,
})
export class JicIcono {
  readonly nombre = input<string | null | undefined>(null);
  protected readonly resuelto = computed(() => resolverIcono(this.nombre()));
}
