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
  signal,
} from '@angular/core';
import { JicItem } from '../nucleo/item';
import { Medida, aCss } from '../nucleo/medida';
import { JicTemplate, plantillaPorNombre } from '../nucleo/plantilla';
import { JicTabs } from '../tabs/tabs';

/* eslint-disable @typescript-eslint/no-explicit-any -- como DevExtreme: los ítems no tienen tipo. */

export interface TabPanelSelectionChangedEvent {
  component: any;
  element: HTMLElement;
  addedItems: any[];
  removedItems: any[];
}

/**
 * `<dx-tab-panel>`: pestañas con su contenido debajo. Cada pestaña se pinta la primera vez que se abre y queda viva al
 * cambiar (como DevExtreme con `deferRendering`), así una grilla o un formulario no pierden lo que tenían.
 */
@Component({
  selector: 'jic-tab-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JicTabs, NgTemplateOutlet],
  host: { '[style.inline-size]': 'anchoCss()', '[style.block-size]': 'altoCss()' },
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-block-size: 0;
    }
    .cuerpo {
      position: relative;
      flex: 1;
      min-block-size: 0;
    }
    .panel {
      block-size: 100%;
    }
    .panel[hidden] {
      display: none;
    }
  `,
  template: `
    <jic-tabs [items]="titulos()" [selectedIndex]="elegida()" (selectedIndexChange)="elegir($event)" />
    <div class="cuerpo">
      @for (it of elementos(); track $index; let i = $index) {
        @if (visitadas().has(i)) {
          <div class="panel" role="tabpanel" [hidden]="i !== elegida()">
            @if (plantillaDe(it); as t) {
              <ng-container *ngTemplateOutlet="t; context: { $implicit: datoDe(it), index: i }" />
            } @else if (esJicItem(it)) {
              <ng-container *ngTemplateOutlet="it.contenido()" />
            }
          </div>
        }
      }
    </div>
  `,
})
export class JicTabPanel {
  readonly items = input<any[] | null | undefined>();
  readonly dataSource = input<any[] | null | undefined>();
  readonly selectedIndex = input(0);
  readonly selectedIndexChange = output<number>();
  readonly itemTemplate = input<string | TemplateRef<unknown> | undefined>('item');
  readonly itemTitleTemplate = input<string | TemplateRef<unknown> | undefined>('title');
  readonly width = input<Medida>();
  readonly height = input<Medida>();
  /** Aceptados por compatibilidad. */
  readonly animationEnabled = input(false);
  readonly swipeEnabled = input(false);
  readonly focusStateEnabled = input(true);
  readonly showNavButtons = input(false);
  readonly deferRendering = input(true);
  readonly onSelectionChanged = output<TabPanelSelectionChangedEvent>();
  readonly onTitleClick = output<{ component: any; element: HTMLElement; itemData: any; itemIndex: number }>();

  private readonly hijos = contentChildren(JicItem);
  private readonly plantillas = contentChildren(JicTemplate);
  private readonly elemento: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly elementos = computed<any[]>(() => {
    const dados = this.items() ?? this.dataSource();
    return dados ?? this.hijos().filter((h) => h.visible());
  });
  protected readonly elegida = linkedSignal(() => this.selectedIndex());
  protected readonly visitadas = signal(new Set<number>([0]));
  protected readonly titulos = computed(() =>
    this.elementos().map((it) => {
      const d = this.datoDe(it);
      return { text: d?.title ?? d?.text ?? '', icon: d?.icon, badge: d?.badge, disabled: d?.disabled };
    }),
  );
  protected readonly anchoCss = computed(() => aCss(this.width()));
  protected readonly altoCss = computed(() => aCss(this.height()));

  get instance(): this {
    return this;
  }

  constructor() {
    // La pestaña elegida desde afuera también queda pintada.
    queueMicrotask(() => this.visitar(this.elegida()));
  }

  protected esJicItem(it: unknown): it is JicItem {
    return it instanceof JicItem;
  }

  protected datoDe(it: any): any {
    return it instanceof JicItem ? { title: it.title(), icon: it.icon(), badge: it.badge(), disabled: it.disabled(), text: it.text() } : it;
  }

  protected plantillaDe(it: any): TemplateRef<unknown> | null {
    if (it instanceof JicItem) return it.plantilla()?.plantilla ?? null;
    return plantillaPorNombre(this.plantillas(), it?.template ?? this.itemTemplate());
  }

  protected elegir(i: number): void {
    const antes = this.elegida();
    if (i === antes) return;
    this.visitar(i);
    this.elegida.set(i);
    this.selectedIndexChange.emit(i);
    const lista = this.elementos();
    this.onTitleClick.emit({ component: this, element: this.elemento, itemData: this.datoDe(lista[i]), itemIndex: i });
    this.onSelectionChanged.emit({ component: this, element: this.elemento, addedItems: [lista[i]], removedItems: [lista[antes]] });
  }

  private visitar(i: number): void {
    if (!this.visitadas().has(i)) this.visitadas.update((s) => new Set(s).add(i));
  }

  option(nombre: string, valor?: unknown): unknown {
    if (nombre !== 'selectedIndex') return (this as unknown as Record<string, () => unknown>)[nombre]?.();
    if (arguments.length < 2) return this.elegida();
    this.elegir(valor as number);
    return undefined;
  }
}

export const JicTabPanelModule = [JicTabPanel, JicItem, JicTemplate] as const;
