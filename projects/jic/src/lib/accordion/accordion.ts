import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  TemplateRef,
  computed,
  contentChildren,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { JicIcono } from '../nucleo/icono';
import { JicItem } from '../nucleo/item';
import { JicTemplate, plantillaPorNombre } from '../nucleo/plantilla';

/* eslint-disable @typescript-eslint/no-explicit-any -- como DevExtreme: los ítems no tienen tipo. */

export interface AccordionSelectionChangedEvent {
  component: any;
  element: HTMLElement;
  addedItems: any[];
  removedItems: any[];
}

/**
 * `<dx-accordion>`: secciones que se abren y cierran. Con `multiple` quedan varias abiertas; con `collapsible` la última
 * abierta también se puede cerrar. Las plantillas 'title' e 'item' valen para todas; un ítem puede traer la suya.
 */
@Component({
  selector: 'jic-accordion',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, JicIcono],
  styles: `
    :host {
      display: block;
      font: var(--jic-tam) / 1.43 var(--jic-fuente);
      color: var(--jic-texto);
    }
    .seccion + .seccion {
      border-block-start: 1px solid var(--jic-borde);
    }
    .titulo {
      display: flex;
      align-items: center;
      gap: var(--jic-espacio);
      inline-size: 100%;
      min-block-size: calc(var(--jic-alto) + 8px);
      padding: 0 var(--jic-espacio);
      border: 0;
      background: transparent;
      color: inherit;
      font: 600 var(--jic-tam) / 1.3 var(--jic-fuente);
      text-align: start;
      cursor: pointer;
    }
    .titulo:hover {
      background: var(--jic-hover);
    }
    .titulo:focus-visible {
      outline: none;
      box-shadow: inset 0 0 0 2px var(--jic-foco);
    }
    .titulo:disabled {
      opacity: 0.55;
      cursor: default;
    }
    .contenido-titulo {
      flex: 1;
      min-inline-size: 0;
    }
    .flecha {
      color: var(--jic-texto-secundario);
      transition: transform var(--jic-transicion);
    }
    .abierta .flecha {
      transform: rotate(180deg);
    }
    .cuerpo {
      display: grid;
      grid-template-rows: 0fr;
      transition: grid-template-rows var(--duracion, 0.15s) ease;
    }
    .abierta .cuerpo {
      grid-template-rows: 1fr;
    }
    .cuerpo > div {
      overflow: hidden;
    }
    .relleno {
      padding: 0 var(--jic-espacio) var(--jic-espacio);
    }
  `,
  template: `
    @for (it of elementos(); track $index; let i = $index) {
      @let d = datoDe(it);
      @let abierta = abiertas().has(clave(it));
      <div class="seccion" [class.abierta]="abierta" [style.--duracion.ms]="animationDuration()">
        <button type="button" class="titulo" [attr.aria-expanded]="abierta" [disabled]="!!d?.disabled" (click)="alternar(it, i)">
          <span class="contenido-titulo">
            @if (plantillaTitulo(); as t) {
              <ng-container *ngTemplateOutlet="t; context: { $implicit: d, index: i }" />
            } @else {
              {{ d?.title ?? d?.text ?? '' }}
            }
          </span>
          <jic-icono class="flecha" nombre="chevrondown" />
        </button>
        <div class="cuerpo" role="region">
          <div>
            @if (abierta || visitadas().has(clave(it))) {
              <div class="relleno">
                @if (plantillaDe(it); as t) {
                  <ng-container *ngTemplateOutlet="t; context: { $implicit: d, index: i }" />
                } @else if (esJicItem(it)) {
                  <ng-container *ngTemplateOutlet="it.contenido()" />
                }
              </div>
            }
          </div>
        </div>
      </div>
    }
  `,
})
export class JicAccordion {
  readonly items = input<any[] | null | undefined>();
  readonly dataSource = input<any[] | null | undefined>();
  readonly multiple = input(false);
  readonly collapsible = input(false);
  readonly selectedItems = input<any[] | null | undefined>();
  readonly selectedIndex = input<number | undefined>();
  readonly animationDuration = input(150);
  readonly itemTemplate = input<string | TemplateRef<unknown> | undefined>('item');
  readonly itemTitleTemplate = input<string | TemplateRef<unknown> | undefined>('title');
  readonly onSelectionChanged = output<AccordionSelectionChangedEvent>();
  readonly onItemTitleClick = output<{ component: any; element: HTMLElement; itemData: any; itemIndex: number }>();

