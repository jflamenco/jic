import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  TemplateRef,
  ViewContainerRef,
  booleanAttribute,
  computed,
  contentChildren,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { leerCampo } from '../datos/consulta';
import { JicDrawer } from '../drawer/drawer';
import { Capa, moverFoco } from '../nucleo/capa';
import { JicIcono } from '../nucleo/icono';
import { Medida, aCss } from '../nucleo/medida';
import { JicTemplate, plantillaPorNombre } from '../nucleo/plantilla';

/** Un ítem tal como llega en `items`. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- como DevExtreme: cualquier objeto con text, icon, items…
export type TreeViewItem = Record<string, any>;

/** El nodo que DevExtreme entrega en los eventos (`event.node.selected`, `node.children`…). */
export interface TreeViewNode {
  key: unknown;
  text: string;
  itemData: TreeViewItem;
  parent: TreeViewNode | null;
  children: TreeViewNode[];
  level: number;
  readonly selected: boolean;
  readonly expanded: boolean;
}

export interface TreeViewItemEvent {
  component: JicTreeView;
  element: HTMLElement;
  itemData: TreeViewItem;
  itemElement: HTMLElement | undefined;
  itemIndex: number;
  node: TreeViewNode;
  event?: Event;
}

/**
 * Árbol con la API de dxTreeView, pensado para el menú lateral: el ítem activo con barra de acento y siempre a la vista,
 * grupos que se recuerdan (`recordar="menu"`), filtro (`searchEnabled`) y teclado de árbol. En riel (panel del drawer
 * cerrado, o `compacto`) quedan los íconos: al pasar o enfocar sale el nombre y, en un grupo, sus opciones al costado.
 */
