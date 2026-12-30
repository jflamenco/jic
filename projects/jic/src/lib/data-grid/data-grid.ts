import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  TemplateRef,
  afterRenderEffect,
  booleanAttribute,
  computed,
  contentChild,
  contentChildren,
  effect,
  inject,
  input,
  linkedSignal,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { JicButton } from '../button/button';
import { leerCampo } from '../datos/consulta';
import { DataSource, aDataSource } from '../datos/data-source';
import { JIC_CONFIG } from '../nucleo/apariencia';
import { Desplegable, ESTILOS_DESPLEGABLE } from '../nucleo/desplegable';
import { JicIcono } from '../nucleo/icono';
import { ItemDeBarra, JicItem } from '../nucleo/item';
import { Medida, aCss, aplicarAtributos } from '../nucleo/medida';
import { JicTemplate, plantillaPorNombre } from '../nucleo/plantilla';
import { JicToolbar } from '../toolbar/toolbar';
import { JicTextBox } from '../text-box/text-box';
import { JicNumberBox } from '../number-box/number-box';
import { JicDateBox } from '../date-box/date-box';
import { JicSelectBox } from '../select-box/select-box';
import { JicDropDownButton } from '../drop-down-button/drop-down-button';
import { JicAlCrear } from './al-crear';
import { confirm } from '../dialog/dialog';
import { JicPopup, JicPopupToolbarItem } from '../popup/popup';
import { JicForm } from '../form/form';
import { JicFormLabel } from '../form/opciones';
import { ItemDeForm, itemDeObjeto } from '../nucleo/item';
import { JicWidget } from '../toolbar/widget';
import { ItemDeMenu, JicContextMenu } from '../context-menu/context-menu';
import { JicValidationRule } from '../validacion/validator';
import {
  CambioDeGrilla,
  EdicionDeGrilla,
  EditCancelingEvent,
  EditingStartEvent,
  InitNewRowEvent,
  RowInsertedEvent,
  RowInsertingEvent,
  RowRemovedEvent,
  RowRemovingEvent,
  RowUpdatedEvent,
  RowUpdatingEvent,
  SavedEvent,
  SavingEvent,
  aplicarEn,
} from './edicion';
import {
  BotonDeColumna,
  Columna,
  FilaVisible,
  JicColumn,
  JicColumnButton,
  JicLookup,
  columnaDesdeDirectiva,
  normalizar,
  textoDe,
  valorDe,
} from './columna';
import {
  FiltroDeFila,
  Grupo,
  OperacionDeFiltro,
  Renglon,
  TipoDeFiltro,
  agrupar,
  aplanar,
  aplanarArbol,
  calcularTotal,
  columnasDeGrupo,
  filtrar,
  operacionPorDefecto,
  operacionesDe,
  ordenar,
  textoDeTotal,
  tipoDeFiltro,
} from './motor';
import {
  JicGridColumnChooser,
  JicGridExport,
  JicGridGroupPanel,
  JicGridGrouping,
  JicGridHeaderFilter,
  JicGridFilterRow,
  JicGridColumnFixing,
  JicGridEditing,
  JicGridEditPopup,
  JicGridEditForm,
  JicGridLoadPanel,
  JicGridMasterDetail,
  JicGridPager,
  JicGridPaging,
  JicGridScrolling,
  JicGridSearchPanel,
  JicGridSearch,
  JicGridSelection,
  JicGridSorting,
  JicGridSummary,
  JicGridToolbar,
  JicGroupItem,
  JicTotalItem,
  OpcionesDeEdicion,
  Total,
  edicionDeObjeto,
  leerTotal,
} from './opciones';

/* eslint-disable @typescript-eslint/no-explicit-any -- como DevExtreme: filas, claves y eventos sin tipo. */

/** Una columna tal como se pinta: las de datos y las propias de la grilla (selección, comandos, detalle oculto). */
interface Pintada {
  tipo: 'dato' | 'seleccion' | 'comandos' | 'adaptable' | 'maestro';
  col?: Columna;
  clave: string;
  /** Ancho CSS (px o calc); sin él, el navegador reparte. */
  ancho: string | null;
  minimo: number | null;
  /** Con maxWidth y mientras su contenido quepa: en una línea, del ancho de lo que tiene. */
  natural?: boolean;
  fija: 'left' | 'right' | null;
}

export interface DataGridEvent {
  component: JicDataGrid;
  element: HTMLElement;
}
export interface DataGridRowClickEvent extends DataGridEvent {
  data: any;
  key: any;
  rowIndex: number;
  rowType: 'data' | 'group';
  values: any[];
  isSelected: boolean;
  column?: Columna;
  columnIndex?: number;
  event: Event;
  groupIndex?: number;
}
export interface DataGridCellClickEvent extends DataGridEvent {
  data: any;
  key: any;
  value: any;
  displayValue: any;
  text: string;
  column: Columna;
  columnIndex: number;
  rowIndex: number;
  rowType: 'data' | 'group';
  event: Event;
}
export interface DataGridFocusedRowChangedEvent extends DataGridEvent {
  row: FilaVisible | undefined;
  rowIndex: number;
  rowElement: HTMLElement | undefined;
}
export interface DataGridSelectionChangedEvent extends DataGridEvent {
  selectedRowKeys: any[];
  selectedRowsData: any[];
  currentSelectedRowKeys: any[];
  currentDeselectedRowKeys: any[];
}
export interface DataGridRowPreparedEvent extends DataGridEvent {
  rowType: 'data' | 'group' | 'header' | 'totalFooter';
  rowElement: HTMLElement;
  data: any;
  key: any;
  rowIndex: number;
  values: any[];
  isSelected?: boolean;
}
export interface DataGridCellPreparedEvent extends DataGridEvent {
  rowType: 'data';
  cellElement: HTMLElement;
  column: Columna;
  columnIndex: number;
  data: any;
  key: any;
  rowIndex: number;
  value: any;
  displayValue: any;
  text: string;
}
export interface DataGridEditorPreparingEvent extends DataGridEvent {
  parentType: 'dataRow' | 'filterRow' | 'searchPanel' | 'headerRow';
  dataField?: string;
  editorName: string;
  editorOptions: any;
  value: any;
  setValue: (v: any) => void;
  row?: FilaVisible;
  column?: Columna;
  readOnly: boolean;
  cancel: boolean;
}

export interface DataGridContextMenuPreparingEvent extends DataGridEvent {
  /** Las opciones del menú: se pueden quitar, cambiar o agregar; vacío o undefined no abre nada. */
  items?: ItemDeMenu[];
  target: 'header' | 'content' | 'footer' | 'headerPanel';
  targetElement: HTMLElement;
  row?: FilaVisible;
  rowIndex?: number;
  column?: Columna;
  columnIndex?: number;
  event: MouseEvent;
}

export interface DataGridExportingEvent extends DataGridEvent {
  format: string;
  selectedRowsOnly: boolean;
  cancel: boolean;
  fileName?: string;
}

const NIVELES_DE_GRUPO = 6;

/**
 * `jic-data-grid`: la grilla de consulta con la API de dxDataGrid. Lo que en DevExtreme gasta pantalla está resuelto:
 * - agrupar no agrega columnas de sangría: la fila de grupo cruza todo el ancho y sangra sólo su texto, y sus totales van en la misma
 *   línea, bajo su columna;
 * - la columna de comandos mide exactamente sus botones, va primera y fija al desplazar, y desde el tercer comando los demás van a un ⋮.
 */
@Component({
  selector: 'jic-data-grid, jic-tree-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    JicButton,
    JicIcono,
    JicToolbar,
    JicAlCrear,
    JicTextBox,
    JicNumberBox,
    JicDateBox,
    JicSelectBox,
    JicDropDownButton,
    JicWidget,
    JicPopup,
    JicPopupToolbarItem,
    JicForm,
    JicContextMenu,
  ],
  host: {
    '[class.bordes]': 'showBorders()',
    '[class.lineas-fila]': 'showRowLines()',
    '[class.lineas-columna]': 'showColumnLines()',
    '[class.alternar]': 'rowAlternationEnabled()',
    '[class.resaltar]': 'hoverStateEnabled()',
    '[class.envolver]': 'wordWrapEnabled()',
    '[class.deshabilitado]': 'disabled()',
    '[style.height]': 'altoCss()',
    '[style.width]': 'anchoCss()',
    '[style.display]': 'visible() ? null : "none"',
  },
  styleUrls: ['./data-grid.css'],
  styles: [ESTILOS_DESPLEGABLE],
  templateUrl: './data-grid.html',
})
export class JicDataGrid {
  // ---------- Opciones de dxDataGrid ----------
  readonly dataSource = input<any>();
  readonly keyExpr = input<string | string[] | undefined>();
  readonly columns = input<(string | Record<string, any>)[] | undefined>();
  readonly height = input<Medida>();
  readonly width = input<Medida>();
  readonly visible = input(true);
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly showBorders = input(false, { transform: booleanAttribute });
  readonly showRowLines = input(true);
  readonly showColumnLines = input(false);
  readonly showColumnHeaders = input(true);
  readonly rowAlternationEnabled = input(false, { transform: booleanAttribute });
  readonly hoverStateEnabled = input(false, { transform: booleanAttribute });
  /** Aceptado: JIC no oscurece la fila al presionarla. */
  readonly activeStateEnabled = input(false, { transform: booleanAttribute });
  readonly columnAutoWidth = input(false, { transform: booleanAttribute });
  readonly columnMinWidth = input<number | undefined>();
  readonly allowColumnResizing = input(false, { transform: booleanAttribute });
  readonly allowColumnReordering = input(false, { transform: booleanAttribute });
  readonly wordWrapEnabled = input(false, { transform: booleanAttribute });
  readonly columnHidingEnabled = input(false, { transform: booleanAttribute });
  readonly noDataText = input('Sin datos');
  readonly focusedRowEnabled = input(false, { transform: booleanAttribute });
  readonly focusedRowKey = model<any>();
  readonly focusedRowIndex = model<number>(-1);
  readonly autoNavigateToFocusedRow = input(true);
  // `any`, como DevExtreme: HSCloud la enlaza a `number[]`, `string[]` o `null`.
  readonly selectedRowKeys = model<any>([]);
  readonly filterValue = input<unknown>();
  readonly remoteOperations = input<boolean | Record<string, boolean> | 'auto'>('auto');
  readonly repaintChangesOnly = input(false);
  readonly errorRowEnabled = input(true);
  readonly cacheEnabled = input(true);
  readonly scrolling = input<{ mode?: string } | undefined>();
  readonly elementAttr = input<any>();

  readonly onRowClick = output<DataGridRowClickEvent>();
  readonly onRowDblClick = output<DataGridRowClickEvent>();
  readonly onCellClick = output<DataGridCellClickEvent>();
  readonly onCellDblClick = output<DataGridCellClickEvent>();
  readonly onFocusedRowChanged = output<DataGridFocusedRowChangedEvent>();
  readonly onFocusedRowChanging = output<DataGridFocusedRowChangedEvent & { cancel: boolean }>();
  readonly onSelectionChanged = output<DataGridSelectionChangedEvent>();
  readonly onRowPrepared = output<DataGridRowPreparedEvent>();
  readonly onCellPrepared = output<DataGridCellPreparedEvent>();
  readonly onContentReady = output<DataGridEvent>();
  readonly onInitialized = output<DataGridEvent>();
  readonly onExporting = output<DataGridExportingEvent>();
  readonly onKeyDown = output<DataGridEvent & { event: KeyboardEvent; handled: boolean }>();
  readonly onOptionChanged = output<DataGridEvent & { name: string; fullName: string; value: unknown }>();
  readonly onInitNewRow = output<InitNewRowEvent>();
  readonly onRowInserting = output<RowInsertingEvent>();
  readonly onRowInserted = output<RowInsertedEvent>();
  readonly onRowUpdating = output<RowUpdatingEvent>();
  readonly onRowUpdated = output<RowUpdatedEvent>();
  readonly onRowRemoving = output<RowRemovingEvent>();
  readonly onRowRemoved = output<RowRemovedEvent>();
  readonly onSaving = output<SavingEvent>();
  readonly onSaved = output<SavedEvent>();
  readonly onEditingStart = output<EditingStartEvent>();
  readonly onEditCanceling = output<EditCancelingEvent>();
  readonly onEditCanceled = output<DataGridEvent & { changes: CambioDeGrilla[] }>();
  readonly onEditorPreparing = output<DataGridEditorPreparingEvent>();
  readonly onContextMenuPreparing = output<DataGridContextMenuPreparingEvent>();

