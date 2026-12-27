import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { JicCheckBox } from '../check-box/check-box';
import { ValueChangedEvent } from '../nucleo/editor';
import { JicNumberBox } from '../number-box/number-box';
import { JicTextBox, JicTextBoxModule } from '../text-box/text-box';
import { JicSwitchModule } from '../switch/switch';
import { JicWidget } from '../toolbar/widget';
import { JicSelectBox } from '../select-box/select-box';
import { JicTagBox } from '../tag-box/tag-box';
import { JicDateBox } from '../date-box/date-box';
import { JicTextArea } from '../text-area/text-area';
import { ESTILOS_CAMPO } from '../nucleo/estilos-campo';

@Component({
  imports: [JicTextBox, JicNumberBox, JicCheckBox],
  template: `
    <jic-text-box id="t" label="Paciente" [(value)]="texto" [valueChangeEvent]="evento()" (onValueChanged)="cambios.push($event)" />
    <jic-number-box id="n" format="#,##0.00" [min]="0" [max]="1000" [(value)]="numero" />
    <jic-check-box id="c" text="Activo" [(value)]="activo" [enableThreeStateBehavior]="tres()" />
  `,
})
class Anfitrion {
  readonly texto = signal<string | null>('Ana');
  readonly numero = signal<number | null>(1234.5);
  readonly activo = signal<boolean | null>(false);
  readonly evento = signal('change');
  readonly tres = signal(false);
  cambios: ValueChangedEvent<string>[] = [];
}

async function montar() {
  const f = TestBed.createComponent(Anfitrion);
  await f.whenStable();
  const q = <T extends HTMLElement>(s: string) => f.nativeElement.querySelector(s) as T;
  return { f, a: f.componentInstance, q };
}

function escribir(campo: HTMLInputElement, texto: string, tipo: 'input' | 'change' | 'blur') {
  campo.value = texto;
  campo.dispatchEvent(new Event('input'));
  if (tipo !== 'input') campo.dispatchEvent(new Event(tipo));
}

describe('jic-text-box', () => {
  it('con valueChangeEvent «change» no confirma mientras escribe, sí al confirmar', async () => {
    const { f, a, q } = await montar();
    const campo = q<HTMLInputElement>('#t input');
    escribir(campo, 'Ana María', 'input');
    await f.whenStable();
    expect(a.texto()).toBe('Ana');
    campo.dispatchEvent(new Event('change'));
    await f.whenStable();
    expect(a.texto()).toBe('Ana María');
    expect(a.cambios.at(-1)).toMatchObject({ value: 'Ana María', previousValue: 'Ana' });
    expect(a.cambios.at(-1)?.event?.type).toBe('change');
  });

  it('con «input» confirma con cada tecla', async () => {
    const { f, a, q } = await montar();
    a.evento.set('input');
    await f.whenStable();
    escribir(q<HTMLInputElement>('#t input'), 'An', 'input');
    await f.whenStable();
    expect(a.texto()).toBe('An');
  });

  it('onValueChanged también avisa un cambio hecho desde el código, sin evento', async () => {
    const { f, a } = await montar();
    a.texto.set('Luis');
    await f.whenStable();
    expect(a.cambios.at(-1)).toMatchObject({ value: 'Luis', previousValue: 'Ana', event: undefined });
  });

  it('la etiqueta apunta al campo', async () => {
    const { q } = await montar();
    expect(q<HTMLLabelElement>('#t label').htmlFor).toBe(q<HTMLInputElement>('#t input').id);
  });
});

describe('jic-number-box', () => {
  it('muestra el formato sin foco y el número crudo con foco', async () => {
    const { f, q } = await montar();
    const campo = q<HTMLInputElement>('#n input');
    expect(campo.value).toBe('1,234.50');
    campo.dispatchEvent(new FocusEvent('focus'));
    await f.whenStable();
    expect(campo.value).toBe('1234.5');
  });

  it.each([
    ['500', 500],
    ['5000', 1000],
    ['-3', 0],
    ['', null],
  ] as const)('«%s» queda en %s (min 0, max 1000)', async (texto, esperado) => {
    const { f, a, q } = await montar();
    const campo = q<HTMLInputElement>('#n input');
    campo.dispatchEvent(new FocusEvent('focus'));
    escribir(campo, texto, 'change');
    await f.whenStable();
    expect(a.numero()).toBe(esperado);
  });

  it('flecha arriba suma el paso', async () => {
    const { f, a, q } = await montar();
    a.numero.set(10);
    await f.whenStable();
    q<HTMLInputElement>('#n input').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    await f.whenStable();
    expect(a.numero()).toBe(11);
  });
});

