import { Component, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CustomStore } from '../datos/stores';
import { JicDataGrid, JicDataGridModule } from '../data-grid/data-grid';

const esperar = async (f: { whenStable(): Promise<unknown> }) => {
  await f.whenStable();
  await new Promise((r) => setTimeout(r, 20));
  await f.whenStable();
};

const facturas = [
  { id: 1, proveedor: 'Kielsa', fecha: '2026-12-01', monto: 1500.5, pagada: true },
  { id: 2, proveedor: 'Simán', fecha: '2026-11-15', monto: 250, pagada: false },
  { id: 3, proveedor: 'Kielsa', fecha: '2026-12-10', monto: 99.99, pagada: false },
  { id: 4, proveedor: 'Ámbar Médica', fecha: '2026-10-02', monto: 3200, pagada: true },
];

@Component({
  imports: [JicDataGridModule],
  template: `
    <jic-data-grid
      [dataSource]="datos()"
      keyExpr="id"
      [focusedRowEnabled]="true"
      [(focusedRowKey)]="enfocada"
      [(selectedRowKeys)]="elegidas"
      (onRowClick)="clics.set(clics() + 1)"
    >
      <jico-selection [mode]="modoSeleccion()" showCheckBoxesMode="always" />
      <jico-header-filter [visible]="true" />
      <jico-paging [enabled]="paginar()" [pageSize]="2" />
      <jico-pager [showInfo]="true" />
      <jico-summary>
        <jici-total-item column="monto" summaryType="sum" displayFormat="Total: {0}" valueFormat="#,##0.00" />
        <jici-group-item column="monto" summaryType="sum" valueFormat="#,##0.00" [alignByColumn]="true" />
        <jici-group-item column="id" summaryType="count" displayFormat="{0} facturas" />
      </jico-summary>
      <jici-column type="buttons">
        <jici-button icon="edit" hint="Editar" [onClick]="editar" />
        <jici-button icon="print" hint="Imprimir" [onClick]="editar" />
        <jici-button icon="trash" hint="Anular" [onClick]="anular" [visible]="esPendiente" />
        <jici-button icon="copy" hint="Duplicar" [onClick]="editar" />
      </jici-column>
      <jici-column dataField="proveedor" [groupIndex]="agrupar() ? 0 : undefined" />
      <jici-column dataField="fecha" caption="Fecha" dataType="date" sortOrder="asc" />
      <jici-column dataField="monto" caption="Monto" dataType="number" format="#,##0.00" />
      <jici-column dataField="pagada" caption="Pagada" dataType="boolean" [hidingPriority]="0" />
    </jic-data-grid>
  `,
})
class Anfitrion {
  readonly grilla = viewChild.required(JicDataGrid);
  readonly datos = signal<unknown>(facturas);
  readonly agrupar = signal(false);
  readonly paginar = signal(false);
  readonly modoSeleccion = signal<'none' | 'multiple'>('none');
  readonly enfocada = signal<unknown>(undefined);
  readonly elegidas = signal<unknown[] | null | undefined>([]);
  readonly clics = signal(0);
  readonly editados: unknown[] = [];
  readonly anulados: unknown[] = [];
  readonly editar = (e: { row: { data: unknown } }) => this.editados.push(e.row.data);
  readonly anular = (e: { row: { data: unknown } }) => this.anulados.push(e.row.data);
  readonly esPendiente = (e: { row: { data: { pagada: boolean } } }) => !e.row.data.pagada;
}

@Component({
  imports: [JicDataGridModule],
  template: `
    <jic-data-grid [dataSource]="datos" keyExpr="id">
      <jici-column dataField="monto" cellTemplate="caja" />
      <div *jicTemplate="let c of 'caja'"><input /></div>
    </jic-data-grid>
  `,
})
class ConCampoEnCelda {
  readonly datos = facturas;
}

