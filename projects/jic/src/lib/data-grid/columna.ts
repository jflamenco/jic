import { Directive, TemplateRef, booleanAttribute, contentChild, contentChildren, input } from '@angular/core';
import { leerCampo } from '../datos/consulta';
import { FormatoNumero, aFecha, formatearFecha, formatearNumero } from '../nucleo/formato';
import { ValidationRule } from '../validacion/reglas';
import { JicValidationRule } from '../validacion/validator';

/* eslint-disable @typescript-eslint/no-explicit-any -- como DevExtreme: las filas y los valores de una columna no tienen tipo. */

export type Alineacion = 'left' | 'center' | 'right';
export type TipoDeDato = 'string' | 'number' | 'date' | 'datetime' | 'boolean' | 'object';
export type Formato = string | { type?: string; precision?: number; formatter?: (v: any) => string } | ((v: any) => string);

/** `<jico-lookup>` dentro de una columna: muestra el texto de otra lista en vez del valor. */
@Directive({ selector: 'jico-lookup, jico-column-lookup, jico-data-grid-column-lookup' })
export class JicLookup {
  readonly dataSource = input<any>();
  readonly valueExpr = input<string | undefined>();
  readonly displayExpr = input<string | ((item: any) => string) | undefined>();
  readonly allowClearing = input(false);
}

/** `<jici-button>` en una columna `type="buttons"`. */
@Directive({ selector: 'jici-button, jici-column-button, jici-data-grid-button' })
export class JicColumnButton {
  readonly name = input<string | undefined>();
  readonly icon = input<string | undefined>();
  readonly text = input<string | undefined>();
  readonly hint = input<string | undefined>();
  readonly type = input<string | undefined>();
  readonly stylingMode = input<string | undefined>();
  readonly cssClass = input<string | undefined>();
  readonly visible = input<boolean | ((e: { row: FilaVisible; column: Columna }) => boolean)>(true);
  readonly disabled = input<boolean | ((e: { row: FilaVisible; column: Columna }) => boolean)>(false);
  readonly onClick = input<((e: any) => void) | undefined>();
  readonly template = input<string | TemplateRef<unknown> | undefined>();
}

/**
 * `<jici-column>`: los mismos atributos que `dxi-column`. La grilla lee estos inputs; nada se calcula aquí.
 * `allowEditing`, `validationRules`, `editorOptions`… se aceptan para que la pantalla compile y se usarán con la edición.
 */
@Directive({ selector: 'jici-column, jici-data-grid-column' })
export class JicColumn {
  readonly dataField = input<string | undefined>();
  readonly name = input<string | undefined>();
  readonly caption = input<string | undefined>();
  readonly type = input<'buttons' | 'selection' | 'adaptive' | (string & {}) | undefined>();
  readonly dataType = input<TipoDeDato | (string & {}) | undefined>();
  readonly format = input<Formato | undefined>();
  readonly alignment = input<Alineacion | (string & {}) | undefined>();
  readonly width = input<number | string | undefined>();
  readonly minWidth = input<number | undefined>();
  /** El ancho de su contenido sin pasar de aquí (DevExtreme no lo tiene): lo que no cabe baja de línea o se corta. */
  readonly maxWidth = input<number | undefined>();
  readonly visible = input(true);
  readonly visibleIndex = input<number | undefined>();
  readonly hidingPriority = input<number | undefined>();
  readonly fixed = input(false, { transform: booleanAttribute });
  readonly fixedPosition = input<'left' | 'right' | (string & {})>('left');
  readonly cssClass = input<string | undefined>();
  readonly cellTemplate = input<string | TemplateRef<unknown> | undefined>();
  readonly headerCellTemplate = input<string | TemplateRef<unknown> | undefined>();
  readonly groupCellTemplate = input<string | TemplateRef<unknown> | undefined>();
  readonly calculateCellValue = input<((data: any) => any) | undefined>();
  readonly calculateDisplayValue = input<string | ((data: any) => any) | undefined>();
  readonly calculateSortValue = input<string | ((data: any) => any) | undefined>();
  readonly customizeText = input<((info: { value: any; valueText: string; target: string }) => string) | undefined>();
  readonly sortOrder = input<'asc' | 'desc' | (string & {}) | undefined>();
  readonly sortIndex = input<number | undefined>();
  readonly groupIndex = input<number | undefined>();
  readonly allowSorting = input(true);
  readonly allowFiltering = input(true);
  readonly filterOperations = input<string[] | undefined>();
  readonly selectedFilterOperation = input<string | undefined>();
  readonly filterValue = input<any>();
  readonly allowHeaderFiltering = input(true);
  readonly allowSearch = input(true);
  readonly allowExporting = input(true);
  readonly allowResizing = input(true);
  readonly allowHiding = input(true);
  readonly showInColumnChooser = input(true);
  readonly showWhenGrouped = input(false);
  readonly encodeHtml = input(true);
  readonly hint = input<string | undefined>();
  readonly trueText = input('Sí');
  readonly falseText = input('No');
  // Edición
  readonly allowEditing = input(true);
  readonly editorOptions = input<any>();
  readonly validationRules = input<ValidationRule[] | undefined>();
  readonly setCellValue = input<((newData: any, value: any, current: any) => any) | undefined>();
  readonly formItem = input<any>();
  readonly editCellTemplate = input<string | TemplateRef<unknown> | undefined>();