  // ---------- Hijos ----------
  private readonly directivasColumna = contentChildren(JicColumn);
  private readonly plantillas = contentChildren(JicTemplate);
  protected readonly scrollingOpc = contentChild(JicGridScrolling);
  protected readonly chooserOpc = contentChild(JicGridColumnChooser);
  protected readonly searchOpc = contentChild(JicGridSearchPanel);
  protected readonly exportOpc = contentChild(JicGridExport);
  protected readonly headerFilterOpc = contentChild(JicGridHeaderFilter);
  protected readonly filterRowOpc = contentChild(JicGridFilterRow);
  private readonly editingHijo = contentChild(JicGridEditing);
  /** `[editing]="{ mode, allowUpdating… }"`, como DevExtreme; un `<jico-editing>` adentro gana. */
  readonly editing = input<Partial<Record<keyof OpcionesDeEdicion, unknown>>>();
  protected readonly editingOpc = computed<OpcionesDeEdicion | undefined>(() => {
    const o = this.editing();
    return this.editingHijo() ?? (o ? edicionDeObjeto(o) : undefined);
  });
  protected readonly fixingOpc = contentChild(JicGridColumnFixing);
  protected readonly sortingOpc = contentChild(JicGridSorting);
  protected readonly groupingOpc = contentChild(JicGridGrouping);
  protected readonly groupPanelOpc = contentChild(JicGridGroupPanel);
  protected readonly toolbarOpc = contentChild(JicGridToolbar);
  protected readonly loadPanelOpc = contentChild(JicGridLoadPanel);
  protected readonly pagingOpc = contentChild(JicGridPaging);
  protected readonly pagerOpc = contentChild(JicGridPager);
  protected readonly selectionOpc = contentChild(JicGridSelection);
  protected readonly summaryOpc = contentChild(JicGridSummary);

  private readonly elemento: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  // ---------- Edición ----------
  protected readonly edicion = new EdicionDeGrilla({
    component: this,
    element: this.elemento,
    opciones: () => this.editingOpc(),
    columnas: () => this.columnas(),
    columnasVisibles: () => this.columnasDeCelda().map((p) => p.col!),
    original: (clave) => this.datos().find((d) => igual(this.claveDe(d), clave)),
    claveDe: (d) => this.claveDe(d),
    insertar: async (d) => {
      const f = this.dataSource();
      if (Array.isArray(f)) f.push(d);
      else await this.fuente?.store().insert(d);
    },
    actualizar: async (clave, cambios, dato) => {
      const f = this.dataSource();
      if (Array.isArray(f)) aplicarEn(dato, cambios);
      else await this.fuente?.store().update(clave, cambios);
    },
    quitar: async (clave, dato) => {
      const f = this.dataSource();
      if (Array.isArray(f)) f.splice(f.indexOf(dato), 1);
      else await this.fuente?.store().remove(clave);
    },
    recargar: () => (Array.isArray(this.dataSource()) ? this.cargarDe(this.dataSource()) : this.refresh()),
    confirmar: (texto) => confirm(texto, 'Eliminar'),
    avisar: {
      initNewRow: (e) => this.onInitNewRow.emit(e),
      rowInserting: (e) => this.onRowInserting.emit(e),
      rowInserted: (e) => this.onRowInserted.emit(e),
      rowUpdating: (e) => this.onRowUpdating.emit(e),
      rowUpdated: (e) => this.onRowUpdated.emit(e),
      rowRemoving: (e) => this.onRowRemoving.emit(e),
      rowRemoved: (e) => this.onRowRemoved.emit(e),
      saving: (e) => this.onSaving.emit(e),
      saved: (e) => this.onSaved.emit(e),
      editingStart: (e) => this.onEditingStart.emit(e),
      editCanceling: (e) => this.onEditCanceling.emit(e),
      editCanceled: (e) => this.onEditCanceled.emit(e),
    },
  });
  private readonly formEdicion = viewChild<JicForm>('formEdicion');
  /** Lo que DevExtreme arma una vez por editor (onEditorPreparing incluido); se olvida al terminar de editar. */
  private readonly basesDeEditor = new Map<string, Record<string, any>>();

  protected tipoEditor(col: Columna): string {
    return ({ lookup: 'dxSelectBox', booleano: 'dxCheckBox', numero: 'dxNumberBox', fecha: 'dxDateBox', texto: 'dxTextBox' } as const)[
      this.tipoFiltro(col)
    ];
  }

  private opcionesPorTipo(col: Columna, tipo: string): Record<string, any> {
    const formato = typeof col.format === 'string' ? col.format : undefined;
    if (tipo === 'dxSelectBox') {
      const l = col.lookup!;
      return { dataSource: l.dataSource, valueExpr: l.valueExpr, displayExpr: l.displayExpr, searchEnabled: true };
    }
    if (tipo === 'dxNumberBox') return formato ? { format: formato } : {};
    if (tipo === 'dxDateBox')
      return { type: col.dataType === 'datetime' ? 'datetime' : 'date', ...(formato ? { displayFormat: formato } : {}) };
    return {};
  }

  /** Las opciones del editor de una celda: lo de la columna, `onEditorPreparing` y el valor y error de ahora. */
  protected opcionesEditor(col: Columna, r: Renglon & { tipo: 'dato' }, i: number): Record<string, any> {
    const k = `${String(r.clave)}|${col.clave}`;
    let base = this.basesDeEditor.get(k);
    if (!base) {
      base = this.prepararEditor(col, r, i);
      this.basesDeEditor.set(k, base);
    }
    const error = this.edicion.error(r.clave, col);
    return { ...base, value: this.edicion.valor(r.clave, col) ?? null, isValid: !error, hint: error ?? base['hint'] };
  }

  private prepararEditor(col: Columna, r: Renglon & { tipo: 'dato' }, i: number): Record<string, any> {
    const tipo = this.tipoEditor(col);
    const propias = col.editorOptions ?? {};
    const fijar = (v: any) => {
      if (!Object.is(v, this.edicion.valor(r.clave, col))) void this.edicion.fijar(r.clave, col, v);
    };
    const e: DataGridEditorPreparingEvent = {
      component: this,
      element: this.elemento,
      parentType: 'dataRow',
      dataField: col.dataField,
      editorName: tipo,
      editorOptions: {
        width: '100%',
        ...this.opcionesPorTipo(col, tipo),
        ...propias,
        onValueChanged: (ev: any) => {
          propias.onValueChanged?.(ev);
          fijar(ev.value);
        },
      },
      value: this.edicion.valor(r.clave, col),
      setValue: fijar,
      row: this.filaVisible(r, i, this.getVisibleColumns()),
      column: col,
      readOnly: false,
      cancel: false,
    };
    this.onEditorPreparing.emit(e);
    return { ...e.editorOptions, readOnly: e.readOnly || e.editorOptions.readOnly, editorName: e.editorName };
  }

  /** El editor que recibe el foco: el de la celda en modo cell/batch; en modo row, el de la primera columna editable. */
  protected enfocarEditor(clave: any, col: Columna): boolean {
    if (this.edicion.porCelda()) return true;
    return this.columnasDeCelda().find((p) => this.edicion.editable(p.col!, clave))?.col === col;
  }

  protected contextoEdicion(col: Columna, r: Renglon & { tipo: 'dato' }, i: number): any {
    const ctx = this.contextoCelda(col, r, i);
    ctx.$implicit.setValue = (v: any) => void this.edicion.fijar(r.clave, col, v);
    ctx.$implicit.value = this.edicion.valor(r.clave, col);
    return ctx;
  }

  /** Enter guarda (o sale de la celda), Escape cancela, Tab pasa a la siguiente celda editable. */
  protected teclaEnEdicion(event: KeyboardEvent): void {
    if (event.defaultPrevented) return;
    const e = this.edicion;
    if (event.key === 'Enter') {
      event.preventDefault();
      this.trasConfirmar(() => (e.porCelda() ? e.cerrarCelda() : this.saveEditData()));
    } else if (event.key === 'Escape') {
      event.preventDefault();
      if (e.modo() === 'batch') e.celda.set(null);
      else e.cancelar();
    } else if (event.key === 'Tab' && e.porCelda()) {
      event.preventDefault();
      this.trasConfirmar(() => e.moverCelda(!event.shiftKey));
    }
  }

  /**
   * Guardar o salir de la celda con lo que el usuario tecleó: el editor lo confirma al perder el foco y avisa
   * onValueChanged en la detección de cambios, así que se le quita el foco y se sigue en la vuelta siguiente.
   */
  private trasConfirmar(seguir: () => Promise<unknown>): void {
    const enfocado = document.activeElement as HTMLElement | null;
    if (enfocado && this.elemento.querySelector('td.editando')?.contains(enfocado)) enfocado.blur();
    setTimeout(() => void seguir());
  }

  /** Los ítems del formulario de los modos popup y form: los de `<jico-form>` o, sin ellos, las columnas con campo. */
  protected readonly itemsDeFormulario = computed<ItemDeForm[]>(() => {
    const propios = this.editingOpc()?.form()?.items() ?? [];
    const columnas = this.columnas().filter((c) => c.dataField && !c.type);
    const deColumna = (col: Columna, extra: Record<string, any> = {}) => {
      const tipo = this.tipoEditor(col);
      return {
        dataField: col.dataField,
        editorType: tipo,
        label: { text: col.caption },
        validationRules: col.validationRules,
        ...col.formItem,
        ...extra,
        editorOptions: { ...this.opcionesPorTipo(col, tipo), ...col.editorOptions, readOnly: !col.allowEditing, ...extra['editorOptions'] },
      };
    };
    if (!propios.length) return columnas.filter((c) => c.visible && c.formItem?.visible !== false).map((c) => itemDeObjeto(deColumna(c)));
    return propios.map((it) => {
      const col = it.dataField() && !it.conContenido() ? columnas.find((c) => c.dataField === it.dataField()) : undefined;
      if (!col) return it;
      const etiqueta = it.etiquetaDeItem();
      return itemDeObjeto(
        deColumna(col, {
          colSpan: it.colSpan(),
          visible: it.visible(),
          cssClass: it.cssClass(),
          helpText: it.helpText(),
          ...(it.editorType() ? { editorType: it.editorType() } : {}),
          ...(it.editorOptions() ? { editorOptions: it.editorOptions() } : {}),
          label: { text: col.caption, ...etiqueta },
          validationRules: [...col.validationRules, ...it.reglasDeItem()],
        }),
      );
    });
  });

  protected cambioEnFormulario(e: { dataField: string; value: unknown }): void {
    const clave = this.edicion.filaEditando();
    const col = this.columnas().find((c) => c.dataField === e.dataField) ?? (normalizar({ dataField: e.dataField }, -1) as Columna);
    void this.edicion.fijar(clave, col, e.value);
  }

  /** Los botones del popup: los `jici-…-toolbar-item` de `<jico-popup>` o, sin ellos, Guardar y Cancelar. */
  protected readonly botonesDePopup = computed(() => {
    const propios = this.editingOpc()?.popup()?.items() ?? [];
    if (propios.length)
      return propios.filter((i) => i.visible()).map((i) => ({ toolbar: i.toolbar(), location: i.location() as any, options: i.options() }));
    const textos = this.editingOpc()?.texts() ?? {};
    return [
      {
        toolbar: 'bottom' as const,
        location: 'after' as const,
        options: {
          text: textos['saveRowChanges'] ?? 'Guardar',
          type: 'default',
          stylingMode: 'contained',
          onClick: () => this.saveEditData(),
        },
      },
      {
        toolbar: 'bottom' as const,
        location: 'after' as const,
        options: { text: textos['cancelRowChanges'] ?? 'Cancelar', stylingMode: 'text', onClick: () => this.cancelEditData() },
      },
    ];
  });
  private readonly cuerpo = viewChild.required<ElementRef<HTMLElement>>('cuerpo');
  private readonly plantillaBuscar = viewChild.required<TemplateRef<unknown>>('buscar');
  private readonly plantillaFiltro = viewChild.required<TemplateRef<unknown>>('panelFiltro');
  private readonly plantillaColumnas = viewChild.required<TemplateRef<unknown>>('panelColumnas');
  private readonly plantillaComandos = viewChild.required<TemplateRef<unknown>>('panelComandos');
  protected readonly altoCss = computed(() => aCss(this.height()));
  protected readonly anchoCss = computed(() => aCss(this.width()));