describe('jic-data-grid', () => {
  // Un manejador de plantilla que devuelve false hace preventDefault: la celda dejaba el campo sin poder escribir.
  it('deja escribir en un campo puesto en una celda por plantilla', async () => {
    const f = TestBed.createComponent(ConCampoEnCelda);
    await esperar(f);
    const tecla = new KeyboardEvent('keydown', { key: '7', bubbles: true, cancelable: true });
    (f.nativeElement as HTMLElement).querySelector('tbody input')!.dispatchEvent(tecla);
    expect(tecla.defaultPrevented).toBe(false);
  });

  afterEach(() => document.querySelectorAll('.desplegable').forEach((n) => n.remove()));

  const crear = async () => {
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    const filas = () => Array.from(el.querySelectorAll<HTMLElement>('tbody tr.dato'));
    const textos = (col: number) => filas().map((tr) => tr.querySelectorAll('td[data-col]')[col]?.textContent?.trim());
    const encabezados = () => Array.from(el.querySelectorAll<HTMLElement>('thead th')).map((th) => th.textContent?.trim());
    return { f, el, filas, textos, encabezados, g: f.componentInstance.grilla() };
  };

  it('pinta columnas con formato, orden inicial y caption del campo', async () => {
    const { textos, encabezados, el } = await crear();
    expect(encabezados().slice(1)).toEqual(['Proveedor', 'Fecha', 'Monto', 'Pagada']);
    expect(textos(1)).toEqual(['02/10/2026', '15/11/2026', '01/12/2026', '10/12/2026']);
    expect(textos(2)).toEqual(['3,200.00', '250.00', '1,500.50', '99.99']);
    expect(el.querySelector<HTMLElement>('td[data-col="monto"]')!.style.textAlign).toBe('right');
    expect(el.querySelector('tfoot')?.textContent).toContain('Total: 5,050.49');
  });

  it('ordena al tocar el encabezado y alterna asc/desc', async () => {
    const { f, el, textos } = await crear();
    const titulo = () => el.querySelectorAll<HTMLElement>('thead th .titulo')[2];
    titulo().click();
    await esperar(f);
    expect(textos(2)).toEqual(['99.99', '250.00', '1,500.50', '3,200.00']);
    titulo().click();
    await esperar(f);
    expect(textos(2)).toEqual(['3,200.00', '1,500.50', '250.00', '99.99']);
  });

  it('searchByText filtra sin importar tildes y resalta lo encontrado', async () => {
    const { f, el, textos, g } = await crear();
    g.searchByText('ambar');
    await esperar(f);
    expect(textos(0)).toEqual(['Ámbar Médica']);
    expect(el.querySelector('mark')?.textContent).toBe('Ámbar');
  });

  it('el filtro de encabezado lista los valores y filtra por los elegidos', async () => {
    const { f, el, textos } = await crear();
    (el.querySelector('th[data-clave="proveedor"] .embudo') as HTMLElement).click();
    await esperar(f);
    const opciones = Array.from(document.querySelectorAll<HTMLElement>('.panel-filtro label.item'));
    expect(opciones.map((o) => o.textContent?.trim())).toEqual(['Ámbar Médica', 'Kielsa', 'Simán']);
    (opciones[1].querySelector('input') as HTMLInputElement).click();
    (document.querySelector('.panel-filtro .acciones jic-button button') as HTMLElement).click();
    await esperar(f);
    expect(textos(0)).toEqual(['Kielsa', 'Kielsa']);
    expect(el.querySelector('.embudo.activo')).toBeTruthy();
  });

  it('agrupa sin columnas de sangría, con el total del grupo bajo su columna y plegable', async () => {
    const { f, el, encabezados } = await crear();
    f.componentInstance.agrupar.set(true);
    await esperar(f);
    // El proveedor deja de ser columna: comandos + fecha, monto y pagada; ninguna columna extra de sangría.
    expect(encabezados().length).toBe(4);
    const grupos = Array.from(el.querySelectorAll<HTMLElement>('tr.grupo'));
    expect(grupos.map((g) => g.querySelector('.texto-grupo')?.textContent)).toEqual([
      'Proveedor: Ámbar Médica',
      'Proveedor: Kielsa',
      'Proveedor: Simán',
    ]);
    const kielsa = grupos[1];
    expect(kielsa.querySelector('.totales-sueltos')?.textContent).toBe('2 facturas');
    expect(kielsa.querySelector('.total-grupo')?.textContent?.trim()).toBe('1,600.49');
    expect(el.querySelectorAll('tr.dato').length).toBe(4);
    kielsa.click();
    await esperar(f);
    expect(el.querySelectorAll('tr.dato').length).toBe(2);
  });

  it('la columna de comandos va primera, con dos botones y el resto en ⋮', async () => {
    const { f, el, filas } = await crear();
    const primeraCelda = (tr: HTMLElement) => tr.querySelector('td') as HTMLElement;
    // Fila de Simán (pendiente): 4 comandos visibles → 2 en la fila y ⋮.
    const siman = filas().find((tr) => tr.textContent?.includes('Simán'))!;
    expect(primeraCelda(siman).classList).toContain('comandos');
    const botones = primeraCelda(siman).querySelectorAll('jic-button');
    expect(botones.length).toBe(3);
    (botones[2].querySelector('button') as HTMLElement).click();
    await esperar(f);
    const menu = Array.from(document.querySelectorAll<HTMLElement>('.desplegable button.item'));
    expect(menu.map((b) => b.textContent?.trim())).toEqual(['Anular', 'Duplicar']);
    menu[0].click();
    expect(f.componentInstance.anulados).toEqual([facturas[1]]);
    // Fila pagada: Anular no aplica → tres comandos: 2 + ⋮ con Duplicar.
    const ambar = filas().find((tr) => tr.textContent?.includes('Ámbar'))!;
    (primeraCelda(ambar).querySelector('jic-button button') as HTMLElement).click();
    expect(f.componentInstance.editados).toEqual([facturas[3]]);
    expect(el.querySelector('col')!.style.width).toContain('calc');
  });

  it('elige con casillas, elige todas y avisa por selectedRowKeys', async () => {
    const { f, el } = await crear();
    f.componentInstance.modoSeleccion.set('multiple');
    await esperar(f);
    const casillas = () => Array.from(el.querySelectorAll<HTMLInputElement>('tbody .casilla:not(.solo-ver)'));
    casillas()[0].click();
    await esperar(f);
    expect(f.componentInstance.elegidas()).toEqual([4]);
    (el.querySelector('thead .casilla') as HTMLInputElement).click();
    await esperar(f);
    expect(f.componentInstance.elegidas()?.length).toBe(4);
  });

  it('con casillas siempre visibles, tocar la fila no la tilda: sólo la casilla', async () => {
    const { f, filas } = await crear();
    f.componentInstance.modoSeleccion.set('multiple');
    await esperar(f);
    filas()[1].querySelector<HTMLElement>('td[data-col]')!.click();
    await esperar(f);
    expect(f.componentInstance.elegidas() ?? []).toEqual([]);
    expect(filas()[1].querySelector<HTMLInputElement>('.casilla')!.checked).toBe(false);
  });

  it('enfoca la fila al tocarla y la mueve con las flechas', async () => {
    const { f, el, filas } = await crear();
    filas()[1].click();
    await esperar(f);
    expect(f.componentInstance.enfocada()).toBe(2);
    expect(f.componentInstance.clics()).toBe(1);
    el.querySelector<HTMLElement>('.cuerpo')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await esperar(f);
    expect(f.componentInstance.enfocada()).toBe(1);
    expect(filas()[2].classList).toContain('enfocada');
  });

  it('pagina con el paginador', async () => {
    const { f, el, textos } = await crear();
    f.componentInstance.paginar.set(true);
    await esperar(f);
    expect(textos(0).length).toBe(2);
    expect(el.querySelector('.paginador .info')?.textContent).toBe('Página 1 de 2 (4 registros)');
    el.querySelectorAll<HTMLElement>('.paginador .paginas button')[1].click();
    await esperar(f);
    expect(textos(0)).toEqual(['Kielsa', 'Kielsa']);
  });

  it('carga de un CustomStore y oculta columnas con columnOption', async () => {
    const { f, g, textos, encabezados } = await crear();
    f.componentInstance.datos.set(new CustomStore({ key: 'id', load: async () => facturas.slice(0, 2) }));
    await esperar(f);
    expect(textos(0)).toEqual(['Simán', 'Kielsa']);
    g.columnOption('monto', 'visible', false);
    await esperar(f);
    expect(encabezados()).not.toContain('Monto');
    expect(g.getVisibleRows()[0].values.at(-1)).toBe(false);
  });
});

