import { Directive, TemplateRef, booleanAttribute, contentChild, contentChildren, input } from '@angular/core';
import { Pantalla } from '../form/opciones';
import { JicItem } from '../nucleo/item';
import { Formato } from './columna';

/* eslint-disable @typescript-eslint/no-explicit-any -- como DevExtreme: opciones abiertas. */

// Cada `<jico-…>` de la grilla con los atributos que HSCloud usa. Los nombres nuevos de DevExtreme (`dxo-data-grid-…`) van en el mismo
// selector, así que las dos formas migran igual.

@Directive({ selector: 'jico-scrolling, jico-data-grid-scrolling' })
export class JicGridScrolling {
  readonly mode = input<'standard' | 'virtual' | 'infinite' | (string & {})>('standard');
  readonly rowRenderingMode = input<string | undefined>();
  readonly columnRenderingMode = input<string | undefined>();
  readonly showScrollbar = input<string | undefined>();
  readonly useNative = input<boolean | string | undefined>();
}

@Directive({ selector: 'jico-column-chooser, jico-data-grid-column-chooser' })
export class JicGridColumnChooser {
  readonly enabled = input(false);
  readonly mode = input<'select' | 'dragAndDrop' | (string & {})>('dragAndDrop');
  readonly title = input('Columnas');
  readonly emptyPanelText = input<string | undefined>();
}

@Directive({ selector: 'jico-search-panel, jico-data-grid-search-panel' })
export class JicGridSearchPanel {
  readonly visible = input(false);
  readonly placeholder = input('Buscar...');
  readonly width = input<number | string | undefined>(180);
  readonly text = input<string | undefined>();
  readonly highlightSearchText = input(true);
}

@Directive({ selector: 'jico-export, jico-data-grid-export' })
export class JicGridExport {
  readonly enabled = input(false);
  readonly formats = input<string[]>(['xlsx']);
  readonly allowExportSelectedData = input(false);
  readonly fileName = input<string | undefined>();
}

export type ModoDeEdicion = 'row' | 'cell' | 'batch' | 'popup' | 'form';
type PorFila = boolean | ((e: { component: any; row: any }) => boolean);

/** `<dxo-popup>` dentro de `<dxo-editing>`: el popup de los modos popup; sus `jici-…-toolbar-item` reemplazan Guardar/Cancelar. */
@Directive({ selector: 'jico-popup, jico-data-grid-editing-popup' })
export class JicGridEditPopup {
  readonly title = input<string>('');
  readonly showTitle = input(true);
  readonly width = input<number | string>(600);
  readonly height = input<number | string>('auto');
  readonly maxWidth = input<number | string>();
  readonly maxHeight = input<number | string>('90vh');
  readonly fullScreen = input(false);
  readonly items = contentChildren(JicItem);
}

/** `<dxo-form>` dentro de `<dxo-editing>`: los ítems y columnas del formulario de los modos popup y form. */
@Directive({ selector: 'jico-form, jico-data-grid-editing-form' })
export class JicGridEditForm {
  readonly colCount = input<number | 'auto'>(2);
  readonly colCountByScreen = input<Partial<Record<Pantalla, number>>>();
  readonly labelLocation = input<'left' | 'top' | 'right'>('left');
  readonly labelMode = input<'outside' | 'floating' | 'static' | 'hidden'>('outside');
  readonly showColonAfterLabel = input(true);
  readonly items = contentChildren(JicItem);
}

/** `<dxo-editing>`: qué se puede editar y cómo. */
@Directive({ selector: 'jico-editing, jico-data-grid-editing' })
export class JicGridEditing {
  readonly mode = input<ModoDeEdicion | (string & {})>('row');
  readonly allowUpdating = input<PorFila>(false);
  readonly allowAdding = input(false);
  readonly allowDeleting = input<PorFila>(false);
  readonly newRowPosition = input<'first' | 'last' | 'pageTop' | 'pageBottom' | 'viewportTop' | 'viewportBottom' | (string & {})>(
    'viewportTop',
  );
  readonly useIcons = input(false);
  readonly confirmDelete = input(true);
  readonly selectTextOnEditStart = input(false);
  readonly startEditAction = input<'click' | 'dblClick' | (string & {})>('click');
  readonly refreshMode = input<'full' | 'reshape' | 'repaint' | (string & {})>('full');
  readonly texts = input<Record<string, string>>();
  readonly popup = contentChild(JicGridEditPopup);
  readonly form = contentChild(JicGridEditForm);
}

