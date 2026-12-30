import { Component, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { JicTextBoxModule } from '../text-box/text-box';
import { JicNumberBoxModule } from '../number-box/number-box';
import { JicSelectBoxModule } from '../select-box/select-box';
import { JicDateBoxModule } from '../date-box/date-box';
import { JicForm, JicFormModule } from '../form/form';
import { ValidationRule, cumpleRegla, validarValor } from '../validacion/reglas';
import { JicValidationGroup, JicValidationGroupModule, JicValidatorModule } from '../validacion/validator';

const esperar = async (f: { whenStable(): Promise<unknown> }) => {
  await f.whenStable();
  await new Promise((r) => setTimeout(r, 0));
  await f.whenStable();
};

describe('reglas de validación', () => {
  const casos: [ValidationRule, unknown, boolean][] = [
    [{ type: 'required' }, '', false],
    [{ type: 'required' }, '  ', false],
    [{ type: 'required' }, 0, true],
    [{ type: 'required' }, [], false],
    [{ type: 'email' }, 'a@b.hn', true],
    [{ type: 'email' }, 'a@b', false],
    [{ type: 'email' }, '', true],
    [{ type: 'pattern', pattern: '^\\d{4}$' }, '0801', true],
    [{ type: 'pattern', pattern: /^\d{4}$/ }, '08a1', false],
    [{ type: 'numeric' }, '12.5', true],
    [{ type: 'numeric' }, 'x', false],
    [{ type: 'stringLength', min: 2, max: 4 }, 'abcde', false],
    [{ type: 'stringLength', max: 4 }, 'abc', true],
    [{ type: 'range', min: 1, max: 10 }, 11, false],
    [{ type: 'range', min: new Date(2026, 0, 1) }, new Date(2025, 11, 31), false],
    [{ type: 'compare', comparisonTarget: () => 'x' }, 'x', true],
    [{ type: 'compare', comparisonTarget: () => 5, comparisonType: '<' }, 7, false],
    [{ type: 'custom', validationCallback: (e) => e.value > 0 }, -1, false],
    [{ type: 'custom', validationCallback: () => undefined as never }, 1, false],
    // Lo que hace DevExtreme y no es obvio:
    [{ type: 'required' }, false, false],
    [{ type: 'required' }, ['a', ' '], false],
    [{ type: 'stringLength', min: 2 }, '', false],
    [{ type: 'stringLength', min: 2, ignoreEmptyValue: true }, '', true],
    [{ type: 'range', max: 10 }, [3, 12], false],
    [{ type: 'email' }, ['a@b.hn', 'x'], false],
  ];
  for (const [regla, valor, esperado] of casos)
    it(`${regla.type} ${JSON.stringify(valor)} → ${esperado}`, () => expect(cumpleRegla(regla, valor)).toBe(esperado));

  it('se queda con la primera regla rota y usa el mensaje de DevExtreme si no hay propio', () => {
    const r = validarValor([{ type: 'required' }, { type: 'email', message: 'Correo inválido' }], 'x@', {}, 'Correo');
    expect(r.isValid).toBe(false);
    expect(r.brokenRule?.message).toBe('Correo inválido');
    expect(validarValor([{ type: 'required' }], '', {}, 'Correo').brokenRule?.message).toBe('Correo es obligatorio');
    // Los textos de devextreme/localization/messages/es.json, con y sin el nombre del campo.
    expect(validarValor([{ type: 'range', min: 0, max: 5 }], 9, {}, 'Edad').brokenRule?.message).toBe('Edad fuera de rango');
    expect(validarValor([{ type: 'email' }], 'x', {}).brokenRule?.message).toBe('Email inválido');
  });

  it('una regla async deja el resultado pendiente y lo resuelve en complete', async () => {
    const r = validarValor([{ type: 'async', validationCallback: async () => ({ isValid: false }) }], 'x');
    expect(r.status).toBe('pending');
    expect((await r.complete)?.isValid).toBe(false);
  });
});

@Component({
  imports: [JicTextBoxModule, JicNumberBoxModule, JicValidatorModule, JicValidationGroupModule],
  template: `
    <jic-validation-group #grupo>
      <jic-text-box id="asunto" [(value)]="asunto">
        <jic-validator><jici-validation-rule type="required" message="Escriba el asunto" /></jic-validator>
      </jic-text-box>
      <jic-number-box id="edad" [(value)]="edad">
        <jic-validator [validationRules]="reglasEdad" />
      </jic-number-box>
    </jic-validation-group>
  `,
})
class AnfitrionValidacion {
  readonly grupo = viewChild.required<JicValidationGroup>('grupo');
  readonly asunto = signal<string | null>('');
  readonly edad = signal<number | null>(200);
  readonly reglasEdad: ValidationRule[] = [{ type: 'range', min: 0, max: 120, message: 'Edad fuera de rango' }];
}

describe('jic-validator y jic-validation-group', () => {
  it('no marca nada al inicio, valida el grupo, enfoca el primer error y limpia con reset', async () => {
    const f = TestBed.createComponent(AnfitrionValidacion);
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelector('.mensaje-error')).toBeNull();

    const r = f.componentInstance.grupo().instance.validate();
    await esperar(f);
    expect(r.isValid).toBe(false);
    expect(r.brokenRules.map((x) => x.message)).toEqual(['Escriba el asunto', 'Edad fuera de rango']);
    expect([...el.querySelectorAll('.mensaje-error')].map((n) => n.textContent)).toEqual(['Escriba el asunto', 'Edad fuera de rango']);
    expect(document.activeElement).toBe(el.querySelector('#asunto input'));

    const campo = el.querySelector<HTMLInputElement>('#asunto input')!;
    campo.value = 'Impresora';
    campo.dispatchEvent(new Event('change'));
    await esperar(f);
    expect(el.querySelectorAll('.mensaje-error').length).toBe(1);

    f.componentInstance.grupo().reset();
    await esperar(f);
    expect(el.querySelector('.mensaje-error')).toBeNull();
    expect(f.componentInstance.asunto()).toBeNull();
  });
});