  // ---------- Estado ----------
  /** Lo que el usuario o columnOption() cambió de cada columna. */
  private readonly cambios = signal<ReadonlyMap<string, Partial<Columna>>>(new Map());
  protected readonly datos = signal<any[]>([]);
  protected readonly cargando = signal(false);
  private readonly version = signal(0);
  protected readonly busqueda = linkedSignal(() => this.searchOpc()?.text() ?? '');
  protected readonly filtrosEncabezado = signal<ReadonlyMap<string, ReadonlySet<string>>>(new Map());
  /** Lo que el usuario puso en la fila de filtro; lo que no tocó sale de `filterValue`/`selectedFilterOperation`. */
  private readonly filtrosFila = signal<ReadonlyMap<string, FiltroDeFila>>(new Map());
  protected readonly filaFiltroVisible = computed(() => this.filterRowOpc()?.visible() ?? false);
  protected readonly filtrosDeFila = computed(() => {
    const propios = this.filtrosFila();
    const m = new Map<string, FiltroDeFila>();
    for (const col of this.columnas()) {
      if (!col.allowFiltering || col.type) continue;
      const f = propios.get(col.clave) ?? (col.filterValue != null ? { operacion: this.operacion(col), valor: col.filterValue } : null);
      if (f) m.set(col.clave, f);
    }
    return m;
  });
  private readonly filtro = linkedSignal(() => this.filterValue());
  /** Grupos con el estado contrario al de autoExpandAll. */
  private readonly alternados = signal<ReadonlySet<string>>(new Set());
  protected readonly seleccion = computed(() => new Set(this.selectedRowKeys() ?? []));
  protected readonly enfocada = linkedSignal(() => this.focusedRowKey());
  protected readonly pagina = signal(0);
  private readonly tamanoPagina = linkedSignal(() => this.pagingOpc()?.pageSize() ?? 20);
  private readonly anchoDisponible = signal(0);
  protected readonly detallesAbiertos = signal<ReadonlySet<any>>(new Set());
  private readonly maestroOpc = contentChild(JicGridMasterDetail);
  protected readonly conMaestro = computed(() => !!this.maestroOpc()?.enabled());
  /** Las filas cuyo detalle difiere de `autoExpandAll` (abiertas si no abre todas, cerradas si sí). */
  private readonly maestrosAlternados = signal<ReadonlySet<any>>(new Set());
  protected readonly plantillaMaestro = computed(() => this.plantilla(this.maestroOpc()?.template()));
  private readonly ventana = signal({ desde: 0, hasta: 80 });
  private readonly altoFila = signal(36);
  private readonly mapasLookup = signal<ReadonlyMap<string, ReadonlyMap<any, string>>>(new Map());
  private fuente: DataSource | null = null;
  private readonly config = inject(JIC_CONFIG);

  // ---------- Columnas ----------
  private readonly columnasBase = computed<Columna[]>(() => {
    const dadas = this.columns();
    if (dadas?.length) return dadas.map((c, i) => normalizar(c, i));
    const directivas = this.directivasColumna();
    if (directivas.length) return directivas.map((d, i) => columnaDesdeDirectiva(d, i));
    // Sin columnas: una por campo de la primera fila, como DevExtreme.
    const primera = this.datos()[0];
    return primera && typeof primera === 'object' ? Object.keys(primera).map((k, i) => normalizar(k, i)) : [];
  });
  readonly columnas = computed<Columna[]>(() => {
    const cambios = this.cambios();
    return this.columnasBase().map((c) => ({ ...c, ...(cambios.get(c.clave) ?? {}) }));
  });
  protected readonly modoSeleccion = computed(() => this.selectionOpc()?.mode() ?? 'none');
  protected readonly conCasillas = computed(
    () => this.modoSeleccion() === 'multiple' && (this.selectionOpc()?.showCheckBoxesMode() ?? 'onClick') !== 'none',
  );
  protected readonly gruposActivos = computed(() => columnasDeGrupo(this.columnas()));
  /** Columnas de datos que se muestran, en su orden, antes de ocultar por ancho. */
  private readonly columnasDeDatos = computed(() =>
    this.columnas()
      .filter((c) => c.type !== 'buttons' && c.visible && (c.groupIndex == null || c.groupIndex < 0 || c.showWhenGrouped))
      .sort((a, b) => (a.visibleIndex ?? a.indice) - (b.visibleIndex ?? b.indice)),
  );
  /** Las que hidingPriority saca cuando el ancho no alcanza; van al detalle de la fila. */
  protected readonly ocultasPorAncho = computed<Columna[]>(() => {
    const disponible = this.anchoDisponible();
    const cols = this.columnasDeDatos();
    if (!disponible || !cols.some((c) => c.hidingPriority != null || this.columnHidingEnabled())) return [];
    const estimado = (c: Columna) => (typeof c.width === 'number' ? c.width : (c.minWidth ?? this.columnMinWidth() ?? 100));
    let usado = cols.reduce((s, c) => s + estimado(c), 0) + this.anchoEspeciales();
    const candidatas = cols
      .filter((c) => c.hidingPriority != null || this.columnHidingEnabled())
      .sort((a, b) => (a.hidingPriority ?? -1) - (b.hidingPriority ?? -1) || b.indice - a.indice);
    const fuera: Columna[] = [];
    for (const c of candidatas) {
      if (usado <= disponible || fuera.length >= cols.length - 1) break;
      fuera.push(c);
      usado -= estimado(c);
    }
    return fuera;
  });
  /** La columna de comandos: la propia, o la que DevExtreme agrega sola cuando la edición permite editar o borrar filas. */
  protected readonly columnaComandos = computed(() => {
    const propia = this.columnas().find((c) => c.type === 'buttons');
    if (propia) return propia.visible ? propia : undefined;
    const e = this.edicion;
    return (e.puedeActualizar() && !e.porCelda()) || e.puedeBorrar() ? this.comandosAutomaticos : undefined;
  });
  private readonly comandosAutomaticos = normalizar({ type: 'buttons', name: '#comandos' }, -1);
  /** Comandos que se ven en la fila: hasta dos; desde el tercero, los demás van al ⋮. */
  protected readonly ranurasComandos = computed(() => {
    const col = this.columnaComandos();
    if (!col) return 0;
    const e = this.edicion;
    const n = this.listaDeBotones(col).filter((b) => {
      if (b.visible === false) return false;
      if (!esPredefinido(b)) return true;
      return b.name === 'edit' ? e.puedeActualizar() && !e.porCelda() : b.name === 'delete' ? e.puedeBorrar() : false;
    }).length;
    const total = Math.max(n, e.modo() === 'row' || e.modo() === 'form' ? 2 : 0);
    return total > 2 ? 3 : total;
  });
  /** Los botones que de verdad se ven en las filas pintadas: la columna mide eso, como `width: 'auto'` en DevExtreme. */
  protected readonly ranurasEnUso = computed(() => {
    if (!this.ranurasComandos()) return 0;
    const desde = this.ventanaDesde();
    let maximo = 0;
    this.aPintar().forEach((r, n) => {
      if (r.tipo !== 'dato') return;
      // Con las columnas de datos: las pintadas dependen de este ancho.
      const b = this.botonesDe(r, n + desde, this.columnasDeDatos());
      maximo = Math.max(maximo, b.enFila.length + (b.enMenu.length ? 1 : 0));
    });
    return maximo;
  });
  private anchoEspeciales(): number {
    return (this.conCasillas() ? 40 : 0) + this.ranurasComandos() * 32 + 12;
  }
  protected readonly columnasPintadas = computed<Pintada[]>(() => {
    const salida: Pintada[] = [];
    if (this.conCasillas()) salida.push({ tipo: 'seleccion', clave: '#seleccion', ancho: '40px', minimo: null, fija: 'left' });
    const cmd = this.columnaComandos();
    if (cmd && this.ranurasComandos())
      salida.push({
        tipo: 'comandos',
        col: cmd,
        clave: cmd.clave,
        ancho: `calc(var(--jic-alto) * ${this.ranurasEnUso()} + 12px)`,
        minimo: null,
        fija: 'left',
      });
    if (this.conMaestro()) salida.push({ tipo: 'maestro', clave: '#maestro', ancho: '32px', minimo: null, fija: 'left' });
    if (this.ocultasPorAncho().length) salida.push({ tipo: 'adaptable', clave: '#adaptable', ancho: '32px', minimo: null, fija: 'left' });
    const ocultas = new Set(this.ocultasPorAncho());
    for (const c of this.columnasDeDatos()) {
      if (ocultas.has(c)) continue;
      const tope = c.maxWidth != null && typeof c.width !== 'number' ? c.maxWidth : null;
      const topada = tope != null && this.topadas().has(c.clave);
      const ancho = topada ? `${tope}px` : c.width === 'auto' || tope != null ? '1px' : aCss(c.width as Medida);
      salida.push({
        tipo: 'dato',
        col: c,
        clave: c.clave,
        ancho,
        // `width="auto"` es el ancho de lo que tiene, en una línea: con texto partible, una cifra se partía dígito a dígito.
        natural: (tope != null && !topada) || (c.width === 'auto' && tope == null),
        minimo: c.minWidth ?? this.columnMinWidth() ?? null,
        fija: c.fixed ? (c.fixedPosition === 'right' ? 'right' : 'left') : null,
      });
    }
    return salida;
  });
  protected readonly columnasDeCelda = computed(() => this.columnasPintadas().filter((p) => p.tipo === 'dato'));
  /** Con una columna `width="auto"` la tabla mide por contenido, aunque no traiga columnAutoWidth: si no, esa columna medía 1 px. */
  protected readonly ajusteAuto = computed(
    () => this.columnAutoWidth() || this.columnasDeCelda().some((p) => p.col?.width === 'auto' || p.natural != null),
  );
  /** Columnas con maxWidth cuyo contenido no cabe en él: se miden después de pintar y quedan en su tope. */
  private readonly topadas = signal<ReadonlySet<string>>(new Set());
  /** Distancia de cada columna fija a su borde, medida después de pintar. */
  protected readonly desplazamientos = signal<ReadonlyMap<string, number>>(new Map());

  // ---------- Datos ----------
  private readonly textoLookup = (c: Columna, v: any): string | undefined => this.mapasLookup().get(c.clave)?.get(v);
  protected readonly filtrados = computed(() => {
    this.version();
    return filtrar(
      this.datos(),
      this.columnas(),
      {
        filtro: this.filtro(),
        busqueda: this.busqueda(),
        filtrosDeEncabezado: this.filtrosEncabezado(),
        filtrosDeFila: this.filtrosDeFila(),
      },
      this.textoLookup,
    );
  });
  protected readonly ordenados = computed(() => ordenar(this.filtrados(), this.columnas()));
  protected readonly grupos = computed<Grupo[]>(() =>
    this.gruposActivos().length ? agrupar(this.ordenados(), this.columnas(), this.textoLookup) : [],
  );
  // ---------- Modo árbol (`jic-tree-list`) ----------
  readonly parentIdExpr = input<string | undefined>();
  readonly rootValue = input<any>(0);
  /** En el árbol: las ramas abiertas de entrada. En la grilla, agrupar usa `jico-grouping [autoExpandAll]`. */
  readonly autoExpandAll = input(false, { transform: booleanAttribute });
  protected readonly esArbol = computed(() => !!this.parentIdExpr() || this.elemento.localName === 'jic-tree-list');
  /** Las ramas que difieren de `autoExpandAll`. */
  private readonly ramasAlternadas = signal<ReadonlySet<any>>(new Set());
  private ramaAbierta(clave: any): boolean {
    return [...this.ramasAlternadas()].some((k) => igual(k, clave)) !== this.autoExpandAll();
  }
  protected alternarRama(clave: any, event?: Event): void {
    event?.stopPropagation();
    this.ramasAlternadas.update((s) => {
      const actual = [...s].find((k) => igual(k, clave));
      const n = new Set(s);
      if (actual !== undefined) n.delete(actual);
      else n.add(clave);
      return n;
    });
  }
  /** La primera columna de datos a la vista: lleva la sangría y la flecha de la rama. */
  protected readonly columnaDeRama = computed(() => (this.esArbol() ? this.columnasDeCelda()[0]?.col : undefined));