  /** `[lookup]="{ dataSource, valueExpr, displayExpr }"`, o un `<jico-lookup>` adentro. */
  readonly lookup = input<Columna['lookup']>();
  readonly lookupHijo = contentChild(JicLookup);
  readonly buttons = contentChildren(JicColumnButton);
  readonly reglas = contentChildren(JicValidationRule);
}

/** Una columna ya resuelta: lo de `<jici-column>` o de `[columns]`, con lo que el usuario cambió (ancho, orden, visible…). */
export interface Columna {
  indice: number;
  clave: string;
  dataField?: string;
  name?: string;
  caption: string;
  type?: string;
  dataType?: string;
  format?: Formato;
  alignment: Alineacion;
  width?: number | string;
  minWidth?: number;
  maxWidth?: number;
  visible: boolean;
  visibleIndex?: number;
  hidingPriority?: number;
  fixed: boolean;
  fixedPosition: string;
  cssClass?: string;
  cellTemplate?: string | TemplateRef<unknown>;
  headerCellTemplate?: string | TemplateRef<unknown>;
  groupCellTemplate?: string | TemplateRef<unknown>;
  calculateCellValue?: (data: any) => any;
  calculateDisplayValue?: string | ((data: any) => any);
  calculateSortValue?: string | ((data: any) => any);
  customizeText?: (info: { value: any; valueText: string; target: string }) => string;
  sortOrder?: 'asc' | 'desc';
  sortIndex?: number;
  groupIndex?: number;
  allowSorting: boolean;
  allowFiltering: boolean;
  filterOperations?: string[];
  selectedFilterOperation?: string;
  filterValue?: any;
  allowHeaderFiltering: boolean;
  allowSearch: boolean;
  allowExporting: boolean;
  allowResizing: boolean;
  showInColumnChooser: boolean;
  showWhenGrouped: boolean;
  hint?: string;
  trueText: string;
  falseText: string;
  lookup?: { dataSource?: any; valueExpr?: string; displayExpr?: string | ((item: any) => string) };
  buttons: BotonDeColumna[];
  allowEditing: boolean;
  editorOptions?: any;
  validationRules: ValidationRule[];
  setCellValue?: (newData: any, value: any, current: any) => any;
  formItem?: any;
  editCellTemplate?: string | TemplateRef<unknown>;
  /** Cualquier otra opción de `[columns]`, para `columnOption()`. */
  [opcion: string]: unknown;
}

export interface BotonDeColumna {
  name?: string;
  icon?: string;
  text?: string;
  hint?: string;
  type?: string;
  stylingMode?: string;
  cssClass?: string;
  visible?: boolean | ((e: { row: FilaVisible; column: Columna }) => boolean);
  disabled?: boolean | ((e: { row: FilaVisible; column: Columna }) => boolean);
  onClick?: (e: any) => void;
  template?: string | TemplateRef<unknown>;
}

