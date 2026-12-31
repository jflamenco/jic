import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CustomStore } from '../datos/stores';
import { DataSource } from '../datos/data-source';
import { JicSelectBoxModule, SelectionChangedEvent } from '../select-box/select-box';

const cuentas = [
  { id: 1, codigo: '1101', nombre: 'Caja general' },
  { id: 2, codigo: '1102', nombre: 'Bancos' },
  { id: 3, codigo: '2101', nombre: 'Proveedores' },
];

@Component({
  imports: [JicSelectBoxModule],
  template: `
    <jic-select-box
      id="a"
      [items]="cuentas"
      valueExpr="id"
      [displayExpr]="texto"
      [searchEnabled]="true"
      [searchTimeout]="0"
      [(value)]="elegida"
      (onSelectionChanged)="cambios.push($event)"
    />
    <jic-select-box id="b" [dataSource]="remoto" valueExpr="id" displayExpr="nombre" [(value)]="remota" />
    <jic-select-box id="c" [items]="['Contado', 'Crédito']" [(value)]="forma" />
    <jic-select-box id="d" [items]="['Femenino']" displayExpr="" valueExpr="" [value]="'Femenino'" />
    <jic-select-box id="e" [dataSource]="cruda" valueExpr="id" displayExpr="nombre" [searchEnabled]="true" (onOpened)="recargar($event)" />
  `,
})
class Anfitrion {
  readonly cuentas = cuentas;
  readonly elegida = signal<number | null>(2);
  readonly remota = signal<number | null>(3);
  readonly forma = signal<string | null>(null);
  readonly cambios: SelectionChangedEvent<unknown>[] = [];
  pedidosPorClave: unknown[] = [];
  readonly cruda = new CustomStore({
    key: 'id',
    loadMode: 'raw',
    cacheRawData: false,
    load: () => new Promise<typeof cuentas>((r) => setTimeout(() => r(cuentas), 0)),
  });
  recargar(e: { component: unknown }) {
    void (e.component as { getDataSource(): DataSource<unknown> }).getDataSource().reload();
  }
  readonly texto = (c: { codigo: string; nombre: string } | null) => (c ? `${c.codigo} ${c.nombre}` : '');
  readonly remoto = new DataSource({
    store: new CustomStore({
      key: 'id',
      load: () => Promise.resolve(cuentas.slice(0, 1)),
      byKey: (id: number) => (this.pedidosPorClave.push(id), Promise.resolve(cuentas.find((c) => c.id === id))),
    }),
  });
}

const esperar = () => new Promise((r) => setTimeout(r, 0));
const opciones = () => Array.from(document.querySelectorAll<HTMLElement>('.desplegable .item'));

describe('jic-select-box', () => {
  afterEach(() => document.querySelectorAll('.desplegable').forEach((n) => n.remove()));

  async function montar() {
    const f = TestBed.createComponent(Anfitrion);
    await f.whenStable();
    await esperar();
    await f.whenStable();
    const campo = (id: string) => f.nativeElement.querySelector(`#${id} input`) as HTMLInputElement;
    return { f, a: f.componentInstance, campo };
  }

  it('muestra el texto del valor con displayExpr de función', async () => {
    const { campo } = await montar();
    expect(campo('a').value).toBe('1102 Bancos');
  });

  it('pide por byKey el ítem que no está en la página cargada', async () => {
    const { a, campo } = await montar();
    expect(a.pedidosPorClave).toEqual([3]);
    expect(campo('b').value).toBe('Proveedores');
  });

  it('busca lo tecleado y elige con flecha y Enter', async () => {
    const { f, a, campo } = await montar();
    const c = campo('a');
    c.dispatchEvent(new FocusEvent('focus'));
    c.value = 'prov';
    c.dispatchEvent(new Event('input'));
    await esperar();
    await f.whenStable();
    expect(opciones().map((o) => o.textContent?.trim())).toEqual(['2101 Proveedores']);
    c.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await f.whenStable();
    expect(a.elegida()).toBe(3);
    expect(a.cambios.at(-1)?.selectedItem).toEqual(cuentas[2]);
    expect(c.value).toBe('2101 Proveedores');
  });

  it('Escape cierra y deja el texto del valor', async () => {
    const { f, campo } = await montar();
    const c = campo('a');
    c.value = 'xx';
    c.dispatchEvent(new Event('input'));
    await f.whenStable();
    c.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await f.whenStable();
    expect(opciones()).toHaveLength(0);
    expect(c.value).toBe('1102 Bancos');
  });

  it('con un arreglo de textos el valor es el texto y el clic elige', async () => {
    const { f, a } = await montar();
    (f.nativeElement.querySelector('#c .caja') as HTMLElement).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await f.whenStable();
    expect(opciones().map((o) => o.textContent?.trim())).toEqual(['Contado', 'Crédito']);
    opciones()[1].click();
    await f.whenStable();
    expect(a.forma()).toBe('Crédito');
  });

  it('una expresión vacía es «sin expresión»: un arreglo de textos se ve', async () => {
    const { campo } = await montar();
    expect(campo('d').value).toBe('Femenino');
  });

  it('la lista se llena aunque la pantalla recargue la fuente al abrirla', async () => {
    const { f } = await montar();
    (f.nativeElement.querySelector('#e .caja') as HTMLElement).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 20));
    await f.whenStable();
    expect(opciones().map((o) => o.textContent?.trim())).toEqual(['Caja general', 'Bancos', 'Proveedores']);
    expect(document.querySelector('.desplegable .mas')).toBeNull();
  });

  it('la lista se ajusta a su contenido hasta un tope y cada opción y el campo muestran su texto completo al pasar el mouse', async () => {
    const { f, campo } = await montar();
    expect(campo('a').title).toBe('1102 Bancos');
    (f.nativeElement.querySelector('#a .caja') as HTMLElement).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await f.whenStable();
    const panel = document.querySelector<HTMLElement>('.desplegable')!;
    expect(panel.classList).toContain('ajustable');
    expect(panel.style.maxWidth).toBe('480px');
    expect(opciones().map((o) => o.title)).toEqual(['1101 Caja general', '1102 Bancos', '2101 Proveedores']);
  });

  it('arrastrar la esquina cambia el tamaño de la lista y se recuerda al volver a abrirla', async () => {
    const { f } = await montar();
    const abrir = async () => {
      (f.nativeElement.querySelector('#c .caja') as HTMLElement).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      await f.whenStable();
    };
    await abrir();
    const asa = document.querySelector<HTMLElement>('.desplegable .asa')!;
    asa.setPointerCapture = () => undefined; // jsdom no conoce un puntero que no se presionó de verdad.
    asa.dispatchEvent(new PointerEvent('pointerdown', { clientX: 10, clientY: 10 }));
    asa.dispatchEvent(new PointerEvent('pointermove', { clientX: 310, clientY: 210 }));
    asa.dispatchEvent(new PointerEvent('pointerup'));
    await f.whenStable();
    const medidas = () => {
      const p = document.querySelector<HTMLElement>('.desplegable')!.style;
      return [p.minWidth, p.maxWidth, p.maxHeight];
    };
    expect(medidas()).toEqual(['300px', '300px', '200px']);
    await abrir();
    await abrir();
    expect(medidas()).toEqual(['300px', '300px', '200px']);
  });
});