  private readonly renglonesBase = computed<Renglon[]>(() => {
    if (this.esArbol()) {
      this.ramasAlternadas();
      const padre = this.parentIdExpr() ?? 'parentId';
      const raiz = this.rootValue();
      return aplanarArbol(
        ordenar(this.datos(), this.columnas()),
        this.ordenados(),
        (d) => this.claveDe(d),
        (d) => d?.[padre],
        (p) => igual(p, raiz) || (raiz == null && p == null),
        (k) => this.ramaAbierta(k),
      );
    }
    const auto = this.groupingOpc()?.autoExpandAll() ?? true;
    const alternados = this.alternados();
    return aplanar(
      this.ordenados(),
      this.grupos(),
      (g) => alternados.has(g.clave) === auto,
      (d) => this.claveDe(d),
    );
  });
  /** Con la edición: las filas nuevas arriba (o abajo, según newRowPosition) y las cambiadas con sus valores nuevos. */
  protected readonly renglones = computed<Renglon[]>(() => {
    const base = this.renglonesBase();
    const cambios = this.edicion.cambios();
    if (!cambios.size) return base;
    const editados = base.map((r) =>
      r.tipo === 'dato' && cambios.get(r.clave)?.type === 'update' ? { ...r, dato: this.edicion.datoVisible(r.clave, r.dato) } : r,
    );
    const nuevas: Renglon[] = this.edicion.nuevas().map((c) => ({ tipo: 'dato', dato: c.data, clave: c.key, indice: -1 }));
    const abajo = ['last', 'pageBottom', 'viewportBottom'].includes(this.editingOpc()?.newRowPosition() ?? '');
    return abajo ? [...editados, ...nuevas] : [...nuevas, ...editados];
  });
  protected readonly paginar = computed(() => {
    const modo = this.scrolling()?.mode ?? this.scrollingOpc()?.mode() ?? 'standard';
    return modo === 'standard' && (this.pagingOpc()?.enabled() ?? true);
  });
  protected readonly paginas = computed(() => (this.paginar() ? Math.max(1, Math.ceil(this.renglones().length / this.tamanoPagina())) : 1));
  protected readonly enPagina = computed<Renglon[]>(() => {
    const todos = this.renglones();
    if (!this.paginar()) return todos;
    const t = this.tamanoPagina();
    const p = Math.min(this.pagina(), this.paginas() - 1);
    return todos.slice(p * t, p * t + t);
  });
  /** Sólo lo que cabe en pantalla, con espacio arriba y abajo, cuando hay muchas filas. */
  protected readonly virtual = computed(() => this.enPagina().length > 120);
  protected readonly aPintar = computed(() => {
    const todos = this.enPagina();
    if (!this.virtual()) return todos;
    const { desde, hasta } = this.ventana();
    return todos.slice(desde, hasta);
  });
  protected readonly ventanaDesde = computed(() => (this.virtual() ? this.ventana().desde : 0));
  /** Los números del paginador: todos si son pocos; si no, los extremos y los vecinos de la actual, con saltos (-1). */
  protected readonly numerosDePagina = computed(() => {
    const n = this.paginas();
    const p = Math.min(this.pagina(), n - 1);
    if (n <= 7) return Array.from({ length: n }, (_, i) => i);
    const centro = [p - 1, p, p + 1].filter((x) => x > 0 && x < n - 1);
    return [0, ...(centro[0] > 1 ? [-1] : []), ...centro, ...(centro.at(-1)! < n - 2 ? [-1] : []), n - 1];
  });
  protected readonly espacioArriba = computed(() => (this.virtual() ? this.ventana().desde * this.altoFila() : 0));
  protected readonly espacioAbajo = computed(() =>
    this.virtual() ? Math.max(0, this.enPagina().length - this.ventana().hasta) * this.altoFila() : 0,
  );

  // ---------- Totales ----------
  private readonly totalesConfig = computed<Total[]>(() => (this.summaryOpc()?.totalItems() ?? []).map(leerTotal));
  private readonly totalesGrupoConfig = computed<Total[]>(() => (this.summaryOpc()?.groupItems() ?? []).map(leerTotal));
  /** Texto de cada total del pie, por columna donde va. */
  protected readonly totales = computed(() => {
    const cfg = this.totalesConfig();
    if (!cfg.length) return null;
    const filas = this.filtrados();
    const columnas = this.columnas();
    const custom = this.summaryOpc()?.calculateCustomSummary();
    const porColumna = new Map<string, string[]>();
    for (const t of cfg) {
      const donde = this.columnaDondeVa(t);
      const texto = textoDeTotal(t, calcularTotal(t, filas, columnas, custom), columnas);
      porColumna.set(donde, [...(porColumna.get(donde) ?? []), texto]);
    }
    return porColumna;
  });

  // ---------- Barra ----------
  protected readonly itemsDeBarra = computed<ItemDeBarra[]>(() => {
    const propios = this.toolbarOpc()?.items() ?? [];
    const predefinidos = this.predefinidos();
    if (propios.length) {
      return propios.flatMap((i) => {
        const nombre = i.name();
        if (!nombre || i.widget() || i.plantilla()) return [i];
        const base = predefinidos.get(nombre);
        if (base === undefined) return [i];
        return base
          ? [{ ...base, location: () => i.location() ?? base.location(), locateInMenu: () => i.locateInMenu(), visible: () => i.visible() }]
          : [];
      });
    }
    return [...predefinidos.values()].filter((x): x is ItemDeBarra => !!x);
  });
  protected readonly barraVisible = computed(() => {
    const v = this.toolbarOpc()?.visible();
    return v ?? this.itemsDeBarra().length > 0;
  });
  private readonly predefinidos = computed(() => {
    const m = new Map<string, ItemDeBarra | null>();
    m.set('groupPanel', null);
    const e = this.edicion;
    m.set(
      'addRowButton',
      e.puedeAgregar() ? itemBoton('after', { icon: 'add', hint: 'Agregar una fila', onClick: () => this.addRow() }) : null,
    );
    const lote = e.modo() === 'batch' && (e.puedeAgregar() || e.puedeActualizar() || e.puedeBorrar());
    const sinCambios = !e.hayCambios();
    m.set(
      'saveButton',
      lote ? itemBoton('after', { icon: 'save', hint: 'Guardar cambios', disabled: sinCambios, onClick: () => this.saveEditData() }) : null,
    );
    m.set(
      'revertButton',
      lote
        ? itemBoton('after', { icon: 'revert', hint: 'Descartar cambios', disabled: sinCambios, onClick: () => this.cancelEditData() })
        : null,
    );
    m.set(
      'exportButton',
      this.exportOpc()?.enabled()
        ? itemBoton('after', { icon: 'exportxlsx', hint: 'Exportar', text: 'Exportar', onClick: () => this.exportar() })
        : null,
    );
    m.set(
      'columnChooserButton',
      this.chooserOpc()?.enabled()
        ? itemBoton('after', { icon: 'columnchooser', hint: 'Columnas', text: 'Columnas', onClick: () => this.showColumnChooser() })
        : null,
    );
    m.set('searchPanel', this.searchOpc()?.visible() ? itemPlantilla('after', () => this.plantillaBuscar()) : null);
    return m;
  });

  // ---------- Paneles ----------
  protected readonly filtroAbierto = signal<Columna | null>(null);
  protected readonly elegidosEnFiltro = signal<Set<string>>(new Set());
  protected readonly buscarEnFiltro = signal('');
  private anclaFiltro: HTMLElement = this.elemento;
  protected readonly desplegableFiltro = new Desplegable(
    () => this.plantillaFiltro(),
    () => this.anclaFiltro,
    { ancho: () => 260, altoMaximo: () => 380 },
  );
  private anclaColumnas: HTMLElement = this.elemento;
  protected readonly desplegableColumnas = new Desplegable(
    () => this.plantillaColumnas(),
    () => this.anclaColumnas,
    { ancho: () => 240, altoMaximo: () => 420 },
  );
  protected readonly comandosAbiertos = signal<{ fila: Renglon & { tipo: 'dato' }; botones: BotonDeColumna[] } | null>(null);
  private anclaComandos: HTMLElement = this.elemento;
  protected readonly desplegableComandos = new Desplegable(
    () => this.plantillaComandos(),
    () => this.anclaComandos,
    { ancho: () => 200 },
  );

  /** Como `DataGrid.getInstance(el)` de DevExtreme: la grilla (o el árbol) que vive en ese elemento. */
  private static readonly instancias = new WeakMap<Element, JicDataGrid>();
  static getInstance(elemento: Element): JicDataGrid | undefined {
    return JicDataGrid.instancias.get(elemento);
  }

  constructor() {
    JicDataGrid.instancias.set(this.elemento, this);
    effect((limpiar) => limpiar(aplicarAtributos(this.elemento, this.elementAttr())));
    // Al terminar o cambiar de fila/celda, los editores se vuelven a preparar la próxima vez.
    effect(() => {
      this.edicion.filaEditando();
      this.edicion.celda();
      this.basesDeEditor.clear();
    });
    // En modo cell/batch, un clic fuera de la celda que se edita (y fuera de sus listas desplegables) sale de ella.
    const alTocarAfuera = (ev: PointerEvent) => {
      if (!this.edicion.celda()) return;
      const t = ev.target as HTMLElement;
      // Un popup abierto encima no saca de la celda; el popup que contiene la grilla sí cuenta como fuera.
      const velo = t.closest('.velo');
      if (t.closest('td.editando, .desplegable') || (velo && !velo.contains(this.elemento))) return;
      if (this.elemento.contains(t) && t.closest('td[data-col]')) return;
      // El pointerdown llega antes que el blur del campo.
      this.trasConfirmar(() => this.edicion.cerrarCelda());
    };
    document.addEventListener('pointerdown', alTocarAfuera, true);
    inject(DestroyRef).onDestroy(() => document.removeEventListener('pointerdown', alTocarAfuera, true));
    effect(() => {
      const fuente = this.dataSource();
      untracked(() => this.cargarDe(fuente));
    });
    effect(() => {
      for (const c of this.columnas()) if (c.lookup) untracked(() => this.cargarLookup(c));
    });
    // El usuario o la pantalla cambian de búsqueda o filtro: se vuelve a la primera página.
    effect(() => {
      this.busqueda();
      this.filtrosEncabezado();
      this.filtro();
      untracked(() => this.pagina.set(0));
    });
    const observador =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(([e]) => this.anchoDisponible.set(e.contentRect.width));
    observador?.observe(this.elemento);
    inject(DestroyRef).onDestroy(() => observador?.disconnect());
    // Otros datos u otras columnas: los topes se vuelven a medir.
    effect(() => {
      this.aPintar();
      this.columnasDeDatos();
      untracked(() => this.topadas().size && this.topadas.set(new Set()));
    });
    afterRenderEffect(() => {
      this.columnasPintadas();
      this.aPintar();
      this.medirTopes();
      this.medirFijas();
      this.medirFila();
    });
    queueMicrotask(() => this.onInitialized.emit({ component: this, element: this.elemento }));
  }

  // ---------- API de dxDataGrid ----------
  get instance(): this {
    return this;
  }

  element(): HTMLElement {
    return this.elemento;
  }

  getDataSource(): DataSource {
    return (this.fuente ??= aDataSource(this.datos()) as DataSource);
  }

  refresh(): Promise<void> {
    return this.cargarDe(this.dataSource(), true);
  }

  repaint(): void {
    this.version.update((v) => v + 1);
  }

  updateDimensions(): void {
    this.anchoDisponible.set(this.elemento.clientWidth);
  }

  beginUpdate(): void {}
  endUpdate(): void {}

  /** Sin argumento enfoca la grilla; con una celda (de `getCellElement`), la enfoca y, en modo cell o batch, la edita. */
  focus(celda?: HTMLElement): void {
    if (!celda) {
      this.cuerpo().nativeElement.focus();
      return;
    }
    const fila = celda.closest<HTMLElement>('tr.dato');
    const col = this.columnas().find((c) => c.clave === celda.dataset['col']);
    const clave = fila ? this.getKeyByRowIndex(Number(fila.dataset['indice'])) : undefined;
    if (col && clave !== undefined && this.edicion.porCelda()) void this.edicion.editarCelda(clave, col);
    else celda.focus();
  }

  /** `option('nombre')` lee y `option('nombre', valor)` cambia lo que se puede cambiar en vivo. */
  option(nombre: string, valor?: unknown): any {
    const escribir = arguments.length > 1;
    switch (nombre) {
      case 'summary.totalItems':
        return this.totalesConfig();
      case 'summary.groupItems':
        return this.totalesGrupoConfig();
      case 'focusedRowKey':
        if (escribir) this.enfocar(valor);
        return this.enfocada();
      case 'selectedRowKeys':
        if (escribir) this.selectRows((valor as any[]) ?? [], false);
        return this.selectedRowKeys();
      case 'filterValue':
        if (escribir) this.filtro.set(valor);
        return this.filtro();
      case 'searchPanel.text':
        if (escribir) this.busqueda.set(String(valor ?? ''));
        return this.busqueda();
      case 'paging.pageIndex':
        if (escribir) this.pagina.set(Number(valor) || 0);
        return this.pagina();
      case 'paging.pageSize':
        if (escribir) this.tamanoPagina.set(Number(valor) || 20);
        return this.tamanoPagina();
      case 'columns':
        return this.columnas();
      default: {
        const leido = (this as any)[nombre];
        return typeof leido === 'function' ? leido.call(this) : undefined;
      }
    }
  }

