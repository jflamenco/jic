import { Directive, booleanAttribute, contentChildren, input } from '@angular/core';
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
