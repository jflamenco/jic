import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { JicApariencia, provideJic } from '../nucleo/apariencia';
import { JicDrawerModule } from '../drawer/drawer';
import { JicSelectBoxModule } from '../select-box/select-box';
import { JicTabsModule } from '../tabs/tabs';
import { JicToolbarModule } from '../toolbar/toolbar';
import { JicTreeView, JicTreeViewModule, TreeViewItemEvent } from '../tree-view/tree-view';

const esperar = async (f: { whenStable(): Promise<unknown> }) => {
  await f.whenStable();
  await new Promise((r) => setTimeout(r, 20));
  await f.whenStable();
};

@Component({
  imports: [JicToolbarModule, JicTabsModule],
  template: `
    <jic-toolbar id="barra" principal [apariencia]="propia()">
      <jici-item location="before" widget="dxButton" [options]="{ icon: 'menu', onClick: abrir }" />
      <jici-item location="center"><span class="titulo">Compras</span></jici-item>
      <jici-item
        location="after"
        locateInMenu="always"
        widget="dxButton"
        [options]="{ text: 'Exportar', icon: 'export', onClick: exportar }"
      />
      <jici-toolbar-item location="after" [visible]="mostrar()"><span class="extra">Extra</span></jici-toolbar-item>
    </jic-toolbar>
    <jic-tabs
      id="pestanas"
      [items]="pestanas"
      keyExpr="id"
      [selectedItemKeys]="[pestana()]"
      (onItemClick)="pestana.set($event.itemData.id)"
    />
  `,
})
class AnfitrionBarra {
  readonly propia = signal<'riel' | undefined>(undefined);
  readonly mostrar = signal(true);
  readonly abiertos = signal(0);
  readonly exportados = signal(0);
  readonly pestana = signal('b');
  readonly pestanas = [
    { id: 'a', text: 'General' },
    { id: 'b', text: 'Detalle' },
  ];
  readonly abrir = () => this.abiertos.update((n) => n + 1);
  readonly exportar = () => this.exportados.update((n) => n + 1);
}

describe('jic-toolbar y jic-tabs', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideJic({ apariencia: 'marca' })] }));
  afterEach(() => document.querySelectorAll('.desplegable').forEach((n) => n.remove()));

  it('pinta cada ítem en su lado, arma el botón del widget y oculta los no visibles', async () => {
    const f = TestBed.createComponent(AnfitrionBarra);
    await esperar(f);
    const barra: HTMLElement = f.nativeElement.querySelector('#barra');
    expect(barra.querySelector('.antes jic-button')).toBeTruthy();
    expect(barra.querySelector('.centro .titulo')?.textContent).toBe('Compras');
    expect(barra.querySelector('.despues .extra')).toBeTruthy();
    (barra.querySelector('.antes button') as HTMLButtonElement).click();
    expect(f.componentInstance.abiertos()).toBe(1);
    f.componentInstance.mostrar.set(false);
    await esperar(f);
    expect(barra.querySelector('.extra')).toBeNull();
  });

  it('lo de locateInMenu="always" va al menú ⋮ y se usa desde ahí', async () => {
    const f = TestBed.createComponent(AnfitrionBarra);
    await esperar(f);
    const barra: HTMLElement = f.nativeElement.querySelector('#barra');
    expect(barra.textContent).not.toContain('Exportar');
    (barra.querySelector('.boton-menu button') as HTMLButtonElement).click();
    await esperar(f);
    const opcion = document.querySelector<HTMLElement>('.desplegable [role="menuitem"]')!;
    expect(opcion.textContent).toContain('Exportar');
    // La clase con la que jic.css estira los editores del menú a todo su ancho.
    expect(opcion.closest('.desplegable')!.classList).toContain('jic-menu-barra');
    opcion.click();
    expect(f.componentInstance.exportados()).toBe(1);
  });

  it('la barra principal toma la apariencia de provideJic, cambia en vivo y el atributo manda', async () => {
    const f = TestBed.createComponent(AnfitrionBarra);
    await esperar(f);
    const barra: HTMLElement = f.nativeElement.querySelector('#barra');
    expect(barra.classList).toContain('jic-principal');
    expect(barra.classList).toContain('jic-marca');
    TestBed.inject(JicApariencia).cambiar('flotante');
    await esperar(f);
    expect(barra.classList).toContain('jic-flotante');
    f.componentInstance.propia.set('riel');
    await esperar(f);
    expect(barra.classList).toContain('jic-riel');
    expect(barra.classList).not.toContain('jic-flotante');
  });

  it('jic-tabs marca la elegida por selectedItemKeys y avisa al tocar otra', async () => {
    const f = TestBed.createComponent(AnfitrionBarra);
    await esperar(f);
    const pestanas = Array.from(f.nativeElement.querySelectorAll('#pestanas .pestana')) as HTMLButtonElement[];
    expect(pestanas.map((p) => p.getAttribute('aria-selected'))).toEqual(['false', 'true']);
    pestanas[0].click();
    await esperar(f);
    expect(f.componentInstance.pestana()).toBe('a');
    expect(pestanas[0].getAttribute('aria-selected')).toBe('true');
  });
});