  /** `columnOption(campo o índice, 'visible', false)`; sin valor, lee. Con sólo la columna, la devuelve entera. */
  columnOption(id: string | number, opcion?: string | Record<string, unknown>, valor?: unknown): any {
    const col = this.columnaPor(id);
    if (!col) return undefined;
    if (opcion === undefined) return col;
    if (typeof opcion === 'object') return this.cambiarColumna(col.clave, opcion as Partial<Columna>);
    if (arguments.length < 3) return col[opcion];
    this.cambiarColumna(col.clave, { [opcion]: valor } as Partial<Columna>);
    return undefined;
  }

  columnCount(): number {
    return this.columnas().length;
  }

  getVisibleColumns(): Columna[] {
    return this.columnasPintadas()
      .filter((p) => p.tipo !== 'adaptable' && p.tipo !== 'maestro')
      .map((p) => p.col ?? ({ type: p.tipo === 'seleccion' ? 'selection' : p.tipo, caption: '', visible: true } as unknown as Columna));
  }

  /** Las filas de la página (o todas, si no hay paginación), como DevExtreme: `values` va con `getVisibleColumns()`. */
  getVisibleRows(): FilaVisible[] {
    const visibles = this.getVisibleColumns();
    return this.enPagina().map((r, i) => this.filaVisible(r, i, visibles));
  }

  getRowIndexByKey(clave: any): number {
    return this.enPagina().findIndex((r) => r.tipo === 'dato' && igual(r.clave, clave));
  }

  getKeyByRowIndex(indice: number): any {
    const r = this.enPagina()[indice];
    return r?.tipo === 'dato' ? r.clave : undefined;
  }

  getRowElement(indice: number): HTMLElement[] | undefined {
    const fila = this.cuerpo().nativeElement.querySelector<HTMLElement>(`tr[data-indice="${indice}"]`);
    return fila ? [fila] : undefined;
  }

  getCellElement(indice: number, columna: string | number): HTMLElement | undefined {
    const fila = this.getRowElement(indice)?.[0];
    const col = this.columnaPor(columna);
    return (col && fila?.querySelector<HTMLElement>(`td[data-col="${col.clave}"]`)) || undefined;
  }

  searchByText(texto: string): void {
    this.busqueda.set(texto ?? '');
  }

  filter(expresion?: unknown): unknown {
    if (arguments.length) this.filtro.set(expresion);
    return this.filtro();
  }

  getCombinedFilter(): unknown {
    return this.filtro();
  }

  clearFilter(): void {
    this.filtro.set(undefined);
    this.filtrosEncabezado.set(new Map());
    this.filtrosFila.set(new Map());
    this.busqueda.set('');
  }

  // ---------- Edición (API de DevExtreme) ----------
  addRow(): Promise<void> {
    return this.edicion.agregar();
  }

  editRow(indice: number): Promise<void> {
    return this.edicion.editarFila(this.getKeyByRowIndex(indice));
  }

  editCell(indice: number, columna: string | number): Promise<void> {
    const col = this.columnaPorNombre(columna);
    return col ? this.edicion.editarCelda(this.getKeyByRowIndex(indice), col) : Promise.resolve();
  }

  closeEditCell(): Promise<void> {
    return this.edicion.cerrarCelda();
  }

  /** Guarda lo pendiente. En los modos popup y form valida antes el formulario, como DevExtreme. */
  async saveEditData(): Promise<void> {
    const form = this.formEdicion();
    if (form && !form.validate().isValid) return;
    await this.edicion.guardar();
  }

  cancelEditData(): void {
    this.edicion.cancelar();
  }

  deleteRow(indice: number): Promise<void> {
    return this.edicion.borrar(this.getKeyByRowIndex(indice));
  }

  undeleteRow(indice: number): void {
    this.edicion.recuperar(this.getKeyByRowIndex(indice));
  }

  hasEditData(): boolean {
    return this.edicion.hayCambios();
  }

  cellValue(indice: number, columna: string | number, valor?: unknown): any {
    const clave = this.getKeyByRowIndex(indice);
    const col = this.columnaPorNombre(columna);
    if (!col) return undefined;
    if (arguments.length < 3) return this.edicion.valor(clave, col);
    void this.edicion.fijar(clave, col, valor);
    return undefined;
  }

  private columnaPorNombre(columna: string | number): Columna | undefined {
    return typeof columna === 'number'
      ? this.columnasDeCelda()[columna]?.col
      : this.columnas().find((c) => c.dataField === columna || c.name === columna || c.clave === columna);
  }

  clearSorting(): void {
    for (const c of this.columnas()) if (c.sortOrder) this.cambiarColumna(c.clave, { sortOrder: undefined, sortIndex: undefined });
  }

  clearGrouping(): void {
    for (const c of this.gruposActivos()) this.cambiarColumna(c.clave, { groupIndex: undefined });
  }

  expandAll(): void {
    this.alternados.set((this.groupingOpc()?.autoExpandAll() ?? true) ? new Set() : new Set(this.clavesDeGrupo()));
  }

  collapseAll(): void {
    this.alternados.set((this.groupingOpc()?.autoExpandAll() ?? true) ? new Set(this.clavesDeGrupo()) : new Set());
  }

  getSelectedRowKeys(): any[] {
    return [...this.seleccion()];
  }

  getSelectedRowsData(): any[] {
    const elegidas = this.seleccion();
    return this.datos().filter((d) => elegidas.has(this.claveDe(d)));
  }

  selectRows(claves: any[], conservar = false): Promise<any[]> {
    this.fijarSeleccion(conservar ? [...this.seleccion(), ...claves] : claves);
    return Promise.resolve(this.getSelectedRowsData());
  }

  deselectRows(claves: any[]): Promise<any[]> {
    const quitar = new Set(claves);
    this.fijarSeleccion([...this.seleccion()].filter((k) => !quitar.has(k)));
    return Promise.resolve(this.getSelectedRowsData());
  }

  selectAll(): Promise<void> {
    this.fijarSeleccion(this.filtrados().map((d) => this.claveDe(d)));
    return Promise.resolve();
  }

  deselectAll(): Promise<void> {
    this.fijarSeleccion([]);
    return Promise.resolve();
  }

  clearSelection(): void {
    this.fijarSeleccion([]);
  }

  isRowSelected(clave: any): boolean {
    return this.seleccion().has(clave);
  }

  navigateToRow(clave: any): Promise<void> {
    const i = this.renglones().findIndex((r) => r.tipo === 'dato' && igual(r.clave, clave));
    if (i >= 0 && this.paginar()) this.pagina.set(Math.floor(i / this.tamanoPagina()));
    this.traerALaVista(clave);
    return Promise.resolve();
  }

  pageIndex(v?: number): number {
    if (v !== undefined) this.pagina.set(v);
    return this.pagina();
  }

  pageSize(v?: number): number {
    if (v !== undefined) this.tamanoPagina.set(v);
    return this.tamanoPagina();
  }

  pageCount(): number {
    return this.paginas();
  }

  totalCount(): number {
    return this.filtrados().length;
  }

  getTotalSummaryValue(nombre: string): any {
    const t = this.totalesConfig().find((x) => x.name === nombre || x.column === nombre);
    return t ? calcularTotal(t, this.filtrados(), this.columnas(), this.summaryOpc()?.calculateCustomSummary()) : undefined;
  }

  /**
   * Bajo el botón que lo abrió, sea el de la barra de la grilla o uno propio de la pantalla (HSCloud oculta la barra y lo
   * abre desde la suya). Sin botón a la vista, bajo la barra; y sin barra visible, arriba de la grilla.
   */
  showColumnChooser(): void {
    const seVe = (el: Element | null): el is HTMLElement => !!el && el !== document.body && el.getBoundingClientRect().width > 0;
    const activo = document.activeElement;
    const barra = this.elemento.querySelector('.barra');
    this.anclaColumnas = seVe(activo) ? activo : seVe(barra) ? barra : this.elemento;
    this.desplegableColumnas.abrir();
  }

  hideColumnChooser(): void {
    this.desplegableColumnas.cerrar();
  }

  /** Todo lo que se exporta: columnas visibles y filas filtradas, ordenadas, con sus grupos (aunque estén plegados) y totales. */
  paraExportar(seleccionadas = false): { columnas: Columna[]; renglones: Renglon[]; totales: ReadonlyMap<string, string[]> | null } {
    const columnas = this.columnasDeDatos().filter((c) => c.allowExporting);
    const elegidas = this.seleccion();
    const datos = seleccionadas ? this.ordenados().filter((d) => elegidas.has(this.claveDe(d))) : this.ordenados();
    const grupos = this.gruposActivos().length ? agrupar(datos, this.columnas(), this.textoLookup) : [];
    return {
      columnas,
      renglones: aplanar(
        datos,
        grupos,
        () => false,
        (d) => this.claveDe(d),
      ),
      totales: this.totales(),
    };
  }

  /** El texto que se ve en la celda (lookup, formato, customizeText): lo mismo que exporta el Excel. */
  textoCelda(col: Columna, dato: any): string {
    return textoDe(col, dato, this.textoLookup);
  }

  valorCelda(col: Columna, dato: any): any {
    return valorDe(col, dato);
  }

  /** Lo que muestra la fila de grupo, como DevExtreme: «Proveedor: Farmacia Kielsa (12)». */
  textoDeGrupo(g: Grupo): string {
    return `${g.columna.caption}: ${g.texto || '(vacío)'}`;
  }

  /** Los totales de un grupo: los que no se alinean van junto al texto; los alineados, bajo su columna. */
  totalesDeGrupo(g: Grupo): { sueltos: string; porColumna: ReadonlyMap<string, string> } {
    const columnas = this.columnas();
    const custom = this.summaryOpc()?.calculateCustomSummary();
    const sueltos: string[] = [];
    const porColumna = new Map<string, string>();
    for (const t of this.totalesGrupoConfig()) {
      const texto = textoDeTotal(t, calcularTotal(t, g.filas, columnas, custom), columnas);
      const donde = this.columnaDondeVa(t);
      if (t.alignByColumn && this.columnasDeCelda().some((p) => p.clave === donde))
        porColumna.set(donde, porColumna.has(donde) ? `${porColumna.get(donde)} ${texto}` : texto);
      else sueltos.push(texto);
    }
    return { sueltos: sueltos.join(', '), porColumna };
  }

  exportar(seleccionadas = false): void {
    const e: DataGridExportingEvent = {
      component: this,
      element: this.elemento,
      format: 'xlsx',
      selectedRowsOnly: seleccionadas,
      cancel: false,
    };
    this.onExporting.emit(e);
    if (!e.cancel) void this.config.exportarGrilla?.(e);
  }

  // ---------- Plantilla ----------
  protected plantilla(nombre: string | TemplateRef<unknown> | undefined): TemplateRef<any> | null {
    return plantillaPorNombre(this.plantillas(), nombre);
  }

  protected contextoCelda(col: Columna, r: Renglon & { tipo: 'dato' }, i: number): any {
    const value = valorDe(col, r.dato);
    const text = this.textoCelda(col, r.dato);
    return {
      $implicit: {
        data: r.dato,
        key: r.clave,
        value,
        displayValue: text,
        text,
        column: col,
        columnIndex: col.indice,
        rowIndex: i,
        rowType: 'data',
        row: { data: r.dato, key: r.clave, rowIndex: i, rowType: 'data', isSelected: this.seleccion().has(r.clave) },
        component: this,
      },
    };
  }

  protected contextoGrupo(g: Grupo, i: number): any {
    return {
      $implicit: {
        value: g.valor,
        displayValue: g.texto,
        text: g.texto,
        column: g.columna,
        rowIndex: i,
        rowType: 'group',
        groupIndex: g.nivel,
        data: { key: g.valor, items: g.filas, count: g.filas.length },
        summaryItems: [],
        component: this,
      },
    };
  }

  protected contextoEncabezado(col: Columna): any {
    return { $implicit: { column: col, columnIndex: col.indice, component: this } };
  }

  /** El texto de la celda partido donde coincide la búsqueda, para resaltarlo. */
  protected partes(texto: string): { t: string; m: boolean }[] {
    const buscado = this.busqueda().trim();
    if (!buscado || !(this.searchOpc()?.highlightSearchText() ?? true)) return [{ t: texto, m: false }];
    const plano = (s: string) =>
      Array.from(
        s,
        (ch) =>
          ch
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLocaleLowerCase()[0] ?? ch,
      );
    const letras = Array.from(texto);
    const base = plano(texto).join('');
    const aguja = plano(buscado).join('');
    const salida: { t: string; m: boolean }[] = [];
    let i = 0;
    for (let j = base.indexOf(aguja); aguja && j >= 0; j = base.indexOf(aguja, j + aguja.length)) {
      if (j > i) salida.push({ t: letras.slice(i, j).join(''), m: false });
      salida.push({ t: letras.slice(j, j + aguja.length).join(''), m: true });
      i = j + aguja.length;
    }
    if (i < letras.length) salida.push({ t: letras.slice(i).join(''), m: false });
    return salida.length ? salida : [{ t: texto, m: false }];
  }

