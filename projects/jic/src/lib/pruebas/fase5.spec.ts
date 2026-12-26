import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ButtonGroupSelectionChangedEvent, JicButtonGroupModule } from '../button-group/button-group';
import { JicRadioGroupModule } from '../radio-group/radio-group';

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