const menu = [
  {
    path: '/compras',
    text: 'Compras',
    icon: 'cart',
    items: [
      { path: '/compras/ordenes', text: 'Órdenes de compra' },
      { path: '/compras/proveedores', text: 'Proveedores' },
    ],
  },
  { path: '/inicio', text: 'Inicio', icon: 'home' },
];

@Component({
  imports: [JicDrawerModule, JicTreeViewModule],
  template: `
    <jic-drawer id="cajon" [openedStateMode]="modo()" [minSize]="48" [maxSize]="250" [closeOnOutsideClick]="true" [(opened)]="abierto">
      <div *jicTemplate="let d of 'panel'">
        <jic-tree-view
          #arbol
          [items]="items"
          keyExpr="path"
          selectionMode="single"
          expandEvent="click"
          [searchEnabled]="true"
          recordar="prueba"
          (onItemClick)="tocado.set($event)"
        />
      </div>
      <p class="pagina">Contenido</p>
    </jic-drawer>
    <button id="afuera">afuera</button>
  `,
})
class AnfitrionMenu {
  readonly items = menu;
  readonly abierto = signal(true);
  readonly modo = signal<'shrink' | 'overlap'>('shrink');
  readonly tocado = signal<TreeViewItemEvent | null>(null);
}

describe('jic-drawer y jic-tree-view', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => document.querySelectorAll('.flotante').forEach((n) => n.remove()));

  const crear = async () => {
    const f = TestBed.createComponent(AnfitrionMenu);
    await esperar(f);
    const arbol = f.debugElement.query((d) => d.componentInstance instanceof JicTreeView).componentInstance as JicTreeView;
    const filas = () => Array.from(f.nativeElement.querySelectorAll('#cajon .arbol .fila')) as HTMLElement[];
    return { f, arbol, filas, cajon: f.nativeElement.querySelector('#cajon') as HTMLElement };
  };

  it('el panel usa maxSize abierto y minSize cerrado, sin medir nada', async () => {
    const { f, cajon } = await crear();
    expect(cajon.style.getPropertyValue('--ancho')).toBe('258px'); // 250 + el margen de flotante
    f.componentInstance.abierto.set(false);
    await esperar(f);
    expect(cajon.style.getPropertyValue('--ancho')).toBe('56px');
    expect(cajon.querySelector('.pagina')).toBeTruthy();
    // Con revealMode slide (el de omisión), el riel se ve desde su borde y no corrido: si no, los íconos quedan fuera.
    expect(cajon.classList).toContain('en-riel');
  });

  it('abre grupos con un clic, recuerda lo abierto y avisa el nodo con su estado', async () => {
    const { f, arbol, filas } = await crear();
    expect(filas().map((x) => x.textContent?.trim())).toEqual(['Compras', 'Inicio']);
    filas()[0].click();
    await esperar(f);
    expect(filas().length).toBe(4);
    expect(JSON.parse(localStorage.getItem('jic-tree-view:prueba')!)).toEqual(['/compras']);
    arbol.selectItem('/compras/ordenes');
    await esperar(f);
    filas()[1].click();
    expect(f.componentInstance.tocado()?.itemData['path']).toBe('/compras/ordenes');
    expect(f.componentInstance.tocado()?.node.selected).toBe(true);
    expect(filas()[0].classList).toContain('contiene');
    arbol.collapseAll();
    await esperar(f);
    expect(filas().length).toBe(2);
  });

  it('el contenido del panel toma el alto del panel (la plantilla es del que usa el drawer, no del drawer)', async () => {
    const { cajon } = await crear();
    const raiz = cajon.querySelector('.interior')!.firstElementChild as HTMLElement;
    expect([getComputedStyle(raiz).flexGrow, getComputedStyle(raiz).minHeight]).toEqual(['1', '0px']);
  });

  it('focus() lleva al buscador del menú, como Ctrl+K en HSCloud', async () => {
    const { arbol, f } = await crear();
    arbol.focus();
    expect(document.activeElement).toBe(f.nativeElement.querySelector('.buscar'));
  });

  it('el filtro deja lo que coincide con sus grupos', async () => {
    const { f, filas } = await crear();
    const buscar = f.nativeElement.querySelector('.buscar') as HTMLInputElement;
    buscar.value = 'provee';
    buscar.dispatchEvent(new Event('input'));
    await esperar(f);
    expect(filas().map((x) => x.textContent?.trim())).toEqual(['Compras', 'Proveedores']);
  });

  it('cerrado en minSize queda en riel: íconos y las opciones del grupo al costado', async () => {
    const { f, filas } = await crear();
    f.componentInstance.abierto.set(false);
    await esperar(f);
    expect(f.nativeElement.querySelector('.buscar')).toBeNull();
    filas()[0].click();
    await esperar(f);
    const opciones = Array.from(document.querySelectorAll<HTMLElement>('.flotante [role="menuitem"]'));
    expect(opciones.map((o) => o.textContent?.trim())).toEqual(['Órdenes de compra', 'Proveedores']);
    opciones[1].click();
    expect(f.componentInstance.tocado()?.itemData['path']).toBe('/compras/proveedores');
  });

  it('en overlap se cierra tocando afuera y con Escape', async () => {
    const { f, cajon } = await crear();
    f.componentInstance.modo.set('overlap');
    await esperar(f);
    (f.nativeElement.querySelector('#afuera') as HTMLElement).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await esperar(f);
    expect(f.componentInstance.abierto()).toBe(false);
    f.componentInstance.abierto.set(true);
    await esperar(f);
    cajon.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await esperar(f);
    expect(f.componentInstance.abierto()).toBe(false);
  });
});