  protected esBooleana(col: Columna, dato: any): boolean {
    return col.dataType === 'boolean' && !col.cellTemplate && typeof valorDe(col, dato) === 'boolean';
  }

  protected ordenDe(col: Columna): { orden: 'asc' | 'desc'; indice: number | null } | null {
    if (!col.sortOrder) return null;
    const ordenadas = this.columnas()
      .filter((c) => c.sortOrder && (c.groupIndex == null || c.groupIndex < 0))
      .sort((a, b) => (a.sortIndex ?? Infinity) - (b.sortIndex ?? Infinity) || a.indice - b.indice);
    return { orden: col.sortOrder, indice: ordenadas.length > 1 ? ordenadas.indexOf(col) + 1 : null };
  }

  protected puedeOrdenar(col: Columna): boolean {
    return (this.sortingOpc()?.mode() ?? 'single') !== 'none' && col.allowSorting && !col.type;
  }

  protected conFiltro(col: Columna): boolean {
    return !!this.headerFilterOpc()?.visible() && col.allowHeaderFiltering && !col.type;
  }

  protected filtroActivo(col: Columna): boolean {
    return !!this.filtrosEncabezado().get(col.clave)?.size;
  }

  protected desplazamientoDe(p: Pintada): number | null {
    return p.fija ? (this.desplazamientos().get(p.clave) ?? 0) : null;
  }

  /** Los botones de la columna; sin ninguno, los de edición de DevExtreme. Los predefinidos llevan su ícono y su texto. */
  private listaDeBotones(col: Columna): BotonDeColumna[] {
    const lista: BotonDeColumna[] = col.buttons.length
      ? col.buttons
      : ['edit', 'delete', 'save', 'cancel', 'undelete'].map((name) => ({ name }));
    const textos = this.editingOpc()?.texts() ?? {};
    return lista.map((b) => {
      if (!esPredefinido(b)) return b;
      const [clave, texto] = TEXTO_DE_COMANDO[b.name!];
      return { icon: ICONO_DE_COMANDO[b.name!], hint: textos[clave] ?? texto, ...b };
    });
  }

  /** Si un botón predefinido va en esta fila: editar y borrar fuera de edición, guardar y cancelar mientras se edita. */
  private predefinidoVisible(b: BotonDeColumna, r: Renglon & { tipo: 'dato' }): boolean {
    const e = this.edicion;
    const editandoFila = (e.modo() === 'row' || e.modo() === 'form') && e.filaEditando() === r.clave;
    switch (b.name) {
      case 'edit':
        return !editandoFila && !e.porCelda() && !e.esBorrada(r.clave) && e.puedeActualizar(r.dato);
      case 'delete':
        return !editandoFila && !e.esBorrada(r.clave) && e.puedeBorrar(r.dato);
      case 'save':
      case 'cancel':
        return editandoFila;
      case 'undelete':
        return e.esBorrada(r.clave);
    }
    return false;
  }

  protected botonesDe(
    r: Renglon & { tipo: 'dato' },
    indice: number,
    columnas?: Columna[],
  ): { enFila: BotonDeColumna[]; enMenu: BotonDeColumna[] } {
    const col = this.columnaComandos();
    if (!col) return { enFila: [], enMenu: [] };
    const fila = this.filaVisible(r, indice, columnas ?? this.getVisibleColumns());
    const visibles = this.listaDeBotones(col).filter(
      (b) => (!esPredefinido(b) || this.predefinidoVisible(b, r)) && evaluar(b.visible, { row: fila, column: col }, true),
    );
    return visibles.length > 2 ? { enFila: visibles.slice(0, 2), enMenu: visibles.slice(2) } : { enFila: visibles, enMenu: [] };
  }

  protected botonDeshabilitado(b: BotonDeColumna, r: Renglon & { tipo: 'dato' }, indice: number): boolean {
    const col = this.columnaComandos()!;
    return evaluar(b.disabled, { row: this.filaVisible(r, indice, this.getVisibleColumns()), column: col }, false);
  }

  protected tocarBoton(b: BotonDeColumna, r: Renglon & { tipo: 'dato' }, indice: number, event: Event): void {
    event.stopPropagation();
    this.desplegableComandos.cerrar();
    if (esPredefinido(b)) {
      const e = this.edicion;
      if (b.name === 'edit') void e.editarFila(r.clave);
      else if (b.name === 'delete') void e.borrar(r.clave);
      else if (b.name === 'save') void this.saveEditData();
      else if (b.name === 'cancel') this.cancelEditData();
      else if (b.name === 'undelete') e.recuperar(r.clave);
      return;
    }
    b.onClick?.({
      component: this,
      element: this.elemento,
      row: this.filaVisible(r, indice, this.getVisibleColumns()),
      column: this.columnaComandos(),
      event,
    });
  }

  protected abrirComandos(r: Renglon & { tipo: 'dato' }, botones: BotonDeColumna[], event: Event): void {
    event.stopPropagation();
    this.anclaComandos = event.currentTarget as HTMLElement;
    this.comandosAbiertos.set({ fila: r, botones });
    this.desplegableComandos.abrir();
  }

  protected alternarGrupo(g: Grupo, event?: Event): void {
    event?.stopPropagation();
    if (!(this.groupingOpc()?.allowCollapsing() ?? true)) return;
    this.alternados.update((s) => {
      const n = new Set(s);
      if (n.has(g.clave)) n.delete(g.clave);
      else n.add(g.clave);
      return n;
    });
  }

  protected nivelVisual(g: Grupo): number {
    return g.nivel % NIVELES_DE_GRUPO;
  }

  /** La fila de grupo: el texto ocupa hasta la primera columna con un total alineado; desde ahí, una celda por columna. */
  protected tramoDeGrupo(g: Grupo): {
    span: number;
    resto: Pintada[];
    totales: { sueltos: string; porColumna: ReadonlyMap<string, string> };
  } {
    const totales = this.totalesDeGrupo(g);
    const pintadas = this.columnasPintadas();
    const primera = pintadas.findIndex((p) => p.tipo === 'dato' && totales.porColumna.has(p.clave));
    return primera < 0 ? { span: pintadas.length, resto: [], totales } : { span: primera, resto: pintadas.slice(primera), totales };
  }

  protected tocarEncabezado(col: Columna, event: MouseEvent): void {
    if (!this.puedeOrdenar(col)) return;
    const modo = this.sortingOpc()?.mode() ?? 'single';
    const siguiente: 'asc' | 'desc' | undefined = event.ctrlKey && col.sortOrder ? undefined : col.sortOrder === 'asc' ? 'desc' : 'asc';
    if (modo === 'multiple' && (event.shiftKey || event.ctrlKey)) {
      const indice = col.sortOrder ? col.sortIndex : this.columnas().filter((c) => c.sortOrder).length;
      this.cambiarColumna(col.clave, { sortOrder: siguiente, sortIndex: siguiente ? indice : undefined });
      return;
    }
    for (const c of this.columnas())
      if (c.sortOrder && c !== col) this.cambiarColumna(c.clave, { sortOrder: undefined, sortIndex: undefined });
    this.cambiarColumna(col.clave, { sortOrder: siguiente, sortIndex: siguiente ? 0 : undefined });
  }

  protected tocarFila(r: Renglon, i: number, event: MouseEvent, doble = false): void {
    const td = (event.target as HTMLElement).closest<HTMLElement>('td[data-col]');
    const col = td ? this.columnas().find((c) => c.clave === td.dataset['col']) : undefined;
    if (col && r.tipo === 'dato' && this.edicion.porCelda() && doble === (this.editingOpc()?.startEditAction() === 'dblClick'))
      void this.edicion.editarCelda(r.clave, col);
    const fila = this.filaVisible(r, i, this.getVisibleColumns());
    if (r.tipo === 'dato' && !doble) {
      if (this.focusedRowEnabled()) this.enfocar(r.clave, i);
      this.seleccionarAlTocar(r, event);
    }
    const base = { component: this, element: this.elemento, rowIndex: i, rowType: r.tipo === 'dato' ? 'data' : 'group', event } as const;
    if (col && r.tipo === 'dato') {
      const value = valorDe(col, r.dato);
      const text = this.textoCelda(col, r.dato);
      const celda: DataGridCellClickEvent = {
        ...base,
        data: r.dato,
        key: r.clave,
        value,
        displayValue: text,
        text,
        column: col,
        columnIndex: col.indice,
        rowType: 'data',
      };
      (doble ? this.onCellDblClick : this.onCellClick).emit(celda);
    }
    const evento: DataGridRowClickEvent = {
      ...base,
      data: fila.data,
      key: fila.key,
      values: fila.values,
      isSelected: !!fila.isSelected,
      column: col,
      columnIndex: col?.indice,
      groupIndex: fila.groupIndex,
    };
    (doble ? this.onRowDblClick : this.onRowClick).emit(evento);
  }

  protected alternarCasilla(r: Renglon & { tipo: 'dato' }, event: Event): void {
    event.stopPropagation();
    const s = new Set(this.seleccion());
    if (s.has(r.clave)) s.delete(r.clave);
    else s.add(r.clave);
    this.fijarSeleccion([...s]);
  }

  protected todasElegidas(): boolean | null {
    const n = this.seleccion().size;
    if (!n) return false;
    return n >= this.filtrados().length ? true : null;
  }

  protected alternarTodas(): void {
    if (this.todasElegidas()) void this.deselectAll();
    else void this.selectAll();
  }

  protected alternarDetalle(r: Renglon & { tipo: 'dato' }, event: Event): void {
    event.stopPropagation();
    this.detallesAbiertos.update((s) => {
      const n = new Set(s);
      if (n.has(r.clave)) n.delete(r.clave);
      else n.add(r.clave);
      return n;
    });
  }

  isRowExpanded(clave: any): boolean {
    if (this.esArbol()) return this.ramaAbierta(clave);
    return [...this.maestrosAlternados()].some((k) => igual(k, clave)) !== !!this.maestroOpc()?.autoExpandAll();
  }

  expandRow(clave: any): Promise<void> {
    if (!this.isRowExpanded(clave)) this.esArbol() ? this.alternarRama(clave) : this.alternarMaestro(clave);
    return Promise.resolve();
  }

  collapseRow(clave: any): Promise<void> {
    if (this.isRowExpanded(clave)) this.esArbol() ? this.alternarRama(clave) : this.alternarMaestro(clave);
    return Promise.resolve();
  }

  protected alternarMaestro(clave: any, event?: Event): void {
    event?.stopPropagation();
    this.maestrosAlternados.update((s) => {
      const actual = [...s].find((k) => igual(k, clave));
      const n = new Set(s);
      if (actual !== undefined) n.delete(actual);
      else n.add(clave);
      return n;
    });
  }

  protected teclado(e: KeyboardEvent): void {
    const evento = { component: this, element: this.elemento, event: e, handled: false };
    this.onKeyDown.emit(evento);
    // En el árbol, derecha abre y izquierda cierra la rama de la fila enfocada.
    if (!evento.handled && this.esArbol() && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && this.enfocada() != null) {
      const abrir = e.key === 'ArrowRight';
      if (abrir !== this.ramaAbierta(this.enfocada())) this.alternarRama(this.enfocada());
      e.preventDefault();
      return;
    }
    if (evento.handled || !this.focusedRowEnabled() || !['ArrowDown', 'ArrowUp', 'Home', 'End', 'PageDown', 'PageUp'].includes(e.key))
      return;
    const filas = this.enPagina();
    const actual = filas.findIndex((r) => r.tipo === 'dato' && igual(r.clave, this.enfocada()));
    const paso = e.key === 'PageDown' ? 10 : e.key === 'PageUp' ? -10 : e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    let destino = e.key === 'Home' ? 0 : e.key === 'End' ? filas.length - 1 : Math.max(0, Math.min(filas.length - 1, actual + paso));
    // Las filas de grupo se saltan en la dirección del movimiento.
    const dir = paso < 0 || e.key === 'End' ? -1 : 1;
    while (filas[destino] && filas[destino].tipo !== 'dato') destino += dir;
    const r = filas[destino];
    if (r?.tipo !== 'dato') return;
    e.preventDefault();
    this.enfocar(r.clave, destino);
    this.traerALaVista(r.clave);
  }