@Component({
  imports: [JicTextBoxModule, JicSelectBoxModule, JicDateBoxModule, JicValidatorModule, JicValidationGroupModule],
  template: `
    <jic-validation-group #grupo>
      <jic-text-box id="nombre" [(value)]="nombre" [disabled]="bloqueado()">
        <jic-validator [validationRules]="reglasNombre()" />
      </jic-text-box>
      <jic-select-box id="tipo" [items]="['Contado', 'Crédito']" [(value)]="tipo">
        <jic-validator><jici-validation-rule type="required" message="Elija el tipo" /></jic-validator>
      </jic-select-box>
      <jic-date-box id="fecha" [(value)]="fecha" type="date" displayFormat="dd/MM/yyyy"><jic-validator /></jic-date-box>
    </jic-validation-group>
  `,
})
class AnfitrionComoDevExtreme {
  readonly grupo = viewChild.required<JicValidationGroup>('grupo');
  readonly nombre = signal<string | null>('Ana');
  readonly tipo = signal<string | null>(null);
  readonly fecha = signal<Date | null>(null);
  readonly bloqueado = signal(false);
  readonly reglasNombre = signal<ValidationRule[]>([{ type: 'required', message: 'Escriba el nombre' }]);
}

describe('validación como DevExtreme', () => {
  afterEach(() => document.querySelectorAll('.desplegable').forEach((n) => n.remove()));
  const errores = (el: HTMLElement) => [...el.querySelectorAll('.mensaje-error')].map((n) => n.textContent);

  it('el combo se valida al elegir, sin esperar a que el campo pierda el foco', async () => {
    const f = TestBed.createComponent(AnfitrionComoDevExtreme);
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    f.componentInstance.grupo().validate();
    await esperar(f);
    expect(errores(el)).toEqual(['Elija el tipo']);

    el.querySelector<HTMLElement>('#tipo .caja')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await esperar(f);
    document.querySelectorAll<HTMLElement>('.desplegable .item')[1].click();
    await esperar(f);
    expect(f.componentInstance.tipo()).toBe('Crédito');
    expect(errores(el)).toEqual([]);
  });

  it('un cambio del código también valida; reset vacía sin marcar', async () => {
    const f = TestBed.createComponent(AnfitrionComoDevExtreme);
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    f.componentInstance.nombre.set('');
    await esperar(f);
    expect(errores(el)).toEqual(['Escriba el nombre']);

    f.componentInstance.nombre.set('Ana');
    await esperar(f);
    f.componentInstance.grupo().reset();
    await esperar(f);
    expect(f.componentInstance.nombre()).toBeNull();
    expect(errores(el)).toEqual([]);
  });

  it('cambiar las reglas de un campo validado lo revalida, y uno deshabilitado no se valida', async () => {
    const f = TestBed.createComponent(AnfitrionComoDevExtreme);
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    f.componentInstance.nombre.set('');
    await esperar(f);
    f.componentInstance.reglasNombre.set([]);
    await esperar(f);
    expect(errores(el)).toEqual([]);

    f.componentInstance.reglasNombre.set([{ type: 'required', message: 'Escriba el nombre' }]);
    f.componentInstance.bloqueado.set(true);
    f.componentInstance.tipo.set('Contado');
    await esperar(f);
    expect(f.componentInstance.grupo().validate().isValid).toBe(true);
  });

  it('una fecha mal escrita muestra el mensaje de DevExtreme y su validador no pasa, aunque no tenga reglas', async () => {
    const f = TestBed.createComponent(AnfitrionComoDevExtreme);
    f.componentInstance.tipo.set('Contado');
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    const campo = el.querySelector<HTMLInputElement>('#fecha input')!;
    campo.value = '45/99/2026';
    campo.dispatchEvent(new Event('change'));
    await esperar(f);
    expect(errores(el)).toEqual(['Valor debe ser una fecha u hora']);
    expect(
      f.componentInstance
        .grupo()
        .validate()
        .brokenRules.map((r) => r.message),
    ).toEqual(['Valor debe ser una fecha u hora']);

    campo.value = '15/01/2026';
    campo.dispatchEvent(new Event('change'));
    await esperar(f);
    expect(errores(el)).toEqual([]);
  });
});

