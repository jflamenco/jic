import { aFecha } from '../nucleo/formato';
import { Columna, valorDe } from './columna';
import type { JicDataGrid } from './data-grid';

/* eslint-disable @typescript-eslint/no-explicit-any -- exceljs y jsPDF llegan de la app: aquí sólo se usa lo que este código toca. */

/**
 * Exportar la grilla como lo hacen `devextreme/excel_exporter` y `devextreme/pdf_exporter`: lo que se ve (columnas visibles,
 * filtros, orden, grupos y totales). JIC no trae exceljs ni jsPDF: la app pasa la hoja o el documento que ya crea.
 */

/** La celda de la grilla que se está exportando, como `gridCell` de DevExtreme. */
export interface CeldaDeGrilla {
  rowType: 'header' | 'data' | 'group' | 'totalFooter';
  column?: Columna;
  data?: any;
  value?: any;
  text: string;
  groupIndex?: number;
}

type Renglon = ReturnType<JicDataGrid['paraExportar']>['renglones'][number];

/** Lo que se escribe, fila por fila, igual para Excel y PDF. */
function filasDeExportacion(grilla: JicDataGrid, seleccionadas: boolean): { columnas: Columna[]; filas: CeldaDeGrilla[][] } {
  const { columnas, renglones, totales } = grilla.paraExportar(seleccionadas);
  const filas: CeldaDeGrilla[][] = [columnas.map((c) => ({ rowType: 'header', column: c, text: c.caption, value: c.caption }))];
  for (const r of renglones as Renglon[]) {
    if (r.tipo === 'grupo') {
      const { sueltos, porColumna } = grilla.totalesDeGrupo(r.grupo);
      const texto = `${grilla.textoDeGrupo(r.grupo)} (${r.grupo.filas.length})${sueltos ? ` ${sueltos}` : ''}`;
      filas.push(
        columnas.map((c, i) => ({
          rowType: 'group',
          column: c,
          groupIndex: r.grupo.nivel,
          text: i === 0 ? texto : (porColumna.get(c.clave) ?? ''),
          value: i === 0 ? texto : porColumna.get(c.clave),
        })),
      );
      continue;
    }
    filas.push(
      columnas.map((c) => ({ rowType: 'data', column: c, data: r.dato, value: valorDe(c, r.dato), text: grilla.textoCelda(c, r.dato) })),
    );
  }
  if (totales) {
    filas.push(
      columnas.map((c) => ({ rowType: 'totalFooter', column: c, text: (totales.get(c.clave) ?? []).join(' '), value: undefined })),
    );
  }
  return { columnas, filas };
}