describe('exportar la grilla', () => {
  it('escribe en la hoja encabezado, grupos con su total, números y fechas de verdad y el pie', async () => {
    const { exportDataGridExcel } = await import('../data-grid/exportar');
    const f = TestBed.createComponent(Anfitrion);
    f.componentInstance.agrupar.set(true);
    await esperar(f);
    const celdas = new Map<string, { value?: unknown; numFmt?: string; font?: unknown }>();
    const uniones: number[][] = [];
    const hoja = {
      getRow: (r: number) => ({ getCell: (c: number) => celdas.get(`${r},${c}`) ?? celdas.set(`${r},${c}`, {}).get(`${r},${c}`)! }),
      getColumn: () => ({ width: 0 }),
      mergeCells: (...a: number[]) => uniones.push(a),
      autoFilter: undefined as unknown,
      views: undefined as unknown,
    };
    const r = await exportDataGridExcel({ component: f.componentInstance.grilla(), worksheet: hoja, autoFilterEnabled: true });
    const fila = (n: number) => [1, 2, 3].map((c) => celdas.get(`${n},${c}`)?.value);
    expect(fila(1)).toEqual(['Fecha', 'Monto', 'Pagada']);
    expect(fila(2)).toEqual(['Proveedor: Ámbar Médica (1) 1 facturas', '3,200.00', null]);
    expect(celdas.get('3,1')?.value).toBeInstanceOf(Date);
    expect(celdas.get('3,2')).toMatchObject({ value: 3200, numFmt: '#,##0.00' });
    expect(celdas.get('3,3')?.value).toBe('Sí');
    expect(fila(r.to.row)).toEqual([null, 'Total: 5,050.49', null]);
    expect(hoja.autoFilter).toEqual({ from: { row: 1, column: 1 }, to: { row: 1, column: 3 } });
  });
});

