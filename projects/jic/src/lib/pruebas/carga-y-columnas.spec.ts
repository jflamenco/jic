import { Component, signal, ViewEncapsulation } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { JicLoadPanelModule } from '../load-panel/load-panel';
import { JicDataGridModule } from '../data-grid/data-grid';

const esperar = async (f: { whenStable(): Promise<unknown>; detectChanges(): void }) => {
  await f.whenStable();
  await new Promise((r) => setTimeout(r, 20));
  f.detectChanges();
  await f.whenStable();
};

describe('panel de carga y columnas de ancho automático', () => {
  afterEach(() => document.querySelectorAll('.velo').forEach((n) => n.remove()));

  it('el panel de carga cubre sólo la parte visible de un elemento más alto que la pantalla', async () => {
    @Component({
      imports: [JicLoadPanelModule],
      template: `<section id="largo"></section>
        <jic-load-panel [visible]="cargando()" [position]="{ of: '#largo' }" />`,
    })
    class Anfitrion {
      readonly cargando = signal(false);
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const largo: HTMLElement = f.nativeElement.querySelector('#largo');
    largo.getBoundingClientRect = () => ({ top: -200, left: 20, right: 420, bottom: 3000, width: 400, height: 3200 }) as DOMRect;
    f.componentInstance.cargando.set(true);
    await esperar(f);
    const velo = document.querySelector<HTMLElement>('.velo')!;
    expect([velo.style.top, velo.style.left, velo.style.width, velo.style.height]).toEqual([
      '0px',
      '20px',
      '400px',
      `${window.innerHeight}px`,
    ]);
  });

  it('una columna width="auto" mide por su contenido aunque la grilla no traiga columnAutoWidth', async () => {
    @Component({
      imports: [JicDataGridModule],
      template: `<jic-data-grid [dataSource]="datos">
        <jici-column dataField="codigo" width="auto" />
        <jici-column dataField="nombre" />
      </jic-data-grid>`,
    })
    class Anfitrion {
      datos = [{ codigo: '1.1', nombre: 'Activo corriente' }];
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    expect(f.nativeElement.querySelector('table.tabla').classList).toContain('ajuste-auto');
    // En una línea: con wordWrapEnabled, una cifra no se parte.
    expect(f.nativeElement.querySelector('tbody td').classList).toContain('natural');
  });

  it('los editores de la fila de filtro no le dan ancho a la columna', async () => {
    @Component({
      imports: [JicDataGridModule],
      template: `<jic-data-grid [dataSource]="datos" [columnAutoWidth]="true">
        <jico-filter-row [visible]="true" />
        <jici-column dataField="codigo" width="auto" />
      </jic-data-grid>`,
    })
    class Anfitrion {
      datos = [{ codigo: '1.1' }];
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const celda = getComputedStyle(f.nativeElement.querySelector('.filtro-celda'));
    expect([celda.inlineSize || celda.width, celda.minInlineSize || celda.minWidth]).toEqual(['0px', '100%']);
  });

  it('maxWidth: del ancho de su contenido en una línea, y si no cabe queda en su tope', async () => {
    @Component({
      imports: [JicDataGridModule],
      template: `<jic-data-grid [dataSource]="datos()" [wordWrapEnabled]="true">
        <jici-column dataField="nombre" [maxWidth]="120" />
      </jic-data-grid>`,
    })
    class Anfitrion {
      readonly datos = signal([{ nombre: 'Activo corriente' }]);
    }
    const medida = HTMLElement.prototype.getBoundingClientRect;
    let ancho = 80;
    HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
      const r = medida.call(this);
      return {
        top: r.top,
        left: r.left,
        right: r.right,
        bottom: r.bottom,
        height: r.height,
        width: this.dataset['clave'] === 'nombre' ? ancho : 0,
      } as DOMRect;
    };
    try {
      const f = TestBed.createComponent(Anfitrion);
      await esperar(f);
      const col = () => f.nativeElement.querySelector('col') as HTMLElement;
      const celda = () => f.nativeElement.querySelector('tbody td') as HTMLElement;
      expect([col().style.width, celda().classList.contains('natural')]).toEqual(['1px', true]);

      ancho = 300;
      f.componentInstance.datos.set([{ nombre: 'Un nombre mucho más largo que el tope de la columna' }]);
      await esperar(f);
      expect([col().style.width, celda().classList.contains('natural')]).toEqual(['120px', false]);
    } finally {
      HTMLElement.prototype.getBoundingClientRect = medida;
    }
  });

  it('la columna de botones mide los que se ven en las filas, y el total no se parte', async () => {
    @Component({
      imports: [JicDataGridModule],
      template: `<jic-data-grid [dataSource]="datos()" [wordWrapEnabled]="true">
        <jici-column type="buttons" width="auto">
          <jici-button icon="check" [visible]="conciliada" />
          <jici-button icon="close" [visible]="anulable" />
        </jici-column>
        <jici-column dataField="monto" dataType="number" />
        <jico-summary><jici-total-item column="monto" summaryType="sum" /></jico-summary>
      </jic-data-grid>`,
    })
    class Anfitrion {
      readonly datos = signal([{ id: 1, monto: -250, estado: 'Anulada' }]);
      conciliada = () => false;
      anulable = (e: { row: { data: { estado: string } } }) => e.row.data.estado !== 'Anulada';
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const ancho = () => (f.nativeElement.querySelector('col') as HTMLElement).style.width;
    expect(ancho()).toBe('calc(var(--jic-alto) * 0 + 12px)');
    f.componentInstance.datos.set([{ id: 2, monto: 100, estado: 'Completada' }]);
    await esperar(f);
    expect(ancho()).toBe('calc(var(--jic-alto) * 1 + 12px)');
    expect(getComputedStyle(f.nativeElement.querySelector('tfoot td')).whiteSpace).toBe('nowrap');
  });

  it('el selector de columnas abre bajo el botón que lo pidió, aunque la barra de la grilla esté oculta', async () => {
    @Component({
      imports: [JicDataGridModule],
      template: `<button id="propio" (click)="grilla.showColumnChooser()">Columnas</button>
        <jic-data-grid #grilla [dataSource]="datos">
          <jico-column-chooser [enabled]="true" />
          <jico-toolbar [visible]="false" />
          <jici-column dataField="codigo" />
        </jic-data-grid>`,
    })
    class Anfitrion {
      datos = [{ codigo: '1.1' }];
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const boton: HTMLButtonElement = f.nativeElement.querySelector('#propio');
    boton.getBoundingClientRect = () => ({ top: 300, left: 500, right: 532, bottom: 332, width: 32, height: 32 }) as DOMRect;
    boton.focus();
    boton.click();
    await esperar(f);
    const panel = document.querySelector<HTMLElement>('.panel-columnas')!;
    expect([panel.style.top, panel.style.left]).toEqual(['336px', '500px']);
    panel.remove();
  });

  it('en la barra de la grilla, las entradas predefinidas sin location van a la derecha, en el orden escrito', async () => {
    @Component({
      imports: [JicDataGridModule],
      template: `<jic-data-grid [dataSource]="datos">
        <jico-export [enabled]="true" />
        <jico-search-panel [visible]="true" />
        <jico-toolbar>
          <jici-item location="before"><span class="titulo">Tesorería</span></jici-item>
          <jici-item location="after" widget="dxButton" [options]="{ text: 'Nuevo' }" />
          <jici-item name="exportButton" />
          <jici-item name="searchPanel" />
        </jico-toolbar>
        <jici-column dataField="codigo" />
      </jic-data-grid>`,
    })
    class Anfitrion {
      datos = [{ codigo: '1.1' }];
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const derecha = f.nativeElement.querySelector('jic-toolbar .lado.despues') as HTMLElement;
    const textos = [...derecha.querySelectorAll('.item')].map((i) =>
      i.querySelector('input') ? 'buscar' : i.textContent!.trim() || 'exportar',
    );
    expect(textos).toEqual(['Nuevo', 'exportar', 'buscar']);
  });
  it('la pantalla le pone su relleno a la barra de la grilla, y la barra no corta la etiqueta de un editor', async () => {
    @Component({
      imports: [JicDataGridModule],
      encapsulation: ViewEncapsulation.None,
      styles: `
        .pantalla jic-data-grid > jic-toolbar {
          padding: 20px 24px;
        }
      `,
      template: `<div class="pantalla">
        <jic-data-grid [dataSource]="datos">
          <jico-toolbar
            ><jici-item location="before"><span>Auxiliar</span></jici-item></jico-toolbar
          >
          <jici-column dataField="codigo" />
        </jic-data-grid>
      </div>`,
    })
    class Anfitrion {
      datos = [{ codigo: '1.1' }];
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const barra = f.nativeElement.querySelector('jic-data-grid > jic-toolbar') as HTMLElement;
    expect([getComputedStyle(barra).paddingTop, getComputedStyle(barra).paddingLeft]).toEqual(['20px', '24px']);
    expect(getComputedStyle(barra.querySelector('.fila')!).overflowY).not.toBe('hidden');
  });
  it('la grilla ocupa todo el ancho de su contenedor, también dentro de una fila flex', async () => {
    @Component({
      imports: [JicDataGridModule],
      template: `<div style="display: flex">
          <jic-data-grid [dataSource]="datos"><jici-column dataField="codigo" /></jic-data-grid>
        </div>
        <jic-data-grid class="angosta" width="300" [dataSource]="datos"><jici-column dataField="codigo" /></jic-data-grid>`,
    })
    class Anfitrion {
      datos = [{ codigo: '1.1' }];
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const [ancha, angosta] = f.nativeElement.querySelectorAll('jic-data-grid') as NodeListOf<HTMLElement>;
    expect([getComputedStyle(ancha).width, getComputedStyle(angosta).width]).toEqual(['100%', '300px']);
  });
  it('la fila de títulos de columna mide como la de DevExtreme Fluent: 48 px normal y 36 px compacta', async () => {
    @Component({
      imports: [JicDataGridModule],
      template: `<jic-data-grid style="--jic-alto: 32px" [dataSource]="datos"><jici-column dataField="codigo" /></jic-data-grid>
        <jic-data-grid style="--jic-alto: 24px" [dataSource]="datos"><jici-column dataField="codigo" /></jic-data-grid>`,
    })
    class Anfitrion {
      datos = [{ codigo: '1.1' }];
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const medidas = [...f.nativeElement.querySelectorAll('tr.encabezado th')].map((th) => {
      const e = getComputedStyle(th as HTMLElement);
      return [e.paddingTop, e.lineHeight, e.paddingBottom].join(' ');
    });
    expect(medidas).toEqual(['14px 20px 14px', '10px 16px 10px']);
  });
  it('los z-index del encabezado fijo quedan dentro de la grilla y no tapan lo que la página pone encima', async () => {
    @Component({
      imports: [JicDataGridModule],
      template: `<jic-data-grid [dataSource]="datos"><jici-column dataField="codigo" /></jic-data-grid>`,
    })
    class Anfitrion {
      datos = [{ codigo: '1.1' }];
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    expect(getComputedStyle(f.nativeElement.querySelector('jic-data-grid')).isolation).toBe('isolate');
  });
});
