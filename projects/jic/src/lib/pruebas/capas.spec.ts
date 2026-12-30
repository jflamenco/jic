import { Component, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { JicPopupModule } from '../popup/popup';
import { JicSelectBox, JicSelectBoxModule } from '../select-box/select-box';
import { confirm, notify } from '../dialog/dialog';

@Component({
  imports: [JicPopupModule, JicSelectBoxModule],
  template: `
    <jic-popup title="Recibir la devolución" [(visible)]="visible">
      <div *jicTemplate="let d of 'content'">
        <jic-select-box [items]="['60076', 'GENERICO']" [(value)]="lote" />
      </div>
    </jic-popup>
  `,
})
class Anfitrion {
  readonly visible = signal(false);
  readonly lote = signal<string | null>(null);
  readonly combo = viewChild(JicSelectBox);
}

const capa = (s: string) => Number(getComputedStyle(document.body.querySelector<HTMLElement>(s)!).zIndex);

describe('capas: lo último que se abre queda encima', () => {
  afterEach(() => document.body.querySelectorAll('.velo, .jic-velo, .jic-avisos, .desplegable').forEach((n) => n.remove()));

  // Antes cada popup subía su z-index en cada apertura y los diálogos y listas tenían uno fijo: tras unas cuantas
  // aperturas, la confirmación y la lista quedaban detrás del popup que las abría.
  async function popupAbiertoMuchasVeces() {
    const f = TestBed.createComponent(Anfitrion);
    for (let i = 0; i < 30; i++) {
      f.componentInstance.visible.set(true);
      await f.whenStable();
      f.componentInstance.visible.set(false);
      await f.whenStable();
    }
    f.componentInstance.visible.set(true);
    await f.whenStable();
    return f;
  }

  it('la confirmación pedida desde un popup abierto queda encima de él', async () => {
    await popupAbiertoMuchasVeces();
    const respuesta = confirm('¿Recibir otro lote?');
    expect(capa('.jic-velo')).toBeGreaterThan(capa('.velo'));
    document.querySelector<HTMLButtonElement>('.jic-dialogo button')!.click();
    await respuesta;
  });

  it('la lista de un combo dentro del popup queda encima de él', async () => {
    const f = await popupAbiertoMuchasVeces();
    f.componentInstance.combo()!.open();
    await f.whenStable();
    expect(capa('.desplegable')).toBeGreaterThan(capa('.velo'));
  });

  it('un aviso queda encima del popup abierto', async () => {
    await popupAbiertoMuchasVeces();
    notify('Recibido', 'success', 50);
    expect(capa('.jic-avisos')).toBeGreaterThan(capa('.velo'));
  });
});
