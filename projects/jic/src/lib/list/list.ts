import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  TemplateRef,
  computed,
  contentChildren,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Expr, FuenteDeLista } from '../datos/fuente-de-lista';
import { JicIcono } from '../nucleo/icono';
import { Medida, aCss, aplicarAtributos } from '../nucleo/medida';
import { JicTemplate, plantillaPorNombre } from '../nucleo/plantilla';

export interface ListItemEvent<T> {
  component: JicList<T>;
  element: HTMLElement;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- como DevExtreme: el ítem llega sin tipo.
  itemData: any;
  itemIndex: number;
  itemElement: HTMLElement;
  event: Event;
}

/** Lista simple con plantilla de ítem, grupos plegables, borrar por ítem y la misma fuente de datos que el combo. */
@Component({
  selector: 'jic-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, JicIcono],
  host: { class: 'jic-desplazable', '[style.block-size]': 'alto()' },
  styles: `
    :host {
      display: block;
      min-block-size: 0;
      overflow: auto;
      font: var(--jic-tam) / 1.43 var(--jic-fuente);
      color: var(--jic-texto);
    }
    .item {
      display: flex;
      align-items: center;
      gap: var(--jic-espacio);
      min-block-size: var(--jic-alto);
      padding: 6px var(--jic-relleno-x);
      border-block-end: 1px solid color-mix(in srgb, var(--jic-borde) 60%, transparent);
      cursor: pointer;
      outline: none;
    }
    .item:last-child {
      border-block-end: 0;
    }
    .item.hover:hover,
    .item:focus-visible {
      background: var(--jic-hover);
    }
    .item.activo:active {
      background: var(--jic-activo);
    }
    .contenido {
      flex: 1;
      min-inline-size: 0;
    }
    .borrar {
      display: grid;
      place-items: center;
      inline-size: 28px;
      block-size: 28px;
      border: 0;
      border-radius: var(--jic-radio);
      background: transparent;
      color: var(--jic-peligro);
      cursor: pointer;
    }
    .borrar:hover {
      background: color-mix(in srgb, var(--jic-peligro) 10%, transparent);
    }
    .grupo {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 8px var(--jic-relleno-x) 4px;
      font-size: var(--jic-tam-chico);
      font-weight: 700;
      color: var(--jic-texto-secundario);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .grupo.plegable {
      cursor: pointer;
    }
    .vacio {
      padding: 12px var(--jic-relleno-x);
      color: var(--jic-texto-secundario);
    }
  `,
  template: `
    @if (grouped()) {
      @for (g of fuente.items(); track $index) {
        <div class="grupo" [class.plegable]="collapsibleGroups()" (click)="collapsibleGroups() ? plegar($index) : undefined">
          @if (collapsibleGroups()) {
            <jic-icono [nombre]="plegados().has($index) ? 'angle-small-right' : 'angle-small-down'" />
          }
          @if (plantillaGrupo(); as t) {
            <ng-container *ngTemplateOutlet="t; context: { $implicit: g }" />
          } @else {
            {{ $any(g).key }}
          }
        </div>
        @if (!plegados().has($index)) {
          @for (item of $any(g).items; track $index) {
            <ng-container *ngTemplateOutlet="fila; context: { $implicit: item, index: $index }" />
          }
        }
      }
    } @else {
      @for (item of fuente.items(); track $index) {
        <ng-container *ngTemplateOutlet="fila; context: { $implicit: item, index: $index }" />
      } @empty {
        <div class="vacio">{{ noDataText() }}</div>
      }
    }

    <ng-template #fila let-item let-i="index">
      <div
        class="item"
        role="option"
        tabindex="0"
        [class.hover]="hoverStateEnabled()"
        [class.activo]="activeStateEnabled()"
        (click)="tocar(item, i, $event)"
        (keydown.enter)="tocar(item, i, $event)"
      >
        <div class="contenido">
          @if (plantillaItem(); as t) {
            <ng-container *ngTemplateOutlet="t; context: { $implicit: item, index: i }" />
          } @else {
            {{ fuente.textoDe(item) }}
          }
        </div>
        @if (allowItemDeleting()) {
          <button type="button" class="borrar" aria-label="Quitar" (click)="$event.stopPropagation(); borrar(item, i, $event)">
            <jic-icono nombre="trash" />
          </button>
        }
      </div>
    </ng-template>
  `,
})
export class JicList<T = any> {
  readonly items = input<T[] | null | undefined>();
  readonly dataSource = input<unknown>();
  readonly keyExpr = input<string | undefined>();
  readonly displayExpr = input<Expr<T>>();
  readonly noDataText = input('Sin datos');
  readonly height = input<Medida>();
  readonly grouped = input(false);
  readonly collapsibleGroups = input(false);
  readonly allowItemDeleting = input(false);
  readonly itemDeleteMode = input<string>('static');
  readonly itemTemplate = input<string | TemplateRef<unknown> | undefined>('item');
  readonly groupTemplate = input<string | TemplateRef<unknown> | undefined>('group');
  readonly hoverStateEnabled = input(true);
  readonly activeStateEnabled = input(true);
  /** Aceptados por compatibilidad. */
  readonly focusStateEnabled = input(true);
  readonly scrollingEnabled = input(true);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- como DevExtreme: atributos sueltos para el elemento raíz.
  readonly elementAttr = input<any>();
  readonly onItemClick = output<ListItemEvent<T>>();
  readonly onItemDeleted = output<ListItemEvent<T>>();

  protected readonly plegados = signal(new Set<number>());
  private readonly plantillas = contentChildren(JicTemplate);
  protected readonly plantillaItem = computed(() => plantillaPorNombre(this.plantillas(), this.itemTemplate()));
  protected readonly plantillaGrupo = computed(() => plantillaPorNombre(this.plantillas(), this.groupTemplate()));
  protected readonly alto = computed(() => aCss(this.height()));
  private readonly elemento: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly fuente = new FuenteDeLista<T>({
    fuente: () => this.dataSource() ?? this.items(),
    valueExpr: () => this.keyExpr(),
    displayExpr: () => this.displayExpr(),
    searchExpr: () => undefined,
    searchMode: () => 'contains',
    minSearchLength: () => 0,
    searchTimeout: () => 0,
    cargarAlCambiar: () => true,
  });

  constructor() {
    effect((limpiar) => limpiar(aplicarAtributos(this.elemento, this.elementAttr())));
  }

  get instance(): this {
    return this;
  }

  reload(): Promise<void> {
    return this.fuente.recargar();
  }

  protected plegar(i: number): void {
    const s = new Set(this.plegados());
    if (s.has(i)) s.delete(i);
    else s.add(i);
    this.plegados.set(s);
  }

  protected tocar(item: T, i: number, event: Event): void {
    this.onItemClick.emit({
      component: this,
      element: this.elemento,
      itemData: item,
      itemIndex: i,
      itemElement: event.currentTarget as HTMLElement,
      event,
    });
  }

  protected borrar(item: T, i: number, event: Event): void {
    this.fuente.items.set(this.fuente.items().filter((x) => x !== item));
    this.onItemDeleted.emit({
      component: this,
      element: this.elemento,
      itemData: item,
      itemIndex: i,
      itemElement: (event.currentTarget as HTMLElement).closest('.item') as HTMLElement,
      event,
    });
  }
}

export const JicListModule = [JicList, JicTemplate] as const;
