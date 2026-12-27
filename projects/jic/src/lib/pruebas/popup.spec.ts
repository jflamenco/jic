import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { JicPopupModule, PopupHidingEvent } from '../popup/popup';
import { JicButtonModule } from '../button/button';
import { confirm, notify } from '../dialog/dialog';

@Component({
  imports: [JicPopupModule, JicButtonModule],
  template: `
    <jic-popup
      title="Nuevo producto"
      [(visible)]="visible"
      (onHiding)="alOcultar($event)"
      (onHidden)="ocultado.set(ocultado() + 1)"
      [hideOnOutsideClick]="true"
    >
      <div *jicTemplate="let d of 'content'"><p class="cuerpo">Contenido</p></div>
      <jici-popup-toolbar-item
        toolbar="bottom"
        location="after"
        widget="dxButton"
        [options]="{ text: 'Guardar', type: 'default', onClick: guardar }"
      />
      <jici-popup-toolbar-item toolbar="bottom" location="before"
        ><div *jicTemplate><span class="propio">Total 10</span></div></jici-popup-toolbar-item
      >
      <!-- Sin plantilla, como en DevExtreme: el control va directo adentro. -->
      <jici-popup-toolbar-item toolbar="bottom" location="after">
        <jic-button class="cancelar" text="Cancelar" (onClick)="visible.set(false)" />
      </jici-popup-toolbar-item>
    </jic-popup>
  `,
})
class Anfitrion {
  readonly visible = signal(false);
  readonly cancelar = signal(false);
  readonly ocultado = signal(0);
  guardados = 0;
  guardar = () => this.guardados++;
  alOcultar(e: PopupHidingEvent) {
    e.cancel = this.cancelar();
  }
}

const enBody = (s: string) => document.body.querySelector<HTMLElement>(s);

describe('jic-popup', () => {
  afterEach(() => document.body.querySelectorAll('.velo, .jic-velo, .jic-avisos').forEach((n) => n.remove()));

  async function abrir() {
    const f = TestBed.createComponent(Anfitrion);
    await f.whenStable();
    expect(enBody('.cuerpo')).toBeNull();
    f.componentInstance.visible.set(true);
    await f.whenStable();
    return f;
  }

  it('crea el contenido al abrir, en <body>, con título y barra inferior', async () => {
    await abrir();
    expect(enBody('.cuerpo')?.textContent).toBe('Contenido');
    expect(enBody('h2')?.textContent).toBe('Nuevo producto');
    expect(enBody('.pie .propio')?.textContent).toBe('Total 10');
    expect(enBody('.pie jic-button')?.textContent?.trim()).toBe('Guardar');
    expect(enBody('.pie jic-button.cancelar')?.textContent?.trim()).toBe('Cancelar');
  });

  it('el botón de la barra llama al onClick de sus opciones', async () => {
    const f = await abrir();
    enBody('.pie jic-button button')!.click();
    expect(f.componentInstance.guardados).toBe(1);
  });

  it('la X cierra y avisa onHidden; con e.cancel no cierra', async () => {
    const f = await abrir();
    f.componentInstance.cancelar.set(true);
    enBody('.titulo jic-button button')!.click();
    await f.whenStable();
    expect(f.componentInstance.visible()).toBe(true);
    f.componentInstance.cancelar.set(false);
    enBody('.titulo jic-button button')!.click();
    await new Promise((r) => setTimeout(r));
    await f.whenStable();
    expect(f.componentInstance.visible()).toBe(false);
    expect(f.componentInstance.ocultado()).toBe(1);
    expect(enBody('.velo')?.classList.contains('oculto')).toBe(true);
  });

  it('se quita de <body> al destruirse', async () => {
    const f = await abrir();
    f.destroy();
    expect(enBody('.cuerpo')).toBeNull();
  });
});

describe('confirm y notify', () => {
  it.each([
    ['Sí', true],
    ['No', false],
  ])('confirm con «%s» resuelve %s', async (boton, esperado) => {
    const promesa = confirm('¿Anular?', 'Anular');
    const elegido = Array.from(document.querySelectorAll<HTMLButtonElement>('.jic-dialogo button')).find((b) => b.textContent === boton)!;
    elegido.click();
    await expect(promesa).resolves.toBe(esperado);
    expect(document.querySelector('.jic-dialogo')).toBeNull();
  });

  it('Escape responde «No»', async () => {
    const promesa = confirm('¿Anular?');
    document.querySelector('.jic-velo')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await expect(promesa).resolves.toBe(false);
  });

  it('notify acepta la firma corta y la de objeto', () => {
    notify('Guardado', 'success', 50);
    notify({ message: 'Falló', type: 'error', displayTime: 50 });
    const avisos = Array.from(document.querySelectorAll<HTMLElement>('.jic-aviso')).map((a) => [a.textContent, a.dataset['tipo']]);
    expect(avisos).toEqual([
      ['Guardado', 'success'],
      ['Falló', 'error'],
    ]);
  });
});