@Component({
  imports: [JicToolbarModule, JicDrawerModule, JicTreeViewModule, JicSelectBoxModule],
  template: `
    <jic-toolbar principal
      ><jici-item location="before"><b>App</b></jici-item></jic-toolbar
    >
    <jic-drawer [minSize]="48" [(opened)]="abierto">
      <div *jicTemplate="let d of 'panel'"><jic-tree-view [items]="menu" keyExpr="path" /></div>
      <jic-select-box
        id="combo"
        label="Paciente"
        [items]="pacientes"
        displayExpr="nombre"
        valueExpr="id"
        [searchEnabled]="true"
        [(value)]="elegido"
      />
    </jic-drawer>
  `,
})
class AnfitrionPantalla {
  readonly menu = menu;
  readonly abierto = signal(true);
  readonly elegido = signal<unknown>(null);
  readonly pacientes = [
    { id: 1, nombre: 'Ana Martínez' },
    { id: 2, nombre: 'Luis Pérez' },
    { id: 3, nombre: 'Marta Ruiz' },
  ];
}

describe('un combo dentro de la app (barra principal + drawer + menú)', () => {
  afterEach(() => document.querySelectorAll('.desplegable').forEach((n) => n.remove()));

  it('muestra su flecha, abre la lista, filtra al escribir y elige', async () => {
    const f = TestBed.createComponent(AnfitrionPantalla);
    await esperar(f);
    const combo: HTMLElement = f.nativeElement.querySelector('#combo');
    const flecha = combo.querySelector<HTMLElement>('.flecha');
    expect(flecha).toBeTruthy();
    flecha!.click();
    await esperar(f);
    expect(document.querySelectorAll('.desplegable .item').length).toBe(3);
    // La lista va en <body>: dentro de la barra flotante (que tiene backdrop-filter) la tapaba la grilla.
    expect(document.querySelector('.desplegable')?.parentElement).toBe(document.body);
    expect(combo.querySelector('.desplegable')).toBeNull();
    const campo = combo.querySelector('input') as HTMLInputElement;
    campo.value = 'mar';
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    await esperar(f);
    await new Promise((r) => setTimeout(r, 700));
    await esperar(f);
    const items = Array.from(document.querySelectorAll<HTMLElement>('.desplegable .item'));
    expect(items.map((i) => i.textContent?.trim())).toEqual(['Ana Martínez', 'Marta Ruiz']);
    items[1].click();
    await esperar(f);
    expect(f.componentInstance.elegido()).toBe(3);
  });
});