@Component({
  selector: 'jic-tree-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, JicIcono],
  host: {
    '[class.riel]': 'enRiel()',
    '[style.width]': 'anchoCss()',
    '[style.height]': 'altoCss()',
    '[style.display]': 'visible() ? null : "none"',
  },
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-block-size: 0;
      color: var(--jic-texto);
      font: var(--jic-tam) / 1.43 var(--jic-fuente);
    }
    .buscar {
      margin: 8px 8px 4px;
      padding: 0 var(--jic-relleno-x);
      min-block-size: var(--jic-alto);
      border: 1px solid var(--jic-borde);
      border-radius: var(--jic-radio);
      background: var(--jic-fondo-control);
      color: inherit;
      font: inherit;
    }
    .buscar:focus {
      outline: none;
      border-color: var(--jic-acento);
      box-shadow: 0 0 0 3px var(--jic-foco);
    }
    .arbol {
      flex: 1 1 auto;
      min-block-size: 0;
      overflow: hidden auto;
      padding-block: 4px;
      overscroll-behavior: contain;
    }
    .fila {
      position: relative;
      display: flex;
      align-items: center;
      gap: 10px;
      min-block-size: calc(var(--jic-alto) + 4px);
      margin: 1px 6px;
      padding: 0 8px 0 calc(8px + var(--nivel) * 16px);
      border-radius: var(--jic-radio);
      cursor: pointer;
      user-select: none;
      transition:
        background var(--jic-transicion),
        color var(--jic-transicion);
    }
    .fila:hover {
      background: var(--jic-hover);
    }
    .fila:focus-visible {
      outline: 2px solid var(--jic-foco);
      outline-offset: -2px;
    }
    .fila.deshabilitado {
      opacity: 0.45;
      pointer-events: none;
    }
    .fila.contiene {
      font-weight: 600;
    }
    .fila.elegido {
      background: var(--jic-seleccion);
      color: var(--jic-acento);
      font-weight: 600;
    }
    .fila.elegido::before {
      content: '';
      position: absolute;
      inset: 6px auto 6px -6px;
      inline-size: 3px;
      border-radius: 0 3px 3px 0;
      background: var(--jic-acento);
    }
    .icono {
      flex: none;
      font-size: calc(var(--jic-tam) + 4px);
      color: var(--jic-texto-secundario);
    }
    .fila.elegido .icono,
    .fila.contiene .icono {
      color: var(--jic-acento);
    }
    .texto {
      flex: 1 1 auto;
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .flecha {
      flex: none;
      color: var(--jic-texto-secundario);
      transition: transform var(--jic-transicion);
    }
    .fila[aria-expanded='true'] .flecha {
      transform: rotate(90deg);
    }
    .insignia {
      flex: none;
      min-inline-size: 18px;
      padding: 0 5px;
      border-radius: 9px;
      background: var(--jic-acento);
      color: var(--jic-texto-sobre-acento);
      font-size: var(--jic-tam-chico);
      font-weight: 600;
      line-height: 18px;
      text-align: center;
    }
    .vacio {
      padding: 12px 16px;
      color: var(--jic-texto-secundario);
    }

    /* Riel: sólo íconos, centrados. */
    :host(.riel) .fila {
      justify-content: center;
      block-size: 40px;
      margin: 2px 4px;
      padding: 0;
    }
    :host(.riel) .fila.elegido::before {
      inset-inline-start: -4px;
    }
    :host(.riel) .texto,
    :host(.riel) .flecha {
      display: none;
    }
    :host(.riel) .insignia {
      position: absolute;
      inset: 3px 3px auto auto;
      min-inline-size: 14px;
      line-height: 14px;
      font-size: 10px;
    }

    .flotante {
      position: fixed;
      z-index: calc(var(--jic-capa) + 20);
      min-inline-size: 200px;
      max-block-size: 70vh;
      overflow: auto;
      padding-block: 4px;
      background: var(--jic-fondo);
      color: var(--jic-texto);
      font: var(--jic-tam) / 1.43 var(--jic-fuente);
      border: 1px solid var(--jic-borde);
      border-radius: calc(var(--jic-radio) * 2);
      box-shadow: var(--jic-sombra-flotante);
      animation: jic-flotar var(--jic-transicion);
    }
    .flotante.solo-nombre {
      min-inline-size: 0;
      padding: 4px 10px;
      pointer-events: none;
      white-space: nowrap;
    }
    .flotante .titulo {
      padding: 6px 14px 4px;
      font-size: var(--jic-tam-chico);
      font-weight: 700;
      color: var(--jic-texto-secundario);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .flotante .fila {
      padding-inline: calc(10px + (var(--nivel) - 1) * 16px) 10px;
    }
    @keyframes jic-flotar {
      from {
        opacity: 0;
        transform: translateX(-4px);
      }
    }
  `,
  template: `
    @if (searchEnabled() && !enRiel()) {
      <input
        #buscar
        class="buscar"
        type="search"
        [placeholder]="searchEditorOptions()?.placeholder ?? 'Buscar'"
        [value]="busqueda()"
        (input)="busqueda.set($any($event.target).value)"
        (keydown.arrowdown)="enfocarPrimera($event)"
      />
    }
    <div class="arbol jic-desplazable" role="tree" #arbol (keydown)="teclado($event)">
      @for (n of filas(); track n.key) {
        <ng-container *ngTemplateOutlet="fila; context: { $implicit: n }" />
      } @empty {
        @if (busqueda()) {
          <div class="vacio">{{ noDataText() }}</div>
        }
      }
    </div>

    <ng-template #fila let-n>
      <div
        class="fila"
        role="treeitem"
        [attr.data-clave]="claveTexto(n)"
        [attr.aria-level]="n.level + 1"
        [attr.aria-expanded]="n.children.length && !enRiel() ? n.expanded : null"
        [attr.aria-selected]="n.selected"
        [attr.aria-haspopup]="enRiel() && n.children.length ? 'menu' : null"
        [tabindex]="n.key === enfocable() ? 0 : -1"
        [style.--nivel]="enRiel() ? 0 : n.level"
        [class.elegido]="n.selected"
        [class.contiene]="!n.selected && contieneElegido(n)"
        [class.deshabilitado]="n.itemData.disabled"
        (click)="tocar(n, $event)"
        (dblclick)="dobleClic(n)"
        (pointerenter)="enRiel() && abrirFlotante(n, $event)"
        (pointerleave)="enRiel() && cerrarFlotanteLuego()"
        (focus)="enRiel() && abrirFlotante(n, $event)"
        (blur)="enRiel() && cerrarFlotanteLuego()"
      >
        @if (plantillaItem(); as t) {
          <ng-container *ngTemplateOutlet="t; context: { $implicit: n.itemData, index: n.level }" />
        } @else {
          @if (n.itemData.icon) {
            <jic-icono class="icono" [nombre]="n.itemData.icon" />
          }
          <span class="texto">{{ n.text }}</span>
          @if (n.itemData.badge) {
            <span class="insignia">{{ n.itemData.badge }}</span>
          }
          @if (n.children.length) {
            <jic-icono class="flecha" nombre="chevronright" />
          }
        }
      </div>
    </ng-template>

    <ng-template #capaFlotante>
      @if (enRiel() && flotante(); as f) {
        <div
          class="flotante jic-desplazable"
          [class.solo-nombre]="!f.nodo.children.length"
          [attr.role]="f.nodo.children.length ? 'menu' : 'tooltip'"
          [style.top.px]="f.top"
          [style.left.px]="f.left"
          (pointerenter)="cancelarCierre()"
          (focusin)="cancelarCierre()"
          (pointerleave)="cerrarFlotanteLuego()"
          (keydown)="tecladoFlotante($event)"
        >
          @if (f.nodo.children.length) {
            <div class="titulo">{{ f.nodo.text }}</div>
            @for (h of descendientesVisibles(f.nodo); track h.key) {
              <ng-container *ngTemplateOutlet="filaFlotante; context: { $implicit: h }" />
            }
          } @else {
            {{ f.nodo.text }}
          }
        </div>
      }
    </ng-template>

    <ng-template #filaFlotante let-n>
      <div
        class="fila"
        role="menuitem"
        tabindex="-1"
        [style.--nivel]="n.level"
        [class.elegido]="n.selected"
        [class.contiene]="!n.selected && contieneElegido(n)"
        [class.deshabilitado]="n.itemData.disabled"
        (click)="tocarEnFlotante(n, $event)"
      >
        @if (n.itemData.icon) {
          <jic-icono class="icono" [nombre]="n.itemData.icon" />
        }
        <span class="texto">{{ n.text }}</span>
        @if (n.itemData.badge) {
          <span class="insignia">{{ n.itemData.badge }}</span>
        }
      </div>
    </ng-template>
  `,
})
export class JicTreeView {
  readonly items = input<TreeViewItem[] | null | undefined>();
  readonly keyExpr = input<string>('id');
  readonly displayExpr = input<string | ((item: TreeViewItem) => string)>('text');
  readonly itemsExpr = input<string>('items');
  readonly selectionMode = input<'single' | 'multiple' | 'none' | (string & {})>('multiple');
  readonly selectByClick = input(false, { transform: booleanAttribute });
  readonly expandEvent = input<'click' | 'dblclick' | (string & {})>('dblclick');
  readonly focusStateEnabled = input(true);
  readonly searchEnabled = input(false, { transform: booleanAttribute });
  readonly searchValue = input('');
  readonly searchExpr = input<string | string[] | undefined>();
  readonly searchMode = input<'contains' | 'startswith' | 'equals'>('contains');
  readonly searchEditorOptions = input<{ placeholder?: string } | undefined>();
  readonly noDataText = input('Sin resultados');
  readonly itemTemplate = input<string | TemplateRef<unknown> | undefined>('item');
  readonly width = input<Medida>();
  readonly height = input<Medida>();
  readonly visible = input(true);
  /** Riel a mano; sin fijarlo, el árbol va en riel cuando su `jic-drawer` está cerrado en minSize. */
  readonly compacto = input<boolean | undefined>();
  /** Nombre con que se guardan en el navegador los grupos abiertos, para encontrarlos igual al volver. */
  readonly recordar = input<string | undefined>();
  readonly onItemClick = output<TreeViewItemEvent>();
  readonly onItemExpanded = output<TreeViewItemEvent>();
  readonly onItemCollapsed = output<TreeViewItemEvent>();
  readonly onItemSelectionChanged = output<TreeViewItemEvent>();
  readonly onSelectionChanged = output<{ component: JicTreeView; element: HTMLElement }>();

  private readonly elemento: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly drawer = inject(JicDrawer, { optional: true });
  private readonly plantillas = contentChildren(JicTemplate);
  protected readonly plantillaItem = computed(() => plantillaPorNombre(this.plantillas(), this.itemTemplate()));
  private readonly arbol = viewChild.required<ElementRef<HTMLElement>>('arbol');
  private readonly buscar = viewChild<ElementRef<HTMLInputElement>>('buscar');
  private readonly plantillaFlotante = viewChild.required<TemplateRef<unknown>>('capaFlotante');
  protected readonly anchoCss = computed(() => aCss(this.width()));
  protected readonly altoCss = computed(() => aCss(this.height()));
  protected readonly enRiel = computed(() => this.compacto() ?? this.drawer?.enRiel() ?? false);
  protected readonly busqueda = linkedSignal(() => this.searchValue());

  /** Árbol de nodos, rehecho sólo cuando cambian los ítems. */
  private readonly raices = computed(() => {
    const armar = (items: TreeViewItem[], padre: TreeViewNode | null, nivel: number): TreeViewNode[] =>
      items
        .filter((i) => i && i['visible'] !== false)
        .map((itemData) => {
          const yo = this;
          const nodo: TreeViewNode = {
            key: leerCampo(itemData, this.keyExpr()),
            text: this.textoDe(itemData),
            itemData,
            parent: padre,
            children: [],
            level: nivel,
            get selected() {
              return yo.elegidos().has(this.key);
            },
            get expanded() {
              return yo.abiertos().has(this.key);
            },
          };
          nodo.children = armar((leerCampo(itemData, this.itemsExpr()) as TreeViewItem[] | undefined) ?? [], nodo, nivel + 1);
          return nodo;
        });
    return armar(this.items() ?? [], null, 0);
  });
  private readonly porClave = computed(() => {
    const m = new Map<unknown, TreeViewNode>();
    const recorrer = (ns: TreeViewNode[]) => ns.forEach((n) => (m.set(n.key, n), recorrer(n.children)));
    recorrer(this.raices());
    return m;
  });
  private readonly abiertos = linkedSignal<Set<unknown>>(() => {
    const guardados = this.leerRecordados();
    return new Set(guardados ?? [...this.porClave().values()].filter((n) => n.itemData['expanded']).map((n) => n.key));
  });
  private readonly elegidos = linkedSignal<Set<unknown>>(
    () => new Set([...this.porClave().values()].filter((n) => n.itemData['selected']).map((n) => n.key)),
  );
  /** Las filas a la vista: las raíces en riel; con búsqueda, las que coinciden y sus padres; si no, según lo abierto. */
  protected readonly filas = computed(() => {
    if (this.enRiel()) return this.raices();
    const filtro = this.busqueda().trim().toLocaleLowerCase();
    const salida: TreeViewNode[] = [];
    const coincide = (n: TreeViewNode): boolean => this.coincide(n, filtro) || n.children.some(coincide);
    const recorrer = (ns: TreeViewNode[]) => {
      for (const n of ns) {
        if (filtro ? !coincide(n) : false) continue;
        salida.push(n);
        if (filtro || this.abiertos().has(n.key)) recorrer(n.children);
      }
    };
    recorrer(this.raices());
    return salida;
  });
  protected readonly enfocable = computed(() => {
    const filas = this.filas();
    return (filas.find((n) => this.elegidos().has(n.key)) ?? filas.find((n) => this.contieneElegido(n)) ?? filas[0])?.key;
  });

  protected readonly flotante = signal<{ nodo: TreeViewNode; top: number; left: number } | null>(null);
  private readonly capa = new Capa(inject(ViewContainerRef), () => this.plantillaFlotante());
  private cierre = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.cierre);
      this.capa.destruir();
    });
  }

  get instance(): this {
    return this;
  }

  // ---------- API de dxTreeView ----------
  expandItem(clave: unknown): Promise<void> {
    const n = this.porClave().get(clave);
    if (n)
      this.cambiarAbiertos((s) =>
        this.ancestros(n)
          .concat(n.children.length ? [n] : [])
          .forEach((a) => s.add(a.key)),
      );
    return Promise.resolve();
  }

  collapseItem(clave: unknown): Promise<void> {
    this.cambiarAbiertos((s) => s.delete(clave));
    return Promise.resolve();
  }

  expandAll(): void {
    this.cambiarAbiertos((s) => this.porClave().forEach((n) => n.children.length && s.add(n.key)));
  }

  collapseAll(): void {
    this.cambiarAbiertos((s) => s.clear());
  }

  selectItem(clave: unknown): boolean {
    const n = this.porClave().get(clave);
    if (!n || this.selectionMode() === 'none') return false;
    if (this.elegidos().has(clave) && this.elegidos().size === 1) return true;
    this.elegidos.update((s) => new Set(this.selectionMode() === 'single' ? [clave] : [...s, clave]));
    this.avisarSeleccion(n);
    this.scrollToItem(clave);
    return true;
  }

  unselectItem(clave: unknown): boolean {
    const n = this.porClave().get(clave);
    if (!n || !this.elegidos().has(clave)) return false;
    this.elegidos.update((s) => new Set([...s].filter((k) => k !== clave)));
    this.avisarSeleccion(n);
    return true;
  }

  unselectAll(): void {
    this.elegidos.set(new Set());
  }

  getSelectedNodes(): TreeViewNode[] {
    return [...this.elegidos()].map((k) => this.porClave().get(k)).filter((n): n is TreeViewNode => !!n);
  }

  getSelectedNodeKeys(): unknown[] {
    return [...this.elegidos()];
  }

  getNodes(): TreeViewNode[] {
    return this.raices();
  }

  /** Abre sus grupos y lo desplaza lo mínimo para que se vea. */
  scrollToItem(clave: unknown): Promise<void> {
    const n = this.porClave().get(clave);
    if (!n) return Promise.resolve();
    if (!this.enRiel()) this.cambiarAbiertos((s) => this.ancestros(n).forEach((a) => s.add(a.key)));
    return new Promise((listo) =>
      requestAnimationFrame(() => {
        const objetivo = this.enRiel() ? (this.ancestros(n)[0] ?? n) : n;
        this.filaDe(objetivo)?.scrollIntoView?.({ block: 'nearest' });
        listo();
      }),
    );
  }

  // ---------- Plantilla ----------
  protected claveTexto(n: TreeViewNode): string {
    return String(n.key);
  }

  protected contieneElegido(n: TreeViewNode): boolean {
    if (!n.children.length || !this.elegidos().size) return false;
    return this.getSelectedNodes().some((s) => this.ancestros(s).includes(n));
  }

  protected descendientesVisibles(n: TreeViewNode): TreeViewNode[] {
    return n.children.flatMap((h) => [h, ...(h.children.length ? this.descendientesVisibles(h) : [])]);
  }

  protected tocar(n: TreeViewNode, event: Event): void {
    if (this.enRiel() && n.children.length) {
      this.abrirFlotante(n, event, true);
      return;
    }
    this.emitir(this.onItemClick, n, event);
    if (this.selectByClick() && !n.children.length) this.selectItem(n.key);
    if (n.children.length && this.expandEvent() === 'click') this.alternar(n, event);
  }

  protected dobleClic(n: TreeViewNode): void {
    if (n.children.length && this.expandEvent() !== 'click' && !this.enRiel()) this.alternar(n);
  }

  protected teclado(e: KeyboardEvent): void {
    const actual = (e.target as HTMLElement).closest<HTMLElement>('[role="treeitem"]');
    const n = actual && this.filas().find((f) => this.claveTexto(f) === actual.dataset['clave']);
    if (!n) return;
    const filas = Array.from(this.arbol().nativeElement.querySelectorAll<HTMLElement>('[role="treeitem"]'));
    let destino: HTMLElement | undefined;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (this.enRiel() && n.children.length) this.abrirFlotante(n, e, true);
      else this.tocar(n, e);
      return;
    }
    if (e.key === 'ArrowRight' && n.children.length) {
      if (this.enRiel()) return void (e.preventDefault(), this.abrirFlotante(n, e, true));
      if (!n.expanded) return void (e.preventDefault(), this.alternar(n, e));
      destino = this.filaDe(n.children[0]);
    } else if (e.key === 'ArrowLeft' && !this.enRiel()) {
      if (n.expanded && n.children.length) return void (e.preventDefault(), this.alternar(n, e));
      destino = n.parent ? this.filaDe(n.parent) : undefined;
    } else {
      destino = moverFoco(filas, e.key, ['ArrowUp', 'ArrowDown']);
    }
    if (!destino) return;
    e.preventDefault();
    destino.focus();
  }

  /** Como `focus()` de DevExtreme: al buscador si lo hay a la vista; si no, a la fila activa. */
  focus(): void {
    const destino = this.buscar()?.nativeElement ?? this.arbol().nativeElement.querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]');
    destino?.focus();
  }

  protected enfocarPrimera(e: Event): void {
    e.preventDefault();
    this.arbol().nativeElement.querySelector<HTMLElement>('[role="treeitem"]')?.focus();
  }

  // ---------- Riel: nombre y opciones al costado ----------
  protected abrirFlotante(n: TreeViewNode, event: Event, enfocar = false): void {
    this.cancelarCierre();
    const fila = (event.currentTarget as HTMLElement | null)?.closest?.('.fila') ?? this.filaDe(n);
    if (!fila) return;
    const r = fila.getBoundingClientRect();
    const alto = Math.min(window.innerHeight * 0.7, 40 + this.descendientesVisibles(n).length * 36);
    this.flotante.set({ nodo: n, left: r.right + 8, top: Math.max(8, Math.min(r.top, window.innerHeight - alto - 8)) });
    this.capa.mostrar();
    if (enfocar) requestAnimationFrame(() => this.capa.nodos()[0]?.querySelector<HTMLElement>('[role="menuitem"]')?.focus());
  }

  protected cerrarFlotanteLuego(): void {
    clearTimeout(this.cierre);
    this.cierre = window.setTimeout(() => this.flotante.set(null), 180);
  }

  protected cancelarCierre(): void {
    clearTimeout(this.cierre);
  }

  protected tocarEnFlotante(n: TreeViewNode, event: Event): void {
    if (n.children.length) return;
    this.flotante.set(null);
    this.emitir(this.onItemClick, n, event);
    if (this.selectByClick()) this.selectItem(n.key);
  }

  protected tecladoFlotante(e: KeyboardEvent): void {
    const panel = this.capa.nodos()[0];
    const origen = this.flotante()?.nodo;
    if (e.key === 'Escape' || e.key === 'ArrowLeft') {
      e.preventDefault();
      this.flotante.set(null);
      if (origen) this.filaDe(origen)?.focus();
      return;
    }
    const opciones = Array.from(panel?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    if (e.key === 'Enter') return void (document.activeElement as HTMLElement | null)?.click();
    const destino = moverFoco(opciones, e.key, ['ArrowUp', 'ArrowDown']);
    if (!destino) return;
    e.preventDefault();
    destino.focus();
  }

  // ---------- Interno ----------
  private alternar(n: TreeViewNode, event?: Event): void {
    const abrir = !n.expanded;
    this.cambiarAbiertos((s) => (abrir ? s.add(n.key) : s.delete(n.key)));
    this.emitir(abrir ? this.onItemExpanded : this.onItemCollapsed, n, event);
  }

  private cambiarAbiertos(cambio: (s: Set<unknown>) => unknown): void {
    const s = new Set(untracked(this.abiertos));
    cambio(s);
    this.abiertos.set(s);
    const clave = this.recordar();
    if (clave) localStorage.setItem(`jic-tree-view:${clave}`, JSON.stringify([...s]));
  }

  private leerRecordados(): unknown[] | null {
    const clave = this.recordar();
    if (!clave) return null;
    try {
      const v = JSON.parse(localStorage.getItem(`jic-tree-view:${clave}`) ?? 'null');
      return Array.isArray(v) ? v : null;
    } catch {
      return null;
    }
  }

  private ancestros(n: TreeViewNode): TreeViewNode[] {
    const salida: TreeViewNode[] = [];
    for (let p = n.parent; p; p = p.parent) salida.unshift(p);
    return salida;
  }

  private filaDe(n: TreeViewNode): HTMLElement | undefined {
    return (
      this.arbol().nativeElement.querySelector<HTMLElement>(`[data-clave="${this.claveTexto(n).replace(/["\\]/g, '\\$&')}"]`) ?? undefined
    );
  }

  private textoDe(item: TreeViewItem): string {
    const d = this.displayExpr();
    const v = typeof d === 'function' ? d(item) : leerCampo(item, d);
    return v == null ? '' : String(v);
  }

  private coincide(n: TreeViewNode, filtro: string): boolean {
    if (!filtro) return true;
    const campos = this.searchExpr() ?? (typeof this.displayExpr() === 'string' ? (this.displayExpr() as string) : null);
    const textos = campos ? [campos].flat().map((c) => String(leerCampo(n.itemData, c) ?? '')) : [n.text];
    return textos.some((t) => {
      const v = t.toLocaleLowerCase();
      return this.searchMode() === 'equals' ? v === filtro : this.searchMode() === 'startswith' ? v.startsWith(filtro) : v.includes(filtro);
    });
  }

  private avisarSeleccion(n: TreeViewNode): void {
    this.emitir(this.onItemSelectionChanged, n);
    this.onSelectionChanged.emit({ component: this, element: this.elemento });
  }

  private emitir(salida: { emit(e: TreeViewItemEvent): void }, n: TreeViewNode, event?: Event): void {
    salida.emit({
      component: this,
      element: this.elemento,
      itemData: n.itemData,
      itemElement: this.filaDe(n),
      itemIndex: (n.parent?.children ?? this.raices()).indexOf(n),
      node: n,
      event,
    });
  }
}

export const JicTreeViewModule = [JicTreeView, JicTemplate] as const;
