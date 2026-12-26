import { Component, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { JicTextBoxModule } from '../text-box/text-box';
import { JicNumberBoxModule } from '../number-box/number-box';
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
  ];
  for (const [regla, valor, esperado] of casos)
    it(`${regla.type} ${JSON.stringify(valor)} → ${esperado}`, () => expect(cumpleRegla(regla, valor)).toBe(esperado));

  it('se queda con la primera regla rota y usa el mensaje de DevExtreme si no hay propio', () => {
    const r = validarValor([{ type: 'required' }, { type: 'email', message: 'Correo inválido' }], 'x@', {}, 'Correo');
    expect(r.isValid).toBe(false);
    expect(r.brokenRule?.message).toBe('Correo inválido');
    expect(validarValor([{ type: 'required' }], '', {}, 'Correo').brokenRule?.message).toBe('Correo es obligatorio');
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