/** `<dxo-master-detail>`: una fila de detalle bajo cada fila, con la plantilla que se nombre (contexto `{ data, key }`). */
@Directive({ selector: 'jico-master-detail' })
export class JicGridMasterDetail {
  readonly enabled = input(false);
  readonly autoExpandAll = input(false);
  readonly template = input<string | TemplateRef<unknown> | undefined>('detail');
}

/** Lo que la edición lee de `<jico-editing>` o de `[editing]="{ … }"`. */
export interface OpcionesDeEdicion {
  mode(): ModoDeEdicion | (string & {});
  allowUpdating(): PorFila;
  allowAdding(): boolean;
  allowDeleting(): PorFila;
  newRowPosition(): string;
  useIcons(): boolean;
  confirmDelete(): boolean;
  selectTextOnEditStart(): boolean;
  startEditAction(): string;
  texts(): Record<string, string> | undefined;
  popup(): JicGridEditPopup | undefined;
  form(): JicGridEditForm | undefined;
}

/** `[editing]` como objeto, con los mismos valores por defecto que `<jico-editing>`. */
export function edicionDeObjeto(o: Partial<Record<keyof OpcionesDeEdicion, unknown>>): OpcionesDeEdicion {
  const v = { ...EDICION_POR_DEFECTO, ...o } as typeof EDICION_POR_DEFECTO;
  return {
    mode: () => v.mode,
    allowUpdating: () => v.allowUpdating,
    allowAdding: () => v.allowAdding,
    allowDeleting: () => v.allowDeleting,
    newRowPosition: () => v.newRowPosition,
    useIcons: () => v.useIcons,
    confirmDelete: () => v.confirmDelete,
    selectTextOnEditStart: () => v.selectTextOnEditStart,
    startEditAction: () => v.startEditAction,
    texts: () => v.texts,
    popup: () => undefined,
    form: () => undefined,
  };
}
const EDICION_POR_DEFECTO = {
  mode: 'row' as string,
  allowUpdating: false as PorFila,
  allowAdding: false,
  allowDeleting: false as PorFila,
  newRowPosition: 'viewportTop',
  useIcons: false,
  confirmDelete: true,
  selectTextOnEditStart: false,
  startEditAction: 'click',
  texts: undefined as Record<string, string> | undefined,
};

/** `<dxo-column-fixing>`: con `enabled`, el menú del encabezado ofrece fijar y soltar columnas. */
@Directive({ selector: 'jico-column-fixing, jico-data-grid-column-fixing' })
export class JicGridColumnFixing {
  readonly enabled = input(false);
}

/** `<dxo-search>`: aceptado. Suelto en la grilla DevExtreme lo ignora; la búsqueda es `jico-search-panel`. */
@Directive({ selector: 'jico-search' })
export class JicGridSearch {
  readonly enabled = input(false);
  readonly timeout = input<number | undefined>();
  readonly mode = input<string | undefined>();
}

/** `<dxo-filter-row>`: una fila bajo el encabezado con un editor por columna y su operación (contiene, =, <…). */
@Directive({ selector: 'jico-filter-row, jico-data-grid-filter-row' })
export class JicGridFilterRow {
  readonly visible = input(false);
  readonly showOperationChooser = input(true);
  /** `auto` filtra al escribir; `onClick` se acepta y también filtra al escribir. */
  readonly applyFilter = input<'auto' | 'onClick' | (string & {})>('auto');
  readonly resetOperationText = input('Restablecer');
}

@Directive({ selector: 'jico-header-filter, jico-data-grid-header-filter' })
export class JicGridHeaderFilter {
  readonly visible = input(false);
  readonly search = input<boolean | { enabled?: boolean } | undefined>();
  readonly allowSearch = input(false);
}

@Directive({ selector: 'jico-sorting, jico-data-grid-sorting' })
export class JicGridSorting {
  readonly mode = input<'none' | 'single' | 'multiple' | (string & {})>('single');
  readonly showSortIndexes = input(true);
}

@Directive({ selector: 'jico-grouping, jico-data-grid-grouping' })
export class JicGridGrouping {
  readonly autoExpandAll = input(true);
  readonly allowCollapsing = input(true);
  readonly contextMenuEnabled = input(false);
  readonly expandMode = input<string | undefined>();
}

@Directive({ selector: 'jico-group-panel, jico-data-grid-group-panel' })
export class JicGridGroupPanel {
  readonly visible = input<boolean | 'auto'>(false);
  readonly emptyPanelText = input('Sin agrupar');
  readonly allowColumnDragging = input(true);
}

