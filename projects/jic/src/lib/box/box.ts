import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, input } from '@angular/core';
import { JicItem } from '../nucleo/item';
import { Medida, aCss } from '../nucleo/medida';
import { JicTemplate } from '../nucleo/plantilla';

/** `<dx-box>`: una fila o columna flexible; cada `jici-item` crece según su `ratio` desde su `baseSize`. */
@Component({
  selector: 'jic-box',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet],
  host: {
    '[style.display]': '"flex"',
    '[style.flex-direction]': 'direction() === "col" ? "column" : "row"',
    '[style.align-items]': 'alineacion(crossAlign())',
    '[style.justify-content]': 'alineacion(align())',
    '[style.inline-size]': 'anchoCss()',
    '[style.block-size]': 'altoCss()',
  },
  template: `
    @for (it of items(); track it) {
      @if (it.visible()) {
        <div
          [class]="it.cssClass() ?? ''"
          [style.flex]="(it.ratio() ?? 0) + ' ' + (it.shrink() ?? 1) + ' ' + base(it)"
          [style.min-inline-size]="0"
          [style.display]="'flex'"
          [style.align-items]="'center'"
        >
          @if (it.plantilla(); as p) {
            <ng-container *ngTemplateOutlet="p.plantilla" />
          } @else {
            <ng-container *ngTemplateOutlet="it.contenido()" />
          }
        </div>
      }
    }
  `,
})
export class JicBox {
  readonly direction = input<'row' | 'col'>('row');
  readonly align = input<'start' | 'end' | 'center' | 'space-between' | 'space-around'>('start');
  readonly crossAlign = input<'start' | 'end' | 'center' | 'stretch'>('stretch');
  readonly width = input<Medida>();
  readonly height = input<Medida>();
  protected readonly items = contentChildren(JicItem);
  protected readonly anchoCss = computed(() => aCss(this.width()));
  protected readonly altoCss = computed(() => aCss(this.height()));

  protected alineacion(v: string): string {
    return v === 'start' ? 'flex-start' : v === 'end' ? 'flex-end' : v;
  }

  protected base(it: JicItem): string {
    const b = it.baseSize();
    return b === undefined ? '0' : b === 'auto' ? 'auto' : `${b}px`;
  }
}

export const JicBoxModule = [JicBox, JicItem, JicTemplate] as const;