  protected alDesplazar(): void {
    if (!this.virtual()) return;
    const el = this.cuerpo().nativeElement;
    const alto = this.altoFila();
    const desde = Math.max(0, Math.floor(el.scrollTop / alto) - 20);
    const hasta = Math.min(this.enPagina().length, Math.ceil((el.scrollTop + el.clientHeight) / alto) + 20);
    const v = this.ventana();
    if (v.desde !== desde || v.hasta !== hasta) this.ventana.set({ desde, hasta });
  }

  /** onCellPrepared al crear cada celda de datos, como DevExtreme: la pantalla puede ponerle clases o estilos. */
  protected prepararCelda = (col: Columna, r: Renglon & { tipo: 'dato' }, i: number) => (el: HTMLElement) => {
    const texto = this.textoCelda(col, r.dato);
    this.onCellPrepared.emit({
      component: this,
      element: this.elemento,
      rowType: 'data',
      cellElement: el,
      column: col,
      columnIndex: this.columnasDeCelda().findIndex((p) => p.col === col),
      data: r.dato,
      key: r.clave,
      rowIndex: i,
      value: this.valorCelda(col, r.dato),
      displayValue: texto,
      text: texto,
    });
  };

  protected prepararFila = (r: Renglon, i: number) => (el: HTMLElement) => {
    const fila = this.filaVisible(r, i, this.getVisibleColumns());
    this.onRowPrepared.emit({
      component: this,
      element: this.elemento,
      rowType: fila.rowType === 'totalFooter' ? 'totalFooter' : fila.rowType,
      rowElement: el,
      data: fila.data,
      key: fila.key,
      rowIndex: i,
      values: fila.values,
      isSelected: fila.isSelected,
    });
  };

  // ---------- Menú contextual ----------
  private readonly menuContextual = viewChild.required(JicContextMenu);

  /** Clic derecho: arma las opciones de DevExtreme para el encabezado, deja que la pantalla las cambie y abre el menú. */
  protected abrirMenuContextual(event: MouseEvent): void {
    const t = event.target as HTMLElement;
    const th = t.closest<HTMLElement>('thead tr.encabezado th[data-clave]');
    const td = t.closest<HTMLElement>('tbody tr td');
    const pie = t.closest<HTMLElement>('tfoot');
    const tr = t.closest<HTMLElement>('tbody tr[data-indice]');
    const claveCol = th?.dataset['clave'] ?? td?.dataset['col'];
    const col = claveCol ? this.columnas().find((c) => c.clave === claveCol) : undefined;
    const target = th ? 'header' : pie ? 'footer' : td ? 'content' : null;
    if (!target) return;
    const rowIndex = tr ? Number(tr.dataset['indice']) : undefined;
    const r = rowIndex !== undefined ? this.enPagina()[rowIndex] : undefined;
    const e: DataGridContextMenuPreparingEvent = {
      component: this,
      element: this.elemento,
      items: th && col ? this.opcionesDeEncabezado(col) : [],
      target,
      targetElement: (th ?? td ?? pie)!,
      row: r ? this.filaVisible(r, rowIndex!, this.getVisibleColumns()) : undefined,
      rowIndex,
      column: col,
      columnIndex: col?.indice,
      event,
    };
    this.onContextMenuPreparing.emit(e);
    if (!e.items?.length) return;
    event.preventDefault();
    this.menuContextual().abrirEn(event.clientX, event.clientY, e.items, event);
  }

  private opcionesDeEncabezado(col: Columna): ItemDeMenu[] {
    const items: ItemDeMenu[] = [];
    if (this.puedeOrdenar(col)) {
      const ordenar = (sortOrder: 'asc' | 'desc' | undefined) => {
        for (const c of this.columnas())
          if (c.sortOrder && c !== col) this.cambiarColumna(c.clave, { sortOrder: undefined, sortIndex: undefined });
        this.cambiarColumna(col.clave, { sortOrder, sortIndex: sortOrder ? 0 : undefined });
      };
      items.push(
        { text: 'Orden ascendente', icon: 'sortuptext', selected: col.sortOrder === 'asc', onItemClick: () => ordenar('asc') },
        { text: 'Orden descendente', icon: 'sortdowntext', selected: col.sortOrder === 'desc', onItemClick: () => ordenar('desc') },
        { text: 'Quitar orden', disabled: !col.sortOrder, onItemClick: () => ordenar(undefined) },
      );
    }
    if (this.groupingOpc()?.contextMenuEnabled() || this.groupPanelOpc()?.visible()) {
      const agrupada = col.groupIndex != null && col.groupIndex >= 0;
      items.push(
        agrupada
          ? { text: 'Desagrupar', beginGroup: true, onItemClick: () => this.cambiarColumna(col.clave, { groupIndex: undefined }) }
          : {
              text: 'Agrupar por esta columna',
              beginGroup: true,
              onItemClick: () => this.cambiarColumna(col.clave, { groupIndex: this.gruposActivos().length }),
            },
        { text: 'Desagrupar todo', disabled: !this.gruposActivos().length, onItemClick: () => this.clearGrouping() },
      );
    }
    if (this.fixingOpc()?.enabled()) {
      items.push({
        text: 'Fijar',
        beginGroup: true,
        items: [
          {
            text: 'A la izquierda',
            selected: col.fixed && col.fixedPosition !== 'right',
            onItemClick: () => this.cambiarColumna(col.clave, { fixed: true, fixedPosition: 'left' }),
          },
          {
            text: 'A la derecha',
            selected: col.fixed && col.fixedPosition === 'right',
            onItemClick: () => this.cambiarColumna(col.clave, { fixed: true, fixedPosition: 'right' }),
          },
          { text: 'Soltar', disabled: !col.fixed, onItemClick: () => this.cambiarColumna(col.clave, { fixed: false }) },
        ],
      });
    }
    return items;
  }

  // ---------- Fila de filtro ----------
  private static readonly OPERACIONES: Record<OperacionDeFiltro, { simbolo: string; texto: string }> = {
    contains: { simbolo: '∋', texto: 'Contiene' },
    notcontains: { simbolo: '∌', texto: 'No contiene' },
    startswith: { simbolo: 'A…', texto: 'Comienza con' },
    endswith: { simbolo: '…Z', texto: 'Termina con' },
    '=': { simbolo: '=', texto: 'Igual a' },
    '<>': { simbolo: '≠', texto: 'Distinto de' },
    '<': { simbolo: '<', texto: 'Menor que' },
    '>': { simbolo: '>', texto: 'Mayor que' },
    '<=': { simbolo: '≤', texto: 'Menor o igual a' },
    '>=': { simbolo: '≥', texto: 'Mayor o igual a' },
  };

  private readonly tiposFiltro = computed(() => {
    const datos = this.datos();
    return new Map(
      this.columnas().map((col) => {
        const muestra = datos.find((d) => valorDe(col, d) != null);
        return [col.clave, tipoDeFiltro(col, muestra === undefined ? undefined : valorDe(col, muestra))];
      }),
    );
  });

  protected tipoFiltro(col: Columna): TipoDeFiltro {
    return this.tiposFiltro().get(col.clave) ?? 'texto';
  }

  protected operacion(col: Columna): OperacionDeFiltro {
    return this.filtrosFila().get(col.clave)?.operacion ?? operacionPorDefecto(col, this.tipoFiltro(col));
  }

  protected valorFiltroFila(col: Columna): any {
    return this.filtrosDeFila().get(col.clave)?.valor ?? null;
  }

  protected simboloOperacion(col: Columna): { simbolo: string; texto: string } {
    return JicDataGrid.OPERACIONES[this.operacion(col)];
  }

  protected menuOperaciones(col: Columna): { id: OperacionDeFiltro | ''; text: string }[] {
    const ops = operacionesDe(col, this.tipoFiltro(col)).map((id) => ({
      id,
      text: `${JicDataGrid.OPERACIONES[id].simbolo}  ${JicDataGrid.OPERACIONES[id].texto}`,
    }));
    return [...ops, { id: '', text: this.filterRowOpc()?.resetOperationText() ?? 'Restablecer' }];
  }

  protected opcionesFiltroLookup(col: Columna): { v: any; t: string }[] {
    if (this.tipoFiltro(col) === 'booleano')
      return [
        { v: true, t: col.trueText },
        { v: false, t: col.falseText },
      ];
    return [...(this.mapasLookup().get(col.clave) ?? new Map())].map(([v, t]) => ({ v, t }));
  }

  protected fijarFiltroFila(col: Columna, valor: any): void {
    const m = new Map(this.filtrosFila());
    m.set(col.clave, { operacion: this.operacion(col), valor });
    this.filtrosFila.set(m);
  }

  protected elegirOperacion(col: Columna, id: OperacionDeFiltro | ''): void {
    const m = new Map(this.filtrosFila());
    if (id) m.set(col.clave, { operacion: id, valor: this.valorFiltroFila(col) });
    else m.set(col.clave, { operacion: operacionPorDefecto(col, this.tipoFiltro(col)), valor: null });
    this.filtrosFila.set(m);
  }

  // ---------- Filtro de encabezado ----------
  protected valoresDeFiltro = computed(() => {
    const col = this.filtroAbierto();
    if (!col) return [];
    // Los valores posibles con los demás filtros puestos, como DevExtreme.
    const otros = new Map(this.filtrosEncabezado());
    otros.delete(col.clave);
    const filas = filtrar(
      this.datos(),
      this.columnas(),
      { filtro: this.filtro(), busqueda: this.busqueda(), filtrosDeEncabezado: otros, filtrosDeFila: this.filtrosDeFila() },
      this.textoLookup,
    );
    const textos = [...new Set(filas.map((f) => this.textoCelda(col, f)))];
    const orden = ordenar(
      textos.map((t) => ({ t })),
      [
        {
          ...col,
          calculateCellValue: undefined,
          calculateSortValue: undefined,
          dataField: 't',
          sortOrder: 'asc',
          groupIndex: undefined,
          dataType: 'string',
        } as Columna,
      ],
    ).map((x) => x.t);
    const buscado = this.buscarEnFiltro().trim().toLocaleLowerCase();
    return buscado ? orden.filter((t) => t.toLocaleLowerCase().includes(buscado)) : orden;
  });

  protected abrirFiltro(col: Columna, event: Event): void {
    event.stopPropagation();
    this.anclaFiltro = event.currentTarget as HTMLElement;
    this.filtroAbierto.set(col);
    this.buscarEnFiltro.set('');
    this.elegidosEnFiltro.set(new Set(this.filtrosEncabezado().get(col.clave) ?? []));
    this.desplegableFiltro.abrir();
  }

  protected alternarEnFiltro(t: string): void {
    this.elegidosEnFiltro.update((s) => {
      const n = new Set(s);
      if (n.has(t)) n.delete(t);
      else n.add(t);
      return n;
    });
  }

  protected aplicarFiltro(): void {
    const col = this.filtroAbierto();
    if (col) {
      const m = new Map(this.filtrosEncabezado());
      if (this.elegidosEnFiltro().size) m.set(col.clave, new Set(this.elegidosEnFiltro()));
      else m.delete(col.clave);
      this.filtrosEncabezado.set(m);
    }
    this.desplegableFiltro.cerrar();
  }

  protected cancelarFiltro(): void {
    this.desplegableFiltro.cerrar();
  }

  // ---------- Ancho de columnas ----------
  protected empezarAncho(p: Pintada, event: PointerEvent): void {
    if (!p.col) return;
    event.preventDefault();
    event.stopPropagation();
    const th = (event.target as HTMLElement).closest('th') as HTMLElement;
    const inicio = event.clientX;
    const base = th.getBoundingClientRect().width;
    const clave = p.col.clave;
    const minimo = p.col.minWidth ?? this.columnMinWidth() ?? 40;
    const mover = (e: PointerEvent) => this.cambiarColumna(clave, { width: Math.max(minimo, Math.round(base + e.clientX - inicio)) });
    const soltar = () => {
      document.removeEventListener('pointermove', mover);
      document.removeEventListener('pointerup', soltar);
    };
    document.addEventListener('pointermove', mover);
    document.addEventListener('pointerup', soltar);
  }

  protected alternarColumna(col: Columna): void {
    this.cambiarColumna(col.clave, { visible: !col.visible });
  }

  protected columnasDelSelector = computed(() => this.columnas().filter((c) => c.showInColumnChooser && c.type !== 'buttons'));

  protected irAPagina(p: number): void {
    this.pagina.set(Math.max(0, Math.min(this.paginas() - 1, p)));
    this.cuerpo().nativeElement.scrollTop = 0;
  }

  protected cambiarTamano(t: number | 'all'): void {
    this.tamanoPagina.set(t === 'all' ? Number.MAX_SAFE_INTEGER : t);
    this.pagina.set(0);
  }

  protected tamanosDePagina = computed<(number | 'all')[]>(() => {
    const dados = this.pagerOpc()?.allowedPageSizes();
    return Array.isArray(dados) ? dados : [10, 20, 50];
  });