describe('jic-check-box', () => {
  it('alterna entre falso y verdadero', async () => {
    const { f, a, q } = await montar();
    q<HTMLInputElement>('#c input').click();
    await f.whenStable();
    expect(a.activo()).toBe(true);
  });

  it('con tres estados pasa por null', async () => {
    const { f, a, q } = await montar();
    a.tres.set(true);
    a.activo.set(true);
    await f.whenStable();
    const vistos: (boolean | null)[] = [];
    for (let i = 0; i < 3; i++) {
      q<HTMLInputElement>('#c input').click();
      await f.whenStable();
      vistos.push(a.activo());
    }
    expect(vistos).toEqual([false, null, true]);
  });
});

describe('jic-switch', () => {
  it('alterna con clic, avisa onValueChanged y respeta readOnly', async () => {
    @Component({
      imports: [JicSwitchModule],
      template: `<jic-switch [(value)]="activo" [readOnly]="soloLectura()" (onValueChanged)="avisos = avisos + 1" />`,
    })
    class Anfitrion {
      readonly activo = signal<boolean | null>(false);
      readonly soloLectura = signal(false);
      avisos = 0;
    }
    const f = TestBed.createComponent(Anfitrion);
    await f.whenStable();
    const boton: HTMLButtonElement = f.nativeElement.querySelector('jic-switch button');
    expect(boton.getAttribute('aria-checked')).toBe('false');
    boton.click();
    await f.whenStable();
    expect(f.componentInstance.activo()).toBe(true);
    expect(boton.getAttribute('aria-checked')).toBe('true');
    expect(f.componentInstance.avisos).toBe(1);
    f.componentInstance.soloLectura.set(true);
    await f.whenStable();
    boton.click();
    await f.whenStable();
    expect(f.componentInstance.activo()).toBe(true);
  });
});

describe('jic-text-box con botones propios', () => {
  it('pinta dxi-text-box-button y [buttons] en su lado y llama onClick', async () => {
    @Component({
      imports: [JicTextBoxModule],
      template: `
        <jic-text-box [buttons]="[{ name: 'antes', location: 'before', options: { icon: 'search', onClick: contar } }]">
          <jici-text-box-button name="icono" location="after" [options]="{ icon: 'eye', onClick: contar }" />
        </jic-text-box>
      `,
    })
    class Anfitrion {
      clics = 0;
      readonly contar = () => this.clics++;
    }
    const f = TestBed.createComponent(Anfitrion);
    await f.whenStable();
    const botones = [...f.nativeElement.querySelectorAll('.caja > jic-button')] as HTMLElement[];
    expect(botones.length).toBe(2);
    const input = f.nativeElement.querySelector('.caja > input');
    expect(botones[0].compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    botones[1].querySelector('button')!.click();
    expect(f.componentInstance.clics).toBe(1);
  });
});

describe('option() en un control creado por widget, y getButton', () => {
  it('cambia mode y el ícono del botón propio, como el login de HSCloud', async () => {
    let clave: JicTextBox | undefined;
    @Component({
      imports: [JicWidget],
      template: `<ng-container jicWidget="dxTextBox" [jicWidgetOptions]="opciones" />`,
    })
    class Anfitrion {
      readonly opciones = {
        mode: 'password',
        onInitialized: (e: { component: JicTextBox }) => (clave = e.component),
        buttons: [{ name: 'password', location: 'after', options: { icon: 'eyeclose', stylingMode: 'text', onClick: () => undefined } }],
      };
    }
    const f = TestBed.createComponent(Anfitrion);
    await f.whenStable();
    await new Promise((r) => setTimeout(r, 20));
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelectorAll('jic-text-box button.boton-campo').length).toBe(0);
    expect(el.querySelectorAll('jic-text-box jic-button').length).toBe(1);
    expect(el.querySelector('input')!.type).toBe('password');
    clave!.option('mode', 'text');
    clave!.getButton('password')!.option('icon', 'eyeopen');
    await f.whenStable();
    expect(el.querySelector('input')!.type).toBe('text');
    expect(clave!.getButton('password')!.option('icon')).toBe('eyeopen');
  });

  it('option({ items, value }) cambia la lista de un combo', async () => {
    let combo: JicSelectBox<unknown> | undefined;
    @Component({
      imports: [JicWidget],
      template: `<ng-container jicWidget="dxSelectBox" [jicWidgetOptions]="opciones" />`,
    })
    class Anfitrion {
      readonly opciones = { items: ['A'], value: 'A', onInitialized: (e: { component: JicSelectBox<unknown> }) => (combo = e.component) };
    }
    const f = TestBed.createComponent(Anfitrion);
    await f.whenStable();
    await new Promise((r) => setTimeout(r, 20));
    combo!.option({ items: ['B', 'C'], value: null });
    await f.whenStable();
    expect(combo!.option('items')).toEqual(['B', 'C']);
    expect(combo!.option('value')).toBeNull();
  });
});