describe('jic-data-grid con fila de filtro', () => {
  @Component({
    imports: [JicDataGridModule],
    template: `
      <jic-data-grid [dataSource]="datos" keyExpr="id">
        <jico-filter-row [visible]="true" />
        <jici-column dataField="proveedor" />
        <jici-column dataField="monto" dataType="number" selectedFilterOperation=">=" />
        <jici-column dataField="estado">
          <jico-lookup [dataSource]="estados" valueExpr="id" displayExpr="nombre" />
        </jici-column>
        <jici-column dataField="fecha" dataType="date" [allowFiltering]="false" />
      </jic-data-grid>
    `,
  })
  class AnfitrionFiltro {
    readonly grilla = viewChild.required(JicDataGrid);
    readonly pintarCelda = (e: { column: { dataField?: string }; value: unknown; cellElement: HTMLElement }) => {
      if (e.column.dataField === 'estado' && e.value === 'N') e.cellElement.classList.add('pendiente');
    };
    readonly estados = [
      { id: 1, nombre: 'Pendiente' },
      { id: 2, nombre: 'Pagada' },
    ];
    readonly datos = facturas.map((f) => ({ ...f, estado: f.pagada ? 2 : 1 }));
  }

  const proveedores = (el: HTMLElement) => [...el.querySelectorAll('tbody tr.dato td:first-child')].map((td) => td.textContent!.trim());

  it('filtra al escribir, sin tildes, y respeta la operación de cada columna', async () => {
    const f = TestBed.createComponent(AnfitrionFiltro);
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    const celdas = el.querySelectorAll<HTMLElement>('thead tr.fila-filtro th');
    expect(celdas.length).toBe(4);
    expect(celdas[3].querySelector('.filtro-celda')).toBeNull();

    const texto = celdas[0].querySelector<HTMLInputElement>('jic-text-box input')!;
    texto.value = 'ambar';
    texto.dispatchEvent(new Event('input'));
    await esperar(f);
    expect(proveedores(el)).toEqual(['Ámbar Médica']);
    texto.value = '';
    texto.dispatchEvent(new Event('input'));
    await esperar(f);

    expect(celdas[1].querySelector('.operacion')!.textContent).toContain('≥');
    const numero = celdas[1].querySelector<HTMLInputElement>('jic-number-box input')!;
    numero.value = '1000';
    numero.dispatchEvent(new Event('change'));
    await esperar(f);
    expect(proveedores(el)).toEqual(['Kielsa', 'Ámbar Médica']);

    f.componentInstance.grilla().clearFilter();
    await esperar(f);
    expect(proveedores(el).length).toBe(4);
  });
});