  protected pagerVisible = computed(() => {
    const v = this.pagerOpc()?.visible() ?? 'auto';
    return this.paginar() && (v === true || (v === 'auto' && this.paginas() > 1));
  });

  protected textoInfo(): string {
    return (this.pagerOpc()?.infoText() ?? 'Página {0} de {1} ({2} registros)')
      .replace('{0}', String(this.pagina() + 1))
      .replace('{1}', String(this.paginas()))
      .replace('{2}', String(this.filtrados().length));
  }

  protected cargaVisible = computed(() => {
    const e = this.loadPanelOpc()?.enabled() ?? 'auto';
    return this.cargando() && e !== false;
  });

  // ---------- Interno ----------
  claveDe(dato: any): any {
    const k = this.keyExpr() ?? this.fuente?.key();
    if (!k) return dato;
    if (Array.isArray(k)) return Object.fromEntries(k.map((c) => [c, leerCampo(dato, c)]));
    return leerCampo(dato, k);
  }

  private async cargarDe(fuente: unknown, recargar = false): Promise<void> {
    if (Array.isArray(fuente)) {
      this.fuente = null;
      this.datos.set([...fuente]);
      this.listo();
      return;
    }
    const ds = fuente instanceof DataSource ? fuente : aDataSource(fuente);
    this.fuente = ds;
    if (!ds) {
      this.datos.set([]);
      return;
    }
    // La grilla pagina y filtra sola: pide todo al store, como DevExtreme sin remoteOperations.
    ds.paginate(false);
    this.cargando.set(true);
    try {
      const datos = recargar || !ds.isLoaded() ? await ds.reload() : ds.items();
      if (this.fuente === ds) this.datos.set([...datos]);
    } finally {
      if (this.fuente === ds) this.cargando.set(false);
      this.listo();
    }
  }

  private listo(): void {
    queueMicrotask(() => this.onContentReady.emit({ component: this, element: this.elemento }));
  }

  private async cargarLookup(c: Columna): Promise<void> {
    const l = c.lookup!;
    const fuente = l.dataSource;
    const lista: any[] | undefined = Array.isArray(fuente)
      ? fuente
      : typeof fuente === 'function'
        ? undefined
        : await aDataSource(fuente, { paginate: false })?.load();
    if (!lista) return;
    const texto = (i: any) => {
      const d = l.displayExpr;
      const v = typeof d === 'function' ? d(i) : d ? leerCampo(i, d) : i;
      return v == null ? '' : String(v);
    };
    const mapa = new Map(lista.map((i) => [l.valueExpr ? leerCampo(i, l.valueExpr) : i, texto(i)]));
    this.mapasLookup.update((m) => new Map(m).set(c.clave, mapa));
  }

  private columnaPor(id: string | number): Columna | undefined {
    const cols = this.columnas();
    return typeof id === 'number' ? cols[id] : cols.find((c) => c.clave === id || c.dataField === id || c.name === id || c.caption === id);
  }

  private cambiarColumna(clave: string, cambio: Partial<Columna>): void {
    this.cambios.update((m) => new Map(m).set(clave, { ...(m.get(clave) ?? {}), ...cambio }));
  }

  private columnaDondeVa(t: Total): string {
    const nombre = t.showInColumn ?? t.column;
    return this.columnas().find((c) => c.clave === nombre || c.dataField === nombre || c.name === nombre)?.clave ?? nombre ?? '';
  }

  private clavesDeGrupo(): string[] {
    const salida: string[] = [];
    const recorrer = (gs: readonly Grupo[]) => gs.forEach((g) => (salida.push(g.clave), recorrer(g.hijos)));
    recorrer(this.grupos());
    return salida;
  }

  private filaVisible(r: Renglon, i: number, columnas: Columna[]): FilaVisible {
    if (r.tipo === 'grupo') {
      return {
        rowType: 'group',
        rowIndex: i,
        key: [r.grupo.valor],
        data: { key: r.grupo.valor, items: r.grupo.filas },
        values: [],
        groupIndex: r.grupo.nivel,
        isExpanded: r.expandido,
      };
    }
    return {
      rowType: 'data',
      rowIndex: i,
      key: r.clave,
      data: r.dato,
      values: columnas.map((c) => (c.type ? undefined : valorDe(c, r.dato))),
      isSelected: this.seleccion().has(r.clave),
    };
  }

  private enfocar(clave: any, indice?: number): void {
    if (igual(clave, this.enfocada())) return;
    const i = indice ?? this.getRowIndexByKey(clave);
    const r = this.enPagina()[i];
    const fila = r ? this.filaVisible(r, i, this.getVisibleColumns()) : undefined;
    const cambiando = {
      component: this,
      element: this.elemento,
      row: fila,
      rowIndex: i,
      rowElement: this.getRowElement(i)?.[0],
      cancel: false,
    };
    this.onFocusedRowChanging.emit(cambiando);
    if (cambiando.cancel) return;
    this.enfocada.set(clave);
    this.focusedRowKey.set(clave);
    this.focusedRowIndex.set(i);
    this.onFocusedRowChanged.emit({
      component: this,
      element: this.elemento,
      row: fila,
      rowIndex: i,
      rowElement: this.getRowElement(i)?.[0],
    });
  }

  private seleccionarAlTocar(r: Renglon & { tipo: 'dato' }, event: MouseEvent): void {
    const modo = this.modoSeleccion();
    if (modo === 'single') {
      if (!this.seleccion().has(r.clave)) this.fijarSeleccion([r.clave]);
      return;
    }
    if (modo !== 'multiple') return;
    const casillas = this.selectionOpc()?.showCheckBoxesMode() ?? 'onClick';
    // Con las casillas a la vista sólo la casilla tilda: tocar la fila para abrirla la tildaba sin querer (usuario,
    // 2026-12-27). Marcar con toda la fila queda para los ítems de Control de accesos.
    if (casillas === 'always') return;
    const s = new Set(this.seleccion());
    if (event.ctrlKey || event.metaKey) {
      if (s.has(r.clave)) s.delete(r.clave);
      else s.add(r.clave);
      this.fijarSeleccion([...s]);
    } else if (casillas === 'onClick' || casillas === 'none') {
      this.fijarSeleccion([r.clave]);
    }
  }

  private fijarSeleccion(claves: any[]): void {
    const antes = this.seleccion();
    const nuevas = [...new Set(claves)];
    const despues = new Set(nuevas);
    const agregadas = nuevas.filter((k) => !antes.has(k));
    const quitadas = [...antes].filter((k) => !despues.has(k));
    if (!agregadas.length && !quitadas.length) return;
    this.selectedRowKeys.set(nuevas);
    this.onSelectionChanged.emit({
      component: this,
      element: this.elemento,
      selectedRowKeys: nuevas,
      selectedRowsData: this.getSelectedRowsData(),
      currentSelectedRowKeys: agregadas,
      currentDeselectedRowKeys: quitadas,
    });
  }

  private traerALaVista(clave: any): void {
    requestAnimationFrame(() => {
      const i = this.getRowIndexByKey(clave);
      if (i < 0) return;
      const cuerpo = this.cuerpo().nativeElement;
      const fila = cuerpo.querySelector<HTMLElement>(`tr[data-indice="${i}"]`);
      if (fila) fila.scrollIntoView?.({ block: 'nearest' });
      else if (this.virtual()) cuerpo.scrollTop = i * this.altoFila() - cuerpo.clientHeight / 2;
    });
  }

  private medirTopes(): void {
    const naturales = this.columnasDeCelda().filter((p) => p.natural && p.col?.maxWidth != null);
    if (!naturales.length) return;
    const encabezados = this.cuerpo().nativeElement.querySelectorAll<HTMLElement>('thead th[data-clave]');
    const anchos = new Map(Array.from(encabezados, (th) => [th.dataset['clave'], th.getBoundingClientRect().width]));
    const pasan = naturales.filter((p) => (anchos.get(p.clave) ?? 0) > p.col!.maxWidth! + 0.5);
    if (pasan.length) this.topadas.set(new Set([...this.topadas(), ...pasan.map((p) => p.clave)]));
  }

  private medirFijas(): void {
    const cuerpo = this.cuerpo().nativeElement;
    const encabezados = Array.from(cuerpo.querySelectorAll<HTMLElement>('thead th[data-clave]'));
    if (!encabezados.length) return;
    const pintadas = this.columnasPintadas();
    const anchos = new Map(encabezados.map((th) => [th.dataset['clave']!, th.getBoundingClientRect().width]));
    const m = new Map<string, number>();
    let izquierda = 0;
    for (const p of pintadas) {
      if (p.fija !== 'left') continue;
      m.set(p.clave, izquierda);
      izquierda += anchos.get(p.clave) ?? 0;
    }
    let derecha = 0;
    for (const p of [...pintadas].reverse()) {
      if (p.fija !== 'right') continue;
      m.set(p.clave, derecha);
      derecha += anchos.get(p.clave) ?? 0;
    }
    const antes = this.desplazamientos();
    if (m.size !== antes.size || [...m].some(([k, v]) => antes.get(k) !== v)) this.desplazamientos.set(m);
  }

  private medirFila(): void {
    const fila = this.cuerpo().nativeElement.querySelector<HTMLElement>('tbody tr.dato');
    const alto = fila?.getBoundingClientRect().height;
    if (alto && Math.abs(alto - this.altoFila()) > 1) this.altoFila.set(alto);
  }
}

/** Botones de edición (`edit`, `delete`, `save`, `cancel`): llegan con la edición (fase 4). */
const ICONO_DE_COMANDO: Record<string, string> = { edit: 'edit', delete: 'trash', save: 'save', cancel: 'revert', undelete: 'revert' };
/** El texto de cada comando: su clave en `editing.texts` y el de DevExtreme en español. */
const TEXTO_DE_COMANDO: Record<string, [string, string]> = {
  edit: ['editRow', 'Editar'],
  delete: ['deleteRow', 'Eliminar'],
  save: ['saveRowChanges', 'Guardar'],
  cancel: ['cancelRowChanges', 'Cancelar'],
  undelete: ['undeleteRow', 'Recuperar'],
};

function esPredefinido(b: BotonDeColumna): boolean {
  return !!b.name && ['edit', 'delete', 'save', 'cancel', 'undelete'].includes(b.name) && !b.onClick;
}

function evaluar<T>(v: boolean | ((e: T) => boolean) | undefined, e: T, porDefecto: boolean): boolean {
  if (v === undefined) return porDefecto;
  return typeof v === 'function' ? !!v(e) : v;
}

function igual(a: any, b: any): boolean {
  if (a === b) return true;
  if (a && b && typeof a === 'object' && typeof b === 'object') return JSON.stringify(a) === JSON.stringify(b);
  return false;
}

function itemBase(location: string): Omit<ItemDeBarra, 'widget' | 'options' | 'contenido'> {
  return {
    location: () => location,
    locateInMenu: () => 'auto',
    text: () => undefined,
    name: () => undefined,
    showText: () => 'inMenu',
    visible: () => true,
    disabled: () => false,
    cssClass: () => undefined,
    menuItemTemplate: () => undefined,
    template: () => undefined,
    plantilla: () => undefined,
  };
}

function itemBoton(location: string, opciones: Record<string, unknown>): ItemDeBarra {
  const o = { stylingMode: 'text', ...opciones };
  return { ...itemBase(location), widget: () => 'dxButton', options: () => o, contenido: () => null };
}

function itemPlantilla(location: string, plantilla: () => TemplateRef<unknown>): ItemDeBarra {
  return { ...itemBase(location), locateInMenu: () => 'never', widget: () => undefined, options: () => undefined, contenido: plantilla };
}

export const JicDataGridModule = [
  JicDataGrid,
  JicColumn,
  JicColumnButton,
  JicLookup,
  JicGridScrolling,
  JicGridColumnChooser,
  JicGridSearchPanel,
  JicGridSearch,
  JicGridExport,
  JicGridHeaderFilter,
  JicGridFilterRow,
  JicGridColumnFixing,
  JicGridEditing,
  JicGridMasterDetail,
  JicGridEditPopup,
  JicGridEditForm,
  JicValidationRule,
  JicGridSorting,
  JicGridGrouping,
  JicGridGroupPanel,
  JicGridToolbar,
  JicGridLoadPanel,
  JicGridPaging,
  JicGridPager,
  JicGridSelection,
  JicGridSummary,
  JicTotalItem,
  JicGroupItem,
  JicItem,
  JicFormLabel,
  JicTemplate,
] as const;
/** `DxTreeListModule`: el árbol es la misma grilla con `parentIdExpr` (`<jic-tree-list>`). */
export const JicTreeListModule = JicDataGridModule;