/** La fila como la entregan los eventos y `getVisibleRows()` de DevExtreme. */
export interface FilaVisible {
  rowType: 'data' | 'group' | 'totalFooter';
  rowIndex: number;
  key: any;
  data: any;
  values: any[];
  groupIndex?: number;
  isExpanded?: boolean;
  isSelected?: boolean;
}

export function columnaDesdeDirectiva(c: JicColumn, indice: number): Columna {
  const hijo = c.lookupHijo();
  return normalizar(
    {
      dataField: c.dataField(),
      name: c.name(),
      caption: c.caption(),
      type: c.type(),
      dataType: c.dataType(),
      format: c.format(),
      alignment: c.alignment(),
      width: c.width(),
      minWidth: c.minWidth(),
      maxWidth: c.maxWidth(),
      visible: c.visible(),
      visibleIndex: c.visibleIndex(),
      hidingPriority: c.hidingPriority(),
      fixed: c.fixed(),
      fixedPosition: c.fixedPosition(),
      cssClass: c.cssClass(),
      cellTemplate: c.cellTemplate(),
      headerCellTemplate: c.headerCellTemplate(),
      groupCellTemplate: c.groupCellTemplate(),
      calculateCellValue: c.calculateCellValue(),
      calculateDisplayValue: c.calculateDisplayValue(),
      calculateSortValue: c.calculateSortValue(),
      customizeText: c.customizeText(),
      sortOrder: c.sortOrder(),
      sortIndex: c.sortIndex(),
      groupIndex: c.groupIndex(),
      allowSorting: c.allowSorting(),
      allowFiltering: c.allowFiltering(),
      filterOperations: c.filterOperations(),
      selectedFilterOperation: c.selectedFilterOperation(),
      filterValue: c.filterValue(),
      allowHeaderFiltering: c.allowHeaderFiltering() && c.allowFiltering(),
      allowSearch: c.allowSearch(),
      allowExporting: c.allowExporting(),
      allowResizing: c.allowResizing(),
      showInColumnChooser: c.showInColumnChooser() && c.allowHiding(),
      showWhenGrouped: c.showWhenGrouped(),
      hint: c.hint(),
      trueText: c.trueText(),
      falseText: c.falseText(),
      lookup: hijo ? { dataSource: hijo.dataSource(), valueExpr: hijo.valueExpr(), displayExpr: hijo.displayExpr() } : c.lookup(),
      allowEditing: c.allowEditing(),
      editorOptions: c.editorOptions(),
      validationRules: [...(c.validationRules() ?? []), ...c.reglas().map((r) => r.regla())],
      setCellValue: c.setCellValue(),
      formItem: c.formItem(),
      editCellTemplate: c.editCellTemplate(),
      buttons: c.buttons().map((b) => ({
        name: b.name(),
        icon: b.icon(),
        text: b.text(),
        hint: b.hint(),
        type: b.type(),
        stylingMode: b.stylingMode(),
        cssClass: b.cssClass(),
        visible: b.visible(),
        disabled: b.disabled(),
        onClick: b.onClick(),
        template: b.template(),
      })),
    },
    indice,
  );
}