@Directive({ selector: 'jico-toolbar, jico-data-grid-toolbar' })
export class JicGridToolbar {
  readonly visible = input<boolean | undefined>();
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly items = contentChildren(JicItem, { descendants: true });
}

@Directive({ selector: 'jico-load-panel, jico-data-grid-load-panel' })
export class JicGridLoadPanel {
  readonly enabled = input<boolean | 'auto'>('auto');
  readonly showPane = input(true);
  readonly showIndicator = input(true);
  readonly text = input('Cargando...');
  readonly shading = input(false);
}

@Directive({ selector: 'jico-paging, jico-data-grid-paging' })
export class JicGridPaging {
  readonly enabled = input(true);
  readonly pageSize = input(20);
  readonly pageIndex = input(0);
}

@Directive({ selector: 'jico-pager, jico-data-grid-pager' })
export class JicGridPager {
  readonly visible = input<boolean | 'auto'>('auto');
  readonly showPageSizeSelector = input(false);
  readonly allowedPageSizes = input<(number | 'all')[] | 'auto'>('auto');
  readonly showInfo = input(false);
  readonly showNavigationButtons = input(false);
  readonly infoText = input('Página {0} de {1} ({2} registros)');
  readonly displayMode = input<string | undefined>();
}

@Directive({ selector: 'jico-selection, jico-data-grid-selection' })
export class JicGridSelection {
  readonly mode = input<'none' | 'single' | 'multiple' | (string & {})>('none');
  readonly showCheckBoxesMode = input<'none' | 'onClick' | 'onLongTap' | 'always' | (string & {})>('onClick');
  readonly selectAllMode = input<'allPages' | 'page' | (string & {})>('allPages');
  readonly allowSelectAll = input(true);
  readonly deferred = input(false);
}

/** Un total (pie de la grilla) o un total de grupo. */
@Directive({ selector: 'jici-total-item, jici-data-grid-total-item' })
export class JicTotalItem {
  readonly column = input<string | undefined>();
  readonly name = input<string | undefined>();
  readonly summaryType = input<'sum' | 'count' | 'min' | 'max' | 'avg' | 'custom' | (string & {})>('count');
  readonly displayFormat = input<string | undefined>();
  readonly valueFormat = input<Formato | undefined>();
  readonly showInColumn = input<string | undefined>();
  readonly alignment = input<string | undefined>();
  readonly cssClass = input<string | undefined>();
  readonly customizeText = input<((info: { value: any; valueText: string }) => string) | undefined>();
}

@Directive({ selector: 'jici-group-item, jici-data-grid-group-item' })
export class JicGroupItem {
  readonly column = input<string | undefined>();
  readonly name = input<string | undefined>();
  readonly summaryType = input<'sum' | 'count' | 'min' | 'max' | 'avg' | 'custom' | (string & {})>('count');
  readonly displayFormat = input<string | undefined>();
  readonly valueFormat = input<Formato | undefined>();
  readonly showInColumn = input<string | undefined>();
  readonly alignByColumn = input(false);
  readonly showInGroupFooter = input(false);
  readonly customizeText = input<((info: { value: any; valueText: string }) => string) | undefined>();
}

@Directive({ selector: 'jico-summary, jico-data-grid-summary' })
export class JicGridSummary {
  readonly calculateCustomSummary = input<((opciones: any) => void) | undefined>();
  readonly recalculateWhileEditing = input(false);
  readonly skipEmptyValues = input(true);
  readonly totalItems = contentChildren(JicTotalItem, { descendants: true });
  readonly groupItems = contentChildren(JicGroupItem, { descendants: true });
}

/** Un total ya leído, de `<jici-total-item>` o `<jici-group-item>`. */
export interface Total {
  column?: string;
  name?: string;
  summaryType: string;
  displayFormat?: string;
  valueFormat?: Formato;
  showInColumn?: string;
  alignByColumn?: boolean;
  showInGroupFooter?: boolean;
  customizeText?: (info: { value: any; valueText: string }) => string;
}

export function leerTotal(t: JicTotalItem | JicGroupItem): Total {
  return {
    column: t.column(),
    name: t.name(),
    summaryType: t.summaryType(),
    displayFormat: t.displayFormat(),
    valueFormat: t.valueFormat(),
    showInColumn: t.showInColumn(),
    alignByColumn: t instanceof JicGroupItem ? t.alignByColumn() || t.showInGroupFooter() : true,
    showInGroupFooter: t instanceof JicGroupItem ? t.showInGroupFooter() : false,
    customizeText: t.customizeText(),
  };
}
