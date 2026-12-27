import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { JicChartModule, marcasBonitas } from '../chart/chart';

const esperar = async (f: { whenStable(): Promise<unknown>; detectChanges(): void }) => {
  await f.whenStable();
  await new Promise((r) => setTimeout(r, 20));
  f.detectChanges();
  await f.whenStable();
};

describe('jic-chart', () => {
  it('marcasBonitas da pasos redondos que cubren el rango', () => {
    expect(marcasBonitas(0, 87, 5)).toEqual([0, 20, 40, 60, 80, 100]);
    expect(marcasBonitas(36.2, 38.9, 4)).toEqual([36, 37, 38, 39]);
    expect(marcasBonitas(36.2, 38.9, 8)).toEqual([36, 36.5, 37, 37.5, 38, 38.5, 39]);
  });

  it('barras acostadas: el primero abajo, etiquetas con customizeText y tooltip con customizeTooltip', async () => {
    @Component({
      imports: [JicChartModule],
      template: `
        <jic-chart [dataSource]="filas" [rotated]="true">
          <jico-size [height]="200" [width]="400" />
          <jici-series argumentField="nombre" valueField="monto" type="bar" [cornerRadius]="4">
            <jico-label [visible]="true" [customizeText]="etiqueta" />
          </jici-series>
          <jici-value-axis [visible]="false"><jico-grid [visible]="false" /></jici-value-axis>
          <jico-legend [visible]="false" />
          <jico-tooltip [enabled]="true" [customizeTooltip]="tooltip" />
        </jic-chart>
      `,
    })
    class Anfitrion {
      readonly filas = [
        { nombre: 'Caja 2', monto: 150 },
        { nombre: 'Caja 1', monto: 900 },
      ];
      readonly etiqueta = (p: { value: number }) => `L ${p.value}`;
      readonly tooltip = (p: { argumentText: string; value: number }) => ({ text: `${p.argumentText}: ${p.value}` });
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    const barras = [...el.querySelectorAll<SVGPathElement>('path.barra')];
    expect(barras.length).toBe(2);
    const etiquetas = [...el.querySelectorAll('text.etiqueta')].map((t) => t.textContent!.trim());
    expect(etiquetas).toEqual(['L 150', 'L 900']);
    const y = [...el.querySelectorAll('text.eje')].map((t) => [t.textContent!.trim(), Number(t.getAttribute('y'))] as const);
    const caja2 = y.find(([t]) => t === 'Caja 2')![1];
    const caja1 = y.find(([t]) => t === 'Caja 1')![1];
    expect(caja2).toBeGreaterThan(caja1); // el primero de los datos queda abajo
    expect(el.querySelectorAll('line.cuadricula').length).toBe(0);
    expect(el.querySelector('.leyenda')).toBeNull();
    barras[1].dispatchEvent(new PointerEvent('pointerenter', { bubbles: true }));
    await esperar(f);
    expect(el.querySelector('.tooltip')!.textContent!.trim()).toBe('Caja 1: 900');
  });

  it('el grosor de la barra sale de la banda como en DevExtreme: barGroupPadding 0.3 y, dentro, barPadding', async () => {
    @Component({
      imports: [JicChartModule],
      template: `
        <jic-chart [dataSource]="filas" [rotated]="true">
          <jico-size [height]="300" [width]="400" />
          <jici-series argumentField="nombre" valueField="monto" type="bar" [cornerRadius]="0" [barPadding]="relleno()" />
          <jico-legend [visible]="false" />
        </jic-chart>
      `,
    })
    class Anfitrion {
      readonly relleno = signal<number | undefined>(undefined);
      readonly filas = [
        { nombre: 'A', monto: 10 },
        { nombre: 'B', monto: 20 },
        { nombre: 'C', monto: 30 },
      ];
    }
    // Alto de cada barra y distancia entre centros (la banda), leídos del camino SVG.
    const medir = (el: HTMLElement) => {
      const ys = [...el.querySelectorAll('path.barra')].map((b) => {
        // Sin radio, el camino es «M x,y h ancho v alto h -ancho Z».
        const [, y, , alto] = (b.getAttribute('d')!.match(/-?[\d.]+/g) ?? []).map(Number);
        return [y, y + alto];
      });
      const centros = ys.map(([a, b]) => (a + b) / 2).sort((a, b) => a - b);
      return { alto: ys[0][1] - ys[0][0], banda: centros[1] - centros[0] };
    };
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const sinRelleno = medir(f.nativeElement);
    expect(sinRelleno.alto / sinRelleno.banda).toBeCloseTo(0.7, 2);
    f.componentInstance.relleno.set(0.3);
    await esperar(f);
    const conRelleno = medir(f.nativeElement);
    expect(conRelleno.alto / conRelleno.banda).toBeCloseTo(0.49, 2);
  });

  it('seriesTemplate arma una serie por nombre y las apila con leyenda', async () => {
    @Component({
      imports: [JicChartModule],
      template: `
        <jic-chart [dataSource]="filas" [rotated]="true" [seriesTemplate]="{ nameField: 'serie' }">
          <jico-size [height]="160" [width]="400" />
          <jico-common-series-settings argumentField="nombre" valueField="monto" type="stackedBar" />
          <jico-legend [visible]="true" verticalAlignment="bottom" horizontalAlignment="center" />
        </jic-chart>
      `,
    })
    class Anfitrion {
      readonly filas = [
        { nombre: 'Caja 1', serie: 'Efectivo', monto: 100 },
        { nombre: 'Caja 1', serie: 'Tarjeta', monto: 50 },
        { nombre: 'Caja 2', serie: 'Efectivo', monto: 30 },
      ];
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    expect([...el.querySelectorAll('.leyenda li')].map((l) => l.textContent!.trim())).toEqual(['Efectivo', 'Tarjeta']);
    const barras = [...el.querySelectorAll<SVGPathElement>('path.barra')];
    expect(barras.length).toBe(3);
    expect(barras[0].getAttribute('fill')).toBe('var(--jic-serie-1)');
    expect(barras[2].getAttribute('fill')).toBe('var(--jic-serie-2)');
    // En la pila de Caja 1, el segmento de abajo no lleva la punta redondeada y el de arriba sí; Caja 2 tiene uno solo.
    expect(barras[0].getAttribute('d')).not.toContain('A');
    expect(barras[2].getAttribute('d')).toContain('A');
    expect(barras[1].getAttribute('d')).toContain('A');
  });

  it('líneas y curvas sobre fechas, con su color y la leyenda arriba', async () => {
    @Component({
      imports: [JicChartModule],
      template: `
        <jic-chart [dataSource]="datos" [size]="{ height: 180, width: 500 }">
          <jici-series valueField="temp" argumentField="fecha" name="Temp (°C)" type="spline" color="#ef4444" />
          <jici-series valueField="fc" argumentField="fecha" name="FC (lpm)" type="line" color="#0ea5e9" />
          <jico-argument-axis argumentType="datetime" />
          <jico-legend verticalAlignment="top" horizontalAlignment="right" />
          <jico-tooltip [enabled]="true" format="#.##" />
        </jic-chart>
      `,
    })
    class Anfitrion {
      readonly datos = [
        { fecha: new Date(2026, 11, 20, 8), temp: 36.8, fc: 72 },
        { fecha: new Date(2026, 11, 21, 8), temp: 37.9, fc: 88 },
        { fecha: new Date(2026, 11, 22, 8), temp: 37.1, fc: 80 },
      ];
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    const lineas = [...el.querySelectorAll<SVGPathElement>('path.linea')];
    expect(lineas.map((l) => l.getAttribute('stroke'))).toEqual(['#ef4444', '#0ea5e9']);
    expect(lineas[0].getAttribute('d')).toContain('C');
    expect(lineas[1].getAttribute('d')).not.toContain('C');
    expect(el.querySelectorAll('circle.marcador').length).toBe(6);
    expect(el.querySelector('.leyenda')!.classList).toContain('arriba');
    expect(el.querySelector('.leyenda')!.classList).toContain('derecha');
    expect([...el.querySelectorAll('text.eje')].some((t) => t.textContent!.includes('21/12'))).toBe(true);
  });
});