/** Completa una columna de `[columns]` (objeto o nombre de campo) con los valores por defecto de DevExtreme. */
export function normalizar(c: string | Record<string, any>, indice: number): Columna {
  const o: Record<string, any> = typeof c === 'string' ? { dataField: c } : c;
  const dataType = o['dataType'];
  const caption = o['caption'] ?? (o['dataField'] ? titulo(o['dataField']) : '');
  const alignment: Alineacion =
    o['alignment'] ??
    (o['type'] === 'buttons' ? 'center' : dataType === 'number' && !o['lookup'] ? 'right' : dataType === 'boolean' ? 'center' : 'left');
  const visible = o['visible'] ?? true;
  return {
    ...o,
    indice,
    clave: o['name'] ?? o['dataField'] ?? `columna-${indice}`,
    caption,
    alignment,
    visible: typeof visible === 'boolean' ? visible : true,
    fixed: !!o['fixed'],
    fixedPosition: o['fixedPosition'] ?? 'left',
    sortOrder: o['sortOrder'] === 'asc' || o['sortOrder'] === 'desc' ? o['sortOrder'] : undefined,
    allowSorting: o['allowSorting'] ?? true,
    allowFiltering: o['allowFiltering'] ?? true,
    allowHeaderFiltering: (o['allowHeaderFiltering'] ?? true) && (o['allowFiltering'] ?? true),
    allowSearch: o['allowSearch'] ?? true,
    allowExporting: o['allowExporting'] ?? true,
    allowResizing: o['allowResizing'] ?? true,
    showInColumnChooser: (o['showInColumnChooser'] ?? true) && (o['allowHiding'] ?? true),
    showWhenGrouped: o['showWhenGrouped'] ?? false,
    trueText: o['trueText'] ?? 'Sí',
    falseText: o['falseText'] ?? 'No',
    buttons: o['buttons'] ?? [],
    allowEditing: o['allowEditing'] ?? true,
    validationRules: o['validationRules'] ?? [],
  } as Columna;
}

/** «fechaCreacion» → «Fecha Creacion», como el caption que DevExtreme arma solo. */
function titulo(campo: string): string {
  const ultimo = campo.split('.').pop() ?? campo;
  return ultimo
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/^./, (l) => l.toUpperCase());
}

/** El valor de la celda: calculateCellValue o el campo. */
export function valorDe(c: Columna, fila: any): any {
  if (c.calculateCellValue) return c.calculateCellValue.call(c, fila);
  return c.dataField ? leerCampo(fila, c.dataField) : undefined;
}

/** El valor por el que se ordena: calculateSortValue, o el valor (las fechas de texto como fechas). */
export function valorDeOrden(c: Columna, fila: any): any {
  const s = c.calculateSortValue;
  const v = typeof s === 'function' ? s.call(c, fila) : typeof s === 'string' ? leerCampo(fila, s) : valorDe(c, fila);
  if ((c.dataType === 'date' || c.dataType === 'datetime') && typeof v === 'string') return aFecha(v)?.getTime() ?? v;
  return v;
}

/**
 * El texto de la celda: calculateDisplayValue, lookup, formato, customizeText, en ese orden, como DevExtreme.
 * `textoLookup` resuelve el lookup (la grilla lo carga aparte).
 */
export function textoDe(c: Columna, fila: any, textoLookup?: (c: Columna, v: any) => string | undefined): string {
  const d = c.calculateDisplayValue;
  if (d) {
    const v = typeof d === 'function' ? d.call(c, fila) : leerCampo(fila, d);
    return personalizar(c, v, v == null ? '' : String(v));
  }
  const v = valorDe(c, fila);
  const lookup = c.lookup && textoLookup ? textoLookup(c, v) : undefined;
  return personalizar(c, v, lookup ?? formatear(c, v));
}

export function formatear(c: Pick<Columna, 'format' | 'dataType' | 'trueText' | 'falseText'>, v: any): string {
  if (v == null || v === '') return '';
  const f = c.format;
  if (c.dataType === 'boolean' || typeof v === 'boolean') return v ? c.trueText : c.falseText;
  if (c.dataType === 'date' || c.dataType === 'datetime' || v instanceof Date) {
    if (typeof f === 'function') return f(aFecha(v));
    const patron = typeof f === 'string' ? f : (f?.type ?? (c.dataType === 'datetime' ? 'dd/MM/yyyy HH:mm' : 'dd/MM/yyyy'));
    return formatearFecha(v, patron) || String(v);
  }
  if (typeof v === 'number') return formatearNumero(v, f as FormatoNumero);
  return typeof f === 'function' ? f(v) : String(v);
}

function personalizar(c: Columna, v: any, texto: string): string {
  return c.customizeText ? c.customizeText.call(c, { value: v, valueText: texto, target: 'row' }) : texto;
}