/** El formato de número de Excel desde el de la columna: «#,##0.00» sirve tal cual; `{ precision: 2 }` se arma. */
function formatoExcel(c: Columna): string | undefined {
  const f = c.format;
  if (c.dataType === 'date') return 'dd/mm/yyyy';
  if (c.dataType === 'datetime') return 'dd/mm/yyyy hh:mm';
  if (typeof f === 'string' && /[#0]/.test(f)) return f;
  if (f && typeof f === 'object' && 'precision' in f && f.precision != null) {
    const d = f.precision ? `.${'0'.repeat(f.precision)}` : '';
    return f.type === 'percent' ? `0${d}%` : `#,##0${d}`;
  }
  return undefined;
}

/** El valor que va a la celda de Excel: número o fecha de verdad cuando la columna los muestra tal cual; si no, el texto visible. */
function valorExcel(celda: CeldaDeGrilla): any {
  const c = celda.column;
  if (celda.rowType !== 'data' || !c) return celda.text || null;
  if (c.lookup || c.calculateDisplayValue || c.customizeText || typeof c.format === 'function') return celda.text;
  const v = celda.value;
  if (typeof v === 'number') return v;
  if ((c.dataType === 'date' || c.dataType === 'datetime') && v != null) return aFecha(v) ?? celda.text;
  return celda.text || null;
}

export interface ExportarExcelOpciones {
  component: JicDataGrid;
  worksheet: any;
  topLeftCell?: { row: number; column: number };
  autoFilterEnabled?: boolean;
  selectedRowsOnly?: boolean;
  customizeCell?: (e: { gridCell: CeldaDeGrilla; excelCell: any }) => void;
}

/** Como `exportDataGrid` de `devextreme/excel_exporter`, sobre una hoja de exceljs. */
export function exportDataGridExcel(
  o: ExportarExcelOpciones,
): Promise<{ from: { row: number; column: number }; to: { row: number; column: number } }> {
  const hoja = o.worksheet;
  const inicio = o.topLeftCell ?? { row: 1, column: 1 };
  const { columnas, filas } = filasDeExportacion(o.component, !!o.selectedRowsOnly);
  const anchos = columnas.map((c) => Math.max(8, c.caption.length + 2));
  filas.forEach((fila, f) => {
    const filaExcel = hoja.getRow(inicio.row + f);
    fila.forEach((celda, i) => {
      const excelCell = filaExcel.getCell(inicio.column + i);
      excelCell.value = celda.rowType === 'header' ? celda.text : valorExcel(celda);
      const numFmt = celda.rowType === 'data' && celda.column ? formatoExcel(celda.column) : undefined;
      if (numFmt && (typeof excelCell.value === 'number' || excelCell.value instanceof Date)) excelCell.numFmt = numFmt;
      if (celda.rowType !== 'data') excelCell.font = { bold: true };
      const alineacion = celda.rowType === 'group' && i === 0 ? 'left' : celda.column?.alignment;
      if (alineacion && alineacion !== 'left') excelCell.alignment = { horizontal: alineacion };
      if (celda.rowType !== 'group' || i > 0) anchos[i] = Math.min(60, Math.max(anchos[i], celda.text.length + 2));
      o.customizeCell?.({ gridCell: celda, excelCell });
    });
    // La fila de grupo une las celdas hasta la primera que lleva un total.
    if (fila[0]?.rowType === 'group') {
      const hasta = fila.findIndex((c, i) => i > 0 && c.text);
      const ultima = (hasta < 0 ? fila.length : hasta) - 1;
      if (ultima > 0) hoja.mergeCells(inicio.row + f, inicio.column, inicio.row + f, inicio.column + ultima);
    }
  });
  anchos.forEach((a, i) => (hoja.getColumn(inicio.column + i).width = a));
  const fin = { row: inicio.row + filas.length - 1, column: inicio.column + columnas.length - 1 };
  if (o.autoFilterEnabled && columnas.length) hoja.autoFilter = { from: inicio, to: { row: inicio.row, column: fin.column } };
  hoja.views = [{ state: 'frozen', ySplit: inicio.row }];
  return Promise.resolve({ from: inicio, to: fin });
}

/** La celda de PDF que `customizeCell` puede cambiar, como `pdfCell` de DevExtreme. */
export interface CeldaPdf {
  text: string;
  font: { size: number; style?: 'normal' | 'bold' | 'italic' };
  wordWrapEnabled: boolean;
  padding: { top: number; bottom: number; left: number; right: number };
  horizontalAlign: 'left' | 'center' | 'right';
  backgroundColor?: string;
  textColor?: string;
}

export interface ExportarPdfOpciones {
  jsPDFDocument: any;
  component: JicDataGrid;
  columnWidths?: number[];
  margin?: { left?: number; right?: number; top?: number; bottom?: number };
  topLeft?: { x: number; y: number };
  selectedRowsOnly?: boolean;
  /** Aceptado: los grupos van en su propia fila, sin sangría. */
  indent?: number;
  customizeCell?: (e: { gridCell: CeldaDeGrilla; pdfCell: CeldaPdf }) => void;
}

/**
 * Como `exportDataGrid` de `devextreme/pdf_exporter`: la tabla en el documento, con el encabezado repetido en cada página nueva.
 * Las medidas van en las unidades del documento.
 */
export function exportDataGridPdf(o: ExportarPdfOpciones): Promise<void> {
  const doc = o.jsPDFDocument;
  const { columnas, filas } = filasDeExportacion(o.component, !!o.selectedRowsOnly);
  if (!columnas.length) return Promise.resolve();
  const m = { left: 40, right: 40, top: 40, bottom: 40, ...(o.margin ?? {}) };
  const anchoHoja = doc.internal.pageSize.getWidth();
  const altoHoja = doc.internal.pageSize.getHeight();
  const util = anchoHoja - m.left - m.right;
  const anchos = o.columnWidths?.length === columnas.length ? o.columnWidths : columnas.map(() => util / columnas.length);
  const x0 = m.left + (o.topLeft?.x ?? 0);
  let y = m.top + (o.topLeft?.y ?? 0);

  const preparar = (celda: CeldaDeGrilla): CeldaPdf => {
    const fuerte = celda.rowType !== 'data';
    const pdfCell: CeldaPdf = {
      text: celda.text,
      font: { size: 10, style: fuerte ? 'bold' : 'normal' },
      wordWrapEnabled: !!o.component.wordWrapEnabled() || celda.rowType === 'header',
      padding: { top: 4, bottom: 4, left: 5, right: 5 },
      horizontalAlign: (celda.rowType === 'group' ? 'left' : (celda.column?.alignment ?? 'left')) as CeldaPdf['horizontalAlign'],
      backgroundColor: celda.rowType === 'header' ? '#f2f2f2' : celda.rowType === 'group' ? '#f7f7f7' : undefined,
    };
    o.customizeCell?.({ gridCell: celda, pdfCell });
    return pdfCell;
  };

  // Una fila de grupo usa el ancho de las columnas sin total; el resto de las celdas se dibuja normal.
  const tramos = (fila: CeldaDeGrilla[]): { desde: number; hasta: number }[] => {
    if (fila[0]?.rowType !== 'group') return fila.map((_, i) => ({ desde: i, hasta: i }));
    const corte = fila.findIndex((c, i) => i > 0 && c.text);
    const fin = (corte < 0 ? fila.length : corte) - 1;
    return [{ desde: 0, hasta: fin }, ...fila.slice(fin + 1).map((_, k) => ({ desde: fin + 1 + k, hasta: fin + 1 + k }))];
  };

  const dibujar = (fila: CeldaDeGrilla[]): void => {
    const partes = tramos(fila).map((t) => {
      const ancho = anchos.slice(t.desde, t.hasta + 1).reduce((a, b) => a + b, 0);
      const pdfCell = preparar(fila[t.desde]);
      doc.setFont('helvetica', pdfCell.font.style ?? 'normal');
      doc.setFontSize(pdfCell.font.size);
      const libre = ancho - pdfCell.padding.left - pdfCell.padding.right;
      const lineas: string[] = pdfCell.wordWrapEnabled
        ? doc.splitTextToSize(pdfCell.text ?? '', libre)
        : [recortar(doc, pdfCell.text ?? '', libre)];
      // El tamaño de letra va en puntos; scaleFactor dice cuántos puntos tiene una unidad del documento.
      const altoLinea = (pdfCell.font.size * 1.15) / doc.internal.scaleFactor;
      return { t, ancho, pdfCell, lineas, alto: lineas.length * altoLinea + pdfCell.padding.top + pdfCell.padding.bottom, altoLinea };
    });
    const alto = Math.max(...partes.map((p) => p.alto));
    if (y + alto > altoHoja - m.bottom && fila[0]?.rowType !== 'header') {
      doc.addPage();
      y = m.top;
      dibujar(filas[0]);
    }
    let x = x0 + anchos.slice(0, partes[0]?.t.desde ?? 0).reduce((a, b) => a + b, 0);
    for (const p of partes) {
      if (p.pdfCell.backgroundColor) {
        doc.setFillColor(p.pdfCell.backgroundColor);
        doc.rect(x, y, p.ancho, alto, 'F');
      }
      doc.setDrawColor(200);
      doc.setLineWidth(0.5);
      doc.rect(x, y, p.ancho, alto);
      doc.setFont('helvetica', p.pdfCell.font.style ?? 'normal');
      doc.setFontSize(p.pdfCell.font.size);
      doc.setTextColor(p.pdfCell.textColor ?? 0);
      const tx =
        p.pdfCell.horizontalAlign === 'right'
          ? x + p.ancho - p.pdfCell.padding.right
          : p.pdfCell.horizontalAlign === 'center'
            ? x + p.ancho / 2
            : x + p.pdfCell.padding.left;
      p.lineas.forEach((l, k) =>
        doc.text(l, tx, y + p.pdfCell.padding.top + p.altoLinea * (k + 0.8), { align: p.pdfCell.horizontalAlign, baseline: 'alphabetic' }),
      );
      x += p.ancho;
    }
    y += alto;
  };

  for (const fila of filas) dibujar(fila);
  return Promise.resolve();
}

function recortar(doc: any, texto: string, ancho: number): string {
  if (doc.getTextWidth(texto) <= ancho) return texto;
  let t = texto;
  while (t.length > 1 && doc.getTextWidth(`${t}…`) > ancho) t = t.slice(0, -1);
  return `${t}…`;
}