@Component({
  imports: [JicFormModule],
  template: `
    <jic-form #form [formData]="datos()">
      <jici-item dataField="tipo" editorType="dxSelectBox" [editorOptions]="{ items: ['X', 'Y'], onValueChanged: copiar }">
        <jici-validation-rule type="required" message="Elija el tipo" />
      </jici-item>
      <jici-item dataField="nombre" [isRequired]="true" />
    </jic-form>
  `,
})
class AnfitrionFormComoDevExtreme {
  readonly form = viewChild.required<JicForm>('form');
  readonly datos = signal<Record<string, unknown>>({ tipo: 'X', nombre: 'Ana' });
  // Una pantalla que escribe en formData desde su propio onValueChanged, antes de que el formulario lo haga.
  readonly copiar = (e: { value: unknown }) => (this.datos()['tipo'] = e.value);
}

describe('jic-form: validación como DevExtreme', () => {
  const errores = (el: HTMLElement) => [...el.querySelectorAll('.mensaje-error')].map((n) => n.textContent);

  it('valida los cambios del código y los que la pantalla ya escribió; un formData vacío quita los mensajes', async () => {
    const f = TestBed.createComponent(AnfitrionFormComoDevExtreme);
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    f.componentInstance.form().updateData('nombre', '');
    await esperar(f);
    expect(errores(el)).toEqual(['Nombre es obligatorio']);

    f.componentInstance.form().getEditor('tipo')!.option('value', null);
    await esperar(f);
    expect(errores(el)).toEqual(['Elija el tipo', 'Nombre es obligatorio']);

    f.componentInstance.datos.set({});
    await esperar(f);
    expect(errores(el)).toEqual([]);
  });
});