  private readonly hijos = contentChildren(JicItem);
  private readonly plantillas = contentChildren(JicTemplate);
  private readonly elemento: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly elementos = computed<any[]>(() => this.items() ?? this.dataSource() ?? this.hijos().filter((h) => h.visible()));
  /** Las abiertas: las de `selectedItems`/`selectedIndex` (o la primera, como DevExtreme) hasta que el usuario cambie. */
  protected readonly abiertas = linkedSignal(() => {
    const dadas = this.selectedItems();
    if (dadas) return new Set(dadas.map((d) => this.clave(d)));
    const lista = this.elementos();
    const i = this.selectedIndex() ?? 0;
    return new Set(i >= 0 && lista[i] !== undefined ? [this.clave(lista[i])] : []);
  });
  /** Las que ya se abrieron: su contenido queda pintado al cerrarlas, para que no pierda lo que tenía. */
  protected readonly visitadas = linkedSignal<Set<unknown>>(() => new Set(this.abiertas()));

  get instance(): this {
    return this;
  }

  /** Un objeto de `dataSource` es su propia clave; un `jici-accordion-item` también. */
  protected clave(it: any): unknown {
    return it;
  }

  protected esJicItem(it: unknown): it is JicItem {
    return it instanceof JicItem;
  }

  protected datoDe(it: any): any {
    return it instanceof JicItem ? { title: it.title(), icon: it.icon(), disabled: it.disabled(), text: it.text() } : it;
  }

  protected plantillaTitulo(): TemplateRef<unknown> | null {
    return plantillaPorNombre(this.plantillas(), this.itemTitleTemplate());
  }

  protected plantillaDe(it: any): TemplateRef<unknown> | null {
    if (it instanceof JicItem) return it.plantilla()?.plantilla ?? null;
    return plantillaPorNombre(this.plantillas(), it?.template ?? this.itemTemplate());
  }

  protected alternar(it: any, i: number): void {
    const antes = this.abiertas();
    const k = this.clave(it);
    const abierta = antes.has(k);
    if (abierta && !this.collapsible() && (antes.size === 1 || !this.multiple())) return;
    const ahora = new Set(this.multiple() ? antes : []);
    if (abierta) ahora.delete(k);
    else ahora.add(k);
    this.abiertas.set(ahora);
    this.visitadas.update((v) => new Set([...v, ...ahora]));
    this.onItemTitleClick.emit({ component: this, element: this.elemento, itemData: this.datoDe(it), itemIndex: i });
    const lista = this.elementos();
    this.onSelectionChanged.emit({
      component: this,
      element: this.elemento,
      addedItems: lista.filter((x) => ahora.has(this.clave(x)) && !antes.has(this.clave(x))),
      removedItems: lista.filter((x) => antes.has(this.clave(x)) && !ahora.has(this.clave(x))),
    });
  }

  expandItem(indice: number): Promise<void> {
    const it = this.elementos()[indice];
    if (it !== undefined && !this.abiertas().has(this.clave(it))) this.alternar(it, indice);
    return Promise.resolve();
  }

  collapseItem(indice: number): Promise<void> {
    const it = this.elementos()[indice];
    if (it !== undefined && this.abiertas().has(this.clave(it))) this.alternar(it, indice);
    return Promise.resolve();
  }
}

export const JicAccordionModule = [JicAccordion, JicItem, JicTemplate] as const;
