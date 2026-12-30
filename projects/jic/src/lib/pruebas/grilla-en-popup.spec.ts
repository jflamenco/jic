import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { JicDataGridModule } from '../data-grid/data-grid';
import { JicPopupModule } from '../popup/popup';

const esperar = async (f: { whenStable(): Promise<unknown> }) => {
  for (let n = 0; n < 3; n++) {
    await f.whenStable();
    await new Promise((r) => setTimeout(r, 10));
  }
  await f.whenStable();
};

// Una grilla en modo cell dentro de un popup, como la transferencia y el pedido de departamento de la bandeja de
// despachos de HSCloud: la cantidad se cambia en la celda y lo siguiente es tocar «Guardar», que está en el popup.
@Component({
  imports: [JicPopupModule, JicDataGridModule],
  template: `
    <jic-popup title="Transferencia entre bodegas" [(visible)]="visible">
      <div *jicTemplate="let d of 'content'">
        <jic-data-grid [dataSource]="filas" keyExpr="id">
          <jico-editing mode="cell" [allowUpdating]="true" />
          <jici-column dataField="insumo" [allowEditing]="false" />
          <jici-column dataField="cantidad" dataType="number" />
        </jic-data-grid>
        <button class="guardar">Guardar</button>
      </div>
    </jic-popup>
    <jic-popup title="Encima" [(visible)]="otroVisible">
      <div *jicTemplate="let d of 'content'"><button class="encima">Aceptar</button></div>
    </jic-popup>
  `,
})
class Anfitrion {
  readonly visible = signal(true);
  readonly otroVisible = signal(false);
  readonly filas = [{ id: 1, insumo: 'Gasa', cantidad: 1 }];
}

const tocar = (el: Element) => el.dispatchEvent(new Event('pointerdown', { bubbles: true }));

describe('jic-data-grid en modo cell dentro de un popup', () => {
  afterEach(() => document.body.querySelectorAll('.velo').forEach((n) => n.remove()));

  // Como al teclear: el texto queda en el campo y nada lo confirma hasta que el campo pierde el foco.
  async function editarCantidad(valor: string) {
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const td = () => document.querySelector<HTMLElement>('.velo td[data-col="cantidad"]')!;
    td().click();
    await esperar(f);
    const input = td().querySelector<HTMLInputElement>('jic-number-box input')!;
    expect(document.activeElement).toBe(input);
    input.value = valor;
    input.dispatchEvent(new Event('input'));
    await esperar(f);
    return { f, td };
  }

  // Antes el clic dentro del popup no sacaba de la celda (todo el popup es un .velo) y la cantidad quedaba pendiente:
  // la pantalla guardaba la fila con la cantidad de antes. Y el clic llega antes que el blur del campo: sin confirmar
  // primero lo tecleado, salir de la celda guardaba sin la cantidad.
  it('tocar otra cosa del mismo popup sale de la celda y escribe la cantidad en el arreglo', async () => {
    const { f, td } = await editarCantidad('5');
    tocar(document.querySelector('.velo button.guardar')!);
    await esperar(f);
    expect(f.componentInstance.filas[0].cantidad).toBe(5);
    expect(td().classList.contains('editando')).toBe(false);
  });

  // Enter y Tab llegan antes de que el editor avise el valor: guardaban sin lo tecleado, también fuera de un popup.
  for (const tecla of ['Enter', 'Tab']) {
    it(`${tecla} en la celda escribe lo tecleado en el arreglo`, async () => {
      const { f, td } = await editarCantidad('4');
      td().querySelector('input')!.dispatchEvent(new KeyboardEvent('keydown', { key: tecla, bubbles: true }));
      await esperar(f);
      expect(f.componentInstance.filas[0].cantidad).toBe(4);
      expect(td().classList.contains('editando')).toBe(false);
    });
  }

  it('un popup abierto encima de la grilla no la saca de la celda', async () => {
    const { f, td } = await editarCantidad('7');
    f.componentInstance.otroVisible.set(true);
    await esperar(f);
    tocar(document.querySelector('button.encima')!);
    await esperar(f);
    expect(td().classList.contains('editando')).toBe(true);
    expect(f.componentInstance.filas[0].cantidad).toBe(1);
  });
});
