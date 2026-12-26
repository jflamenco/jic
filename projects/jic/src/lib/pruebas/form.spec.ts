import { Component, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { JicForm, JicFormModule, FieldDataChangedEvent } from '../form/form';
import { JicNumberBoxModule } from '../number-box/number-box';
import { JicTextBox } from '../text-box/text-box';
import { JicValidationGroup, JicValidationGroupModule } from '../validacion/validator';

const esperar = async (f: { whenStable(): Promise<unknown> }) => {
  await f.whenStable();
  await new Promise((r) => setTimeout(r, 0));
  await f.whenStable();
};

@Component({
  imports: [JicFormModule, JicNumberBoxModule, JicValidationGroupModule],
  template: `
    <jic-validation-group #grupo>
      <jic-form #form [formData]="modelo" [colCount]="2" labelLocation="top" (onFieldDataChanged)="cambios.push($event)">
        <jici-item dataField="nombreCompleto" editorType="dxTextBox">
          <jici-validation-rule type="required" message="Escriba el nombre" />
        </jici-item>
        <jici-item dataField="edad" [isRequired]="true" />
        <jici-item itemType="group" caption="Contacto" [colSpan]="2" [colCount]="3">
          <jici-item dataField="correo" [editorOptions]="{ mode: 'email' }" [colSpan]="2">
            <jico-label text="Correo electrónico" />
            <jici-validation-rule type="email" />
          </jici-item>
          <jici-item itemType="empty" />
        </jici-item>
        <jici-item [label]="{ text: 'Peso' }">
          <jic-number-box id="peso" [(value)]="modelo.peso" />
        </jici-item>
        @if (conNotas()) {
          <jici-item dataField="notas" editorType="dxTextArea" />
        }
        <jici-item itemType="button" horizontalAlignment="left">
          <jico-button-options text="Guardar" [onClick]="guardar" />
        </jici-item>
      </jic-form>
    </jic-validation-group>
  `,
})
class AnfitrionForm {
  readonly form = viewChild.required<JicForm>('form');
  readonly grupo = viewChild.required<JicValidationGroup>('grupo');
  readonly conNotas = signal(true);
  readonly modelo: { [k: string]: unknown; peso: number | null } = {
    nombreCompleto: '',
    edad: null,
    correo: 'x@',
    peso: 70,
    notas: 'nada',
  };
  readonly cambios: FieldDataChangedEvent[] = [];
  guardados = 0;
  readonly guardar = () => this.guardados++;
}

describe('jic-form', () => {
  it('arma editores por dataField, etiquetas, grupo, ítem con contenido y botón', async () => {
    const f = TestBed.createComponent(AnfitrionForm);
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    const etiquetas = [...el.querySelectorAll('jic-campo-form > .etiqueta')].map((n) => n.textContent!.replace(/\s+/g, ' ').trim());
    expect(etiquetas).toEqual(['Nombre Completo *', 'Edad *', 'Correo electrónico', 'Peso', 'Notas']);
    expect(el.querySelector('.titulo-grupo')?.textContent).toContain('Contacto');
    expect(el.querySelectorAll('jic-text-box').length).toBe(3); // edad viene en null: como DevExtreme, caja de texto
    expect(el.querySelector('jic-campo-form jic-number-box#peso')).not.toBeNull();
    expect(el.querySelector('jic-text-area')).not.toBeNull();
    expect(el.querySelector<HTMLElement>('.rejilla')!.style.getPropertyValue('--cols')).toBe('2');

    el.querySelector<HTMLButtonElement>('.boton button')!.click();
    expect(f.componentInstance.guardados).toBe(1);

    f.componentInstance.conNotas.set(false);
    await esperar(f);
    expect(el.querySelector('jic-text-area')).toBeNull();
  });

  it('escribe en el mismo formData, avisa onFieldDataChanged y updateData refresca el editor', async () => {
    const f = TestBed.createComponent(AnfitrionForm);
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    const campo = el.querySelector<HTMLInputElement>('jic-text-box input')!;
    campo.value = 'Ana López';
    campo.dispatchEvent(new Event('change'));
    await esperar(f);
    expect(f.componentInstance.modelo['nombreCompleto']).toBe('Ana López');
    expect(f.componentInstance.cambios.at(-1)).toMatchObject({ dataField: 'nombreCompleto', value: 'Ana López' });

    f.componentInstance.form().instance.updateData('nombreCompleto', 'Luis');
    await esperar(f);
    expect(campo.value).toBe('Luis');
    expect(f.componentInstance.form().getEditor('nombreCompleto')).toBeInstanceOf(JicTextBox);
  });

  it('valida con las reglas del ítem dentro del grupo de validación y resetValues limpia', async () => {
    const f = TestBed.createComponent(AnfitrionForm);
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    const r = f.componentInstance.grupo().instance.validate();
    await esperar(f);
    expect(r.isValid).toBe(false);
    expect(r.brokenRules.map((x) => x.message)).toEqual(['Escriba el nombre', 'Edad es obligatorio', 'El correo electrónico no es válido']);
    expect([...el.querySelectorAll('.mensaje-error')].length).toBe(3);

    f.componentInstance.form().resetValues();
    await esperar(f);
    expect(el.querySelectorAll('.mensaje-error').length).toBe(0);
    expect(f.componentInstance.modelo['correo']).toBeNull();
  });
});

describe('jic-form con etiquetas dentro', () => {
  it('no arma la columna de etiqueta cuando la etiqueta va dentro del editor, y la del interruptor va al lado', async () => {
    @Component({
      imports: [JicFormModule],
      template: `
        <jic-form [formData]="modelo" labelMode="floating">
          <jici-item dataField="nombre" />
          <jici-item dataField="activo" editorType="dxSwitch" />
        </jic-form>
      `,
    })
    class Anfitrion {
      readonly modelo = { nombre: '', activo: false };
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const [nombre, activo] = [...f.nativeElement.querySelectorAll('jic-campo-form')] as HTMLElement[];
    expect(nombre.className).not.toMatch(/izquierda|derecha|arriba/);
    expect(nombre.querySelector<HTMLElement>('jic-text-box')!.style.inlineSize).toBe('100%');
    expect(activo.classList.contains('en-linea')).toBe(true);
    expect(activo.classList.contains('arriba')).toBe(false);
    expect(activo.querySelector('.etiqueta')!.textContent!.trim()).toBe('Activo');
  });
});

describe('jic-form: botón en la fila', () => {
  it('sólo guarda el alto de una etiqueta cuando las etiquetas van arriba', async () => {
    @Component({
      imports: [JicFormModule],
      template: `
        <jic-form id="arriba" [formData]="{ a: '' }" labelLocation="top" [colCount]="2">
          <jici-item dataField="a" />
          <jici-item itemType="button" horizontalAlignment="left"><jico-button-options text="Buscar" /></jici-item>
        </jic-form>
        <jic-form id="dentro" [formData]="{ a: '' }" labelMode="floating" [colCount]="2">
          <jici-item dataField="a" />
          <jici-item itemType="button"><jico-button-options text="Buscar" /></jici-item>
        </jic-form>
      `,
    })
    class Anfitrion {}
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const arriba = f.nativeElement.querySelector('#arriba .boton') as HTMLElement;
    const dentro = f.nativeElement.querySelector('#dentro .boton') as HTMLElement;
    expect(arriba.classList.contains('con-espacio')).toBe(true);
    expect(arriba.style.justifyItems).toBe('start');
    expect(dentro.classList.contains('con-espacio')).toBe(false);
    expect(dentro.querySelector('jic-button')).not.toBeNull();
  });
});