@Component({
  imports: [JicToolbarModule, JicDrawerModule],
  template: `
    <jic-toolbar id="barra" principal apariencia="lateral"
      ><jici-item location="before"><span>Compras</span></jici-item></jic-toolbar
    >
    <jic-drawer id="cajon" apariencia="lateral" [minSize]="48" [maxSize]="250" [(opened)]="abierto">
      <div *jicTemplate="let m of 'marca'" class="logo">{{ m.opened ? 'HSCloud' : 'H' }}</div>
      <div *jicTemplate="let d of 'panel'" class="menu-propio">menú</div>
      <p>Contenido</p>
    </jic-drawer>
  `,
})
class AnfitrionLateral {
  readonly abierto = signal(true);
}

describe('apariencia lateral', () => {
  it('pone la marca arriba del menú y corre la barra lo que el menú ocupa, también en riel', async () => {
    const f = TestBed.createComponent(AnfitrionLateral);
    await esperar(f);
    f.detectChanges();
    const barra: HTMLElement = f.nativeElement.querySelector('#barra');
    const cajon: HTMLElement = f.nativeElement.querySelector('#cajon');
    expect(barra.classList).toContain('jic-lateral');
    expect(cajon.classList).toContain('jic-lateral');
    expect(cajon.querySelector('.marca')?.textContent?.trim()).toBe('HSCloud');
    expect(cajon.querySelector('.menu .menu-propio')).toBeTruthy();
    expect(barra.style.paddingInlineStart).toBe('262px');
    f.componentInstance.abierto.set(false);
    await esperar(f);
    f.detectChanges();
    expect(cajon.querySelector('.marca')?.textContent?.trim()).toBe('H');
    expect(barra.style.paddingInlineStart).toBe('60px');
  });
});

describe('paletas', () => {
  afterEach(() => document.documentElement.classList.remove('jic-paleta-indigo', 'jic-paleta-grafito'));

  it('provideJic pone la paleta en <html> al arrancar y cambiarPaleta la cambia en vivo; azul no deja clase', async () => {
    TestBed.configureTestingModule({ providers: [provideJic({ paleta: 'indigo' })] });
    const apariencia = TestBed.inject(JicApariencia);
    TestBed.tick();
    const clases = () => [...document.documentElement.classList].filter((c) => c.startsWith('jic-paleta-'));
    expect(clases()).toEqual(['jic-paleta-indigo']);
    apariencia.cambiarPaleta('grafito');
    TestBed.tick();
    expect(clases()).toEqual(['jic-paleta-grafito']);
    apariencia.cambiarPaleta('azul');
    TestBed.tick();
    expect(clases()).toEqual([]);
  });
});