// Los editores con `label` y sin `labelMode`, como DevExtreme en Fluent (el tema de HSCloud): la etiqueta va fuera.
@Component({
  imports: [JicTextBox, JicNumberBox, JicSelectBox, JicTagBox, JicDateBox, JicTextArea],
  template: `
    <jic-text-box label="Etiqueta" />
    <jic-number-box label="Etiqueta" />
    <jic-select-box label="Etiqueta" [items]="[]" />
    <jic-tag-box label="Etiqueta" [items]="[]" />
    <jic-date-box label="Etiqueta" />
    <jic-text-area label="Etiqueta" />
  `,
})
class AnfitrionEtiquetas {}

describe('editores con label', () => {
  it('ponen la etiqueta fuera del campo y los combos dicen «Seleccionar...», como DevExtreme en Fluent', async () => {
    const f = TestBed.createComponent(AnfitrionEtiquetas);
    await f.whenStable();
    const el: HTMLElement = f.nativeElement;
    const editores = [...el.children];
    expect(editores.length).toBe(6);
    for (const e of editores) expect(e.querySelector('.etiqueta-fuera')?.textContent?.trim(), e.tagName).toBe('Etiqueta');
    for (const s of ['jic-select-box', 'jic-tag-box'])
      expect(el.querySelector<HTMLInputElement>(`${s} input`)!.placeholder).toBe('Seleccionar...');
    expect(getComputedStyle(el.querySelector('jic-text-area textarea')!).resize).toBe('none');
  });
});

@Component({
  imports: [JicTextBox, JicSelectBox, JicDateBox],
  template: `
    <jic-text-box style="--jic-tam: 14px; width: 200px" label="Referencia (n.º del documento)" labelMode="static" />
    <jic-select-box style="--jic-tam: 14px" label="Clase" labelMode="floating" [items]="[]" />
    <jic-date-box style="--jic-tam: 14px" label="Empieza" labelMode="static" stylingMode="filled" />
    <jic-text-box style="--jic-tam: 14px" label="Fuera" labelMode="outside" />
  `,
})
class AnfitrionEtiquetaEnElBorde {}

describe('etiqueta en el borde', () => {
  it('el campo con contorno deja arriba el lugar de su etiqueta, como DevExtreme en Fluent, y la etiqueta usa todo el ancho', async () => {
    const f = TestBed.createComponent(AnfitrionEtiquetaEnElBorde);
    await f.whenStable();
    const cajas = [...f.nativeElement.querySelectorAll('.caja')] as HTMLElement[];
    expect(cajas.map((c) => getComputedStyle(c).marginTop)).toEqual(['7.56px', '7.56px', '0px', '0px']);
    // jsdom no resuelve calc() con %: se vigila la regla. Achicada a .82, el tope se divide para que use todo el campo.
    expect(ESTILOS_CAMPO.replace(/\s+/g, ' ')).toMatch(/\.etiqueta\.arriba \{[^}]*max-inline-size: calc\(\(100% - 2 \* var\(--jic-relleno-x\)\) \/ \.82\)/);
  });
});