describe('jic-data-grid: detalle de fila, [lookup] y [editing] como objetos', () => {
  @Component({
    imports: [JicDataGridModule],
    template: `
      <jic-data-grid
        [dataSource]="datos"
        keyExpr="id"
        [editing]="{ mode: 'cell', allowUpdating: true }"
        [activeStateEnabled]="false"
        (onCellPrepared)="pintarCelda($event)"
      >
        <jico-master-detail [enabled]="true" template="detalle" />
        <jici-column dataField="proveedor" />
        <jici-column dataField="estado" [lookup]="{ dataSource: estados, valueExpr: 'id', displayExpr: 'texto' }" />
        <div *jicTemplate="let d of 'detalle'" class="det">Detalle de {{ d.data.proveedor }}</div>
      </jic-data-grid>
    `,
  })
  class Anfitrion {
    readonly grilla = viewChild.required(JicDataGrid);
    readonly pintarCelda = (e: { column: { dataField?: string }; value: unknown; cellElement: HTMLElement }) => {
      if (e.column.dataField === 'estado' && e.value === 'N') e.cellElement.classList.add('pendiente');
    };
    readonly estados = [
      { id: 'P', texto: 'Pagada' },
      { id: 'N', texto: 'Pendiente' },
    ];
    readonly datos = [
      { id: 1, proveedor: 'Kielsa', estado: 'P' },
      { id: 2, proveedor: 'Simán', estado: 'N' },
    ];
  }

  it('abre y cierra el detalle con la flecha y por la API', async () => {
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelectorAll('.det').length).toBe(0);
    el.querySelector<HTMLButtonElement>('tbody tr[data-indice] button.detalle')!.click();
    await esperar(f);
    expect([...el.querySelectorAll('.det')].map((d) => d.textContent!.trim())).toEqual(['Detalle de Kielsa']);
    await f.componentInstance.grilla().expandRow(2);
    await esperar(f);
    expect(el.querySelectorAll('.det').length).toBe(2);
    expect(f.componentInstance.grilla().isRowExpanded(1)).toBe(true);
    await f.componentInstance.grilla().collapseRow(1);
    await esperar(f);
    expect(el.querySelectorAll('.det').length).toBe(1);
  });

  it('[lookup] muestra el texto y [editing] abre la celda al tocarla', async () => {
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    const celdas = [...el.querySelectorAll<HTMLElement>('tbody tr[data-indice] td[data-col]')];
    expect(celdas.map((c) => c.textContent!.trim())).toEqual(['Kielsa', 'Pagada', 'Simán', 'Pendiente']);
    expect(celdas.map((c) => c.classList.contains('pendiente'))).toEqual([false, false, false, true]);
    celdas[0].click();
    await esperar(f);
    expect(el.querySelector('td.editando input')).not.toBeNull();
  });
});

describe('jic-tree-list: el árbol de cuentas', () => {
  @Component({
    imports: [JicDataGridModule],
    template: `
      <jic-tree-list keyExpr="cuentaId" parentIdExpr="padreId" [rootValue]="null" [dataSource]="cuentas" [autoExpandAll]="false">
        <jici-column dataField="nomenclatura" caption="Código" sortOrder="asc" />
        <jici-column dataField="nombre" caption="Nombre" />
      </jic-tree-list>
    `,
  })
  class Anfitrion {
    readonly grilla = viewChild.required(JicDataGrid);
    readonly cuentas = [
      { cuentaId: 1, padreId: null, nomenclatura: '1', nombre: 'Activo' },
      { cuentaId: 2, padreId: 1, nomenclatura: '1.1', nombre: 'Caja' },
      { cuentaId: 3, padreId: 1, nomenclatura: '1.2', nombre: 'Bancos' },
      { cuentaId: 4, padreId: 3, nomenclatura: '1.2.1', nombre: 'Banco Atlántida' },
      { cuentaId: 5, padreId: null, nomenclatura: '2', nombre: 'Pasivo' },
    ];
  }
  const nombres = (el: HTMLElement) =>
    [...el.querySelectorAll<HTMLElement>('tbody tr[data-indice]')].map((tr) => tr.querySelectorAll('td[data-col]')[1].textContent!.trim());

  it('muestra las raíces, abre ramas con la flecha y con la API, y sangra por nivel', async () => {
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    expect(nombres(el)).toEqual(['Activo', 'Pasivo']);
    el.querySelector<HTMLButtonElement>('button.rama')!.click();
    await esperar(f);
    expect(nombres(el)).toEqual(['Activo', 'Caja', 'Bancos', 'Pasivo']);
    await f.componentInstance.grilla().expandRow(3);
    await esperar(f);
    expect(nombres(el)).toEqual(['Activo', 'Caja', 'Bancos', 'Banco Atlántida', 'Pasivo']);
    const sangrias = [...el.querySelectorAll<HTMLElement>('.sangria')].map((s) => s.style.inlineSize);
    expect(sangrias).toEqual(['0px', '20px', '20px', '40px', '0px']);
    expect(el.querySelectorAll('button.rama').length).toBe(2); // Activo y Bancos tienen hijos
    expect(JicDataGrid.getInstance(el.querySelector('jic-tree-list')!)).toBe(f.componentInstance.grilla());
  });

  it('buscar muestra lo encontrado con sus antepasados, aunque las ramas estén cerradas', async () => {
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    f.componentInstance.grilla().searchByText('Atlántida');
    await esperar(f);
    expect(nombres(f.nativeElement)).toEqual(['Activo', 'Bancos', 'Banco Atlántida']);
  });
});
