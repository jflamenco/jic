import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { JicDropDownButtonModule } from '../drop-down-button/drop-down-button';
import { JicListModule } from '../list/list';
import { JicTagBoxModule } from '../tag-box/tag-box';

const examenes = [
  { id: 1, nombre: 'Hemograma' },
  { id: 2, nombre: 'Glucosa' },
  { id: 3, nombre: 'Creatinina' },
];

@Component({
  imports: [JicTagBoxModule, JicListModule, JicDropDownButtonModule],
  template: `
    <jic-tag-box id="t" [items]="examenes" valueExpr="id" displayExpr="nombre" [showSelectionControls]="true" [(value)]="elegidos" />
    <jic-list
      id="l"
      [items]="examenes"
      displayExpr="nombre"
      [allowItemDeleting]="true"
      (onItemClick)="tocado.set($event.itemData)"
      (onItemDeleted)="borrados.set(borrados() + 1)"
    />
    <jic-drop-down-button
      id="d"
      text="Acciones"
      [items]="acciones"
      displayExpr="texto"
      (onItemClick)="accion.set($any($event.itemData).texto)"
    />
  `,
})
class Anfitrion {
  readonly examenes = examenes;
  readonly elegidos = signal<unknown[] | null | undefined>([2]);
  readonly tocado = signal<unknown>(null);
  readonly borrados = signal(0);
  readonly accion = signal('');
  readonly acciones = [
    { texto: 'Imprimir', icon: 'print' },
    { texto: 'Anular', icon: 'trash', type: 'danger' },
  ];
}

const items = () => Array.from(document.querySelectorAll<HTMLElement>('.desplegable .item'));

describe('jic-tag-box, jic-list y jic-drop-down-button', () => {
  afterEach(() => document.querySelectorAll('.desplegable').forEach((n) => n.remove()));

  it('tag-box muestra las etiquetas, agrega desde la lista y quita con su X', async () => {
    const f = TestBed.createComponent(Anfitrion);
    await f.whenStable();
    await new Promise((r) => setTimeout(r));
    await f.whenStable();
    const etiquetas = () =>
      Array.from(f.nativeElement.querySelectorAll('#t .etiqueta-valor span')).map((e) => (e as HTMLElement).textContent);
    expect(etiquetas()).toEqual(['Glucosa']);
    (f.nativeElement.querySelector('#t .caja') as HTMLElement).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await f.whenStable();
    items()[0].click();
    await f.whenStable();
    expect(f.componentInstance.elegidos()).toEqual([2, 1]);
    (f.nativeElement.querySelector('#t .etiqueta-valor button') as HTMLButtonElement).click();
    await f.whenStable();
    expect(f.componentInstance.elegidos()).toEqual([1]);
  });

  it('tag-box con valores propios deja escribir sin búsqueda y agrega lo escrito con Enter', async () => {
    @Component({
      imports: [JicTagBoxModule],
      template: `<jic-tag-box [items]="opciones" [acceptCustomValue]="true" [(value)]="valor" />`,
    })
    class Libre {
      readonly opciones = ['Cirujano'];
      readonly valor = signal<unknown[] | null | undefined>(['Cirujano']);
    }
    const f = TestBed.createComponent(Libre);
    await f.whenStable();
    const input = f.nativeElement.querySelector('input') as HTMLInputElement;
    expect(input.readOnly).toBe(false);
    input.value = 'Instrumentista';
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await f.whenStable();
    expect(f.componentInstance.valor()).toEqual(['Cirujano', 'Instrumentista']);
  });

  it('list avisa el ítem tocado y el borrado', async () => {
    const f = TestBed.createComponent(Anfitrion);
    await f.whenStable();
    const filas = f.nativeElement.querySelectorAll('#l .item') as NodeListOf<HTMLElement>;
    expect(filas).toHaveLength(3);
    filas[1].click();
    (filas[2].querySelector('.borrar') as HTMLButtonElement).click();
    await f.whenStable();
    expect(f.componentInstance.tocado()).toEqual(examenes[1]);
    expect(f.componentInstance.borrados()).toBe(1);
    expect(f.nativeElement.querySelectorAll('#l .item')).toHaveLength(2);
  });

  it('drop-down-button abre el menú y avisa la acción', async () => {
    const f = TestBed.createComponent(Anfitrion);
    await f.whenStable();
    (f.nativeElement.querySelector('#d button') as HTMLButtonElement).click();
    await f.whenStable();
    expect(items().map((i) => i.textContent?.trim())).toEqual(['Imprimir', 'Anular']);
    items()[1].click();
    await f.whenStable();
    expect(f.componentInstance.accion()).toBe('Anular');
    expect(items()).toHaveLength(0);
  });

  it('el menú de un botón pegado al borde derecho se corre para caber entero en la pantalla', async () => {
    const medida = HTMLElement.prototype.getBoundingClientRect;
    const ancho = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth')!;
    const derecha = window.innerWidth - 10;
    HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
      return this.closest('#d') ? ({ top: 100, bottom: 132, left: derecha - 60, right: derecha, width: 60, height: 32 } as DOMRect) : medida.call(this);
    };
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
      configurable: true,
      get(this: HTMLElement) {
        return this.classList.contains('desplegable') ? 220 : 0;
      },
    });
    try {
      const f = TestBed.createComponent(Anfitrion);
      await f.whenStable();
      (f.nativeElement.querySelector('#d button') as HTMLButtonElement).click();
      await f.whenStable();
      await new Promise((r) => requestAnimationFrame(r));
      await f.whenStable();
      expect(document.querySelector<HTMLElement>('.desplegable')!.style.left).toBe(`${window.innerWidth - 220 - 8}px`);
    } finally {
      HTMLElement.prototype.getBoundingClientRect = medida;
      Object.defineProperty(HTMLElement.prototype, 'offsetWidth', ancho);
    }
  });
});
