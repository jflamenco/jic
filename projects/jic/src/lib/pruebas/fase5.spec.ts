import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ButtonGroupSelectionChangedEvent, JicButtonGroupModule } from '../button-group/button-group';
import { JicRadioGroupModule } from '../radio-group/radio-group';
import { JicFileUploaderModule } from '../file-uploader/file-uploader';
import { JicPopoverModule, JicTooltipModule } from '../tooltip/tooltip';
import { ItemDeMenu, JicContextMenuModule } from '../context-menu/context-menu';
import { JicTabPanelModule } from '../tab-panel/tab-panel';
import { JicAccordionModule } from '../accordion/accordion';
import { JicLookupModule } from '../select-box/select-box';
import { DataGridContextMenuPreparingEvent, JicDataGridModule } from '../data-grid/data-grid';

const esperar = async (f: { whenStable(): Promise<unknown> }) => {
  await f.whenStable();
  await new Promise((r) => setTimeout(r, 0));
  await f.whenStable();
};

describe('jic-radio-group', () => {
  it('marca el valor, cambia al tocar y respeta readOnly', async () => {
    @Component({
      imports: [JicRadioGroupModule],
      template: `<jic-radio-group
        [items]="tipos"
        valueExpr="valor"
        displayExpr="texto"
        [(value)]="tipo"
        layout="horizontal"
        [readOnly]="soloLectura()"
      />`,
    })
    class Anfitrion {
      readonly tipos = [
        { valor: 'efectivo', texto: 'Efectivo' },
        { valor: 'tarjeta', texto: 'Tarjeta' },
      ];
      readonly tipo = signal<string | null>('efectivo');
      readonly soloLectura = signal(false);
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    expect([...el.querySelectorAll('label')].map((l) => l.textContent!.trim())).toEqual(['Efectivo', 'Tarjeta']);
    expect(el.querySelector('.grupo')!.classList.contains('horizontal')).toBe(true);
    const radios = el.querySelectorAll<HTMLInputElement>('input[type=radio]');
    expect(radios[0].checked).toBe(true);
    radios[1].click();
    await esperar(f);
    expect(f.componentInstance.tipo()).toBe('tarjeta');
    f.componentInstance.soloLectura.set(true);
    await esperar(f);
    radios[0].click();
    await esperar(f);
    expect(f.componentInstance.tipo()).toBe('tarjeta');
  });
});

describe('jic-button-group', () => {
  it('marca la clave elegida, avisa onItemClick y onSelectionChanged', async () => {
    @Component({
      imports: [JicButtonGroupModule],
      template: `
        <jic-button-group
          [items]="vistas"
          keyExpr="vista"
          stylingMode="outlined"
          [selectedItemKeys]="[vista()]"
          (onItemClick)="vista.set($event.itemData.vista)"
          (onSelectionChanged)="cambios.push($event)"
        />
      `,
    })
    class Anfitrion {
      readonly vistas = [
        { vista: 'tabla', text: 'Tabla', icon: 'menu' },
        { vista: 'tarjetas', text: 'Tarjetas' },
      ];
      readonly vista = signal('tabla');
      readonly cambios: ButtonGroupSelectionChangedEvent[] = [];
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const botones = f.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>;
    expect(botones[0].classList.contains('elegido')).toBe(true);
    botones[1].click();
    await esperar(f);
    expect(f.componentInstance.vista()).toBe('tarjetas');
    expect(botones[1].classList.contains('elegido')).toBe(true);
    expect(botones[0].classList.contains('elegido')).toBe(false);
    expect(f.componentInstance.cambios[0].addedItems[0].vista).toBe('tarjetas');
  });
});

describe('jic-file-uploader', () => {
  it('entrega los archivos elegidos en e.value y marca la extensión no permitida', async () => {
    @Component({
      imports: [JicFileUploaderModule],
      template: `<jic-file-uploader
        accept=".pdf,.png"
        [allowedFileExtensions]="['.pdf']"
        uploadMode="useForm"
        (onValueChanged)="archivos = $event.value"
      />`,
    })
    class Anfitrion {
      archivos: File[] = [];
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const input: HTMLInputElement = f.nativeElement.querySelector('input[type=file]');
    expect(input.accept).toBe('.pdf,.png');
    const pdf = new File(['x'], 'informe.pdf', { type: 'application/pdf' });
    const png = new File(['x'], 'firma.png', { type: 'image/png' });
    Object.defineProperty(input, 'files', { value: [pdf, png], configurable: true });
    input.dispatchEvent(new Event('change'));
    await esperar(f);
    expect(f.componentInstance.archivos.map((a) => a.name)).toEqual(['informe.pdf', 'firma.png']);
    const filas = [...f.nativeElement.querySelectorAll('li')] as HTMLElement[];
    expect(filas[1].querySelector('.error')!.textContent).toContain('no permitido');
  });
});

describe('jic-tooltip y jic-popover', () => {
  afterEach(() => document.querySelectorAll('.flotante').forEach((n) => n.remove()));

  it('el tooltip sale al pasar el mouse y se va al salir; el popover cierra con su botón', async () => {
    @Component({
      imports: [JicTooltipModule, JicPopoverModule],
      template: `
        <span #ancla id="ancla">i</span>
        <jic-tooltip [target]="ancla" showEvent="mouseenter" hideEvent="mouseleave" position="right">Ana López</jic-tooltip>
        <jic-popover target="#ancla" title="Monto" [showTitle]="true" [showCloseButton]="true" [(visible)]="abierto">
          <div *jicTemplate="let d of 'content'" class="dentro">Contenido</div>
        </jic-popover>
      `,
    })
    class Anfitrion {
      readonly abierto = signal(false);
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const ancla: HTMLElement = f.nativeElement.querySelector('#ancla');
    ancla.dispatchEvent(new Event('mouseenter'));
    await esperar(f);
    const globo = document.querySelector('[role=tooltip]')!;
    expect(globo.textContent).toContain('Ana López');
    ancla.dispatchEvent(new Event('mouseleave'));
    await esperar(f);
    expect(document.querySelector('[role=tooltip]')).toBeNull();

    f.componentInstance.abierto.set(true);
    await esperar(f);
    const dialogo = document.querySelector<HTMLElement>('[role=dialog]')!;
    // Se ubica junto al ancla: antes se quedaba en -9999 px, fuera de la pantalla, y parecía que no abría.
    expect(dialogo.style.top).not.toBe('-9999px');
    expect(dialogo.querySelector('.titulo')!.textContent).toContain('Monto');
    expect(dialogo.querySelector('.dentro')).not.toBeNull();
    dialogo.querySelector<HTMLButtonElement>('.cerrar')!.click();
    await esperar(f);
    expect(f.componentInstance.abierto()).toBe(false);
    expect(document.querySelector('[role=dialog]')).toBeNull();
  });
});

describe('menú contextual', () => {
  afterEach(() => document.querySelectorAll('.niveles').forEach((n) => n.remove()));

  it('la grilla ofrece ordenar en el encabezado y deja que onContextMenuPreparing agregue opciones en las filas', async () => {
    @Component({
      imports: [JicDataGridModule],
      template: `
        <jic-data-grid [dataSource]="filas" keyExpr="id" (onContextMenuPreparing)="preparar($event)">
          <jici-column dataField="nombre" />
        </jic-data-grid>
      `,
    })
    class Anfitrion {
      readonly filas = [
        { id: 1, nombre: 'Beta' },
        { id: 2, nombre: 'Alfa' },
      ];
      copiado = '';
      preparar(e: DataGridContextMenuPreparingEvent): void {
        if (e.target === 'content' && e.row)
          e.items = [{ text: 'Copiar nombre', icon: 'copy', onItemClick: () => (this.copiado = e.row!.data.nombre) }];
      }
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    el.querySelector('thead th[data-clave="nombre"]')!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    await esperar(f);
    const opciones = [...document.querySelectorAll<HTMLButtonElement>('.menu .item')];
    expect(opciones.map((b) => b.textContent!.trim())).toEqual(['Orden ascendente', 'Orden descendente', 'Quitar orden']);
    opciones[0].click();
    await esperar(f);
    expect([...el.querySelectorAll('tbody tr.dato td')].map((td) => td.textContent!.trim())).toEqual(['Alfa', 'Beta']);
    expect(document.querySelector('.menu')).toBeNull();

    el.querySelector('tbody tr.dato td')!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    await esperar(f);
    document.querySelector<HTMLButtonElement>('.menu .item')!.click();
    expect(f.componentInstance.copiado).toBe('Alfa');
  });

  it('jic-context-menu suelto abre submenús y avisa onItemClick', async () => {
    @Component({
      imports: [JicContextMenuModule],
      template: `
        <div id="zona">zona</div>
        <jic-context-menu target="#zona" [items]="items" (onItemClick)="elegido = $event.itemData.text ?? ''" />
      `,
    })
    class Anfitrion {
      elegido = '';
      readonly items: ItemDeMenu[] = [
        { text: 'Exportar', items: [{ text: 'A Excel' }, { text: 'A PDF' }] },
        { text: 'Imprimir', beginGroup: true },
      ];
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    f.nativeElement
      .querySelector('#zona')
      .dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
    await esperar(f);
    const exportar = document.querySelector<HTMLButtonElement>('.menu .item')!;
    exportar.dispatchEvent(new MouseEvent('mouseenter'));
    await esperar(f);
    const menus = document.querySelectorAll('.menu');
    expect(menus.length).toBe(2);
    menus[1].querySelectorAll<HTMLButtonElement>('.item')[1].click();
    await esperar(f);
    expect(f.componentInstance.elegido).toBe('A PDF');
    expect(document.querySelector('.menu')).toBeNull();
  });
});

describe('jic-tab-panel, jic-accordion y jic-lookup', () => {
  it('el panel pinta la pestaña al abrirla y la conserva al cambiar', async () => {
    @Component({
      imports: [JicTabPanelModule],
      template: `
        <jic-tab-panel>
          <jici-item title="Por grupo" icon="columnfield"><div *jicTemplate class="uno">Uno</div></jici-item>
          <jici-item title="Detalle"><div *jicTemplate class="dos">Dos</div></jici-item>
        </jic-tab-panel>
      `,
    })
    class Anfitrion {}
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelector('.uno')).not.toBeNull();
    expect(el.querySelector('.dos')).toBeNull();
    const pestanas = [...el.querySelectorAll<HTMLElement>('jic-tabs [role=tab]')];
    expect(pestanas.map((p) => p.textContent!.trim())).toEqual(['Por grupo', 'Detalle']);
    pestanas[1].click();
    await esperar(f);
    expect(el.querySelector('.dos')).not.toBeNull();
    expect(el.querySelector<HTMLElement>('.uno')!.closest<HTMLElement>('.panel')!.hidden).toBe(true);
  });

  it('el acordeón abre la primera, abre varias con multiple y cierra con collapsible', async () => {
    @Component({
      imports: [JicAccordionModule],
      template: `
        <jic-accordion [multiple]="true" [collapsible]="true" (onSelectionChanged)="cambios = cambios + 1">
          <div *jicTemplate="let t of 'title'" class="tit">{{ t.title }}</div>
          <jici-accordion-item title="Admisiones"><div *jicTemplate="let i of 'item'" class="a">A</div></jici-accordion-item>
          <jici-accordion-item title="Altas"><div *jicTemplate="let i of 'item'" class="b">B</div></jici-accordion-item>
        </jic-accordion>
      `,
    })
    class Anfitrion {
      cambios = 0;
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    expect([...el.querySelectorAll('.tit')].map((t) => t.textContent!.trim())).toEqual(['Admisiones', 'Altas']);
    const titulos = el.querySelectorAll<HTMLButtonElement>('button.titulo');
    expect(titulos[0].getAttribute('aria-expanded')).toBe('true');
    titulos[1].click();
    await esperar(f);
    expect(titulos[1].getAttribute('aria-expanded')).toBe('true');
    expect(titulos[0].getAttribute('aria-expanded')).toBe('true');
    titulos[0].click();
    await esperar(f);
    expect(titulos[0].getAttribute('aria-expanded')).toBe('false');
    expect(f.componentInstance.cambios).toBe(2);
  });

  it('jic-lookup es el combo con búsqueda por defecto', async () => {
    @Component({
      imports: [JicLookupModule],
      template: `<jic-lookup id="l" [dataSource]="medicos" displayExpr="nombre" valueExpr="id" /><jic-select-box
          id="s"
          [items]="medicos"
          displayExpr="nombre"
        />`,
    })
    class Anfitrion {
      readonly medicos = [{ id: 1, nombre: 'Dra. Ríos' }];
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    expect(f.nativeElement.querySelector('#l input').readOnly).toBe(false);
    expect(f.nativeElement.querySelector('#s input').readOnly).toBe(true);
  });
});
