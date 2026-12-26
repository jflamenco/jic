import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { JicAutocompleteModule } from '../select-box/select-box';
import { JicBoxModule } from '../box/box';
import { JicStepperModule } from '../stepper/stepper';
import { JicSortableModule, SortableReorderEvent } from '../sortable/sortable';
import { JicHtmlEditorModule } from '../html-editor/html-editor';

const esperar = async (f: { whenStable(): Promise<unknown>; detectChanges(): void }) => {
  await f.whenStable();
  await new Promise((r) => setTimeout(r, 20));
  f.detectChanges();
  await f.whenStable();
};

describe('controles de un solo uso', () => {
  afterEach(() => document.querySelectorAll('.desplegable').forEach((n) => n.remove()));

  it('jic-autocomplete sugiere al escribir y guarda lo escrito aunque no esté en la lista', async () => {
    @Component({
      imports: [JicAutocompleteModule],
      template: `<jic-autocomplete [dataSource]="opciones" [(value)]="texto" [minSearchLength]="2" [maxItemCount]="2" />`,
    })
    class Anfitrion {
      readonly opciones = ['Dieta blanda', 'Dieta líquida', 'Dieta hiposódica', 'Ayuno'];
      texto: string | null = 'Ayuno';
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const input: HTMLInputElement = f.nativeElement.querySelector('input');
    expect(input.value).toBe('Ayuno');
    expect(f.nativeElement.querySelector('.boton-campo.flecha')).toBeNull();
    input.value = 'D';
    input.dispatchEvent(new Event('input'));
    await esperar(f);
    expect(document.querySelectorAll('.desplegable [role="option"]').length).toBe(0); // menos de 2 letras
    input.value = 'Die';
    input.dispatchEvent(new Event('input'));
    await new Promise((r) => setTimeout(r, 600));
    await esperar(f);
    expect(document.querySelectorAll('.desplegable [role="option"]').length).toBe(2);
    input.value = 'Dieta para diabético';
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await esperar(f);
    expect(f.componentInstance.texto).toBe('Dieta para diabético');
  });

  it('jic-box reparte el ancho por ratio', async () => {
    @Component({
      imports: [JicBoxModule],
      template: `<jic-box direction="row" width="100%">
        <jici-item [ratio]="1"><button *jicTemplate>X</button></jici-item>
        <jici-item [ratio]="9"><span>Gasa</span></jici-item>
      </jic-box>`,
    })
    class Anfitrion {}
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const celdas = [...f.nativeElement.querySelectorAll('jic-box > div')] as HTMLElement[];
    expect(celdas.map((c) => c.style.flex)).toEqual(['1 1 0px', '9 1 0px']);
    expect(celdas[0].querySelector('button')).not.toBeNull();
    expect(celdas[1].textContent!.trim()).toBe('Gasa');
  });

  it('jic-stepper marca los hechos y con linear sólo vuelve atrás por sí solo', async () => {
    @Component({
      imports: [JicStepperModule],
      template: `<jic-stepper [items]="pasos" [selectedIndex]="actual()" (onItemClick)="clics.push($event.itemIndex)" />`,
    })
    class Anfitrion {
      readonly pasos = [{ label: 'Datos', icon: 'event' }, { label: 'Personal' }, { label: 'Responsables' }];
      readonly actual = signal(1);
      readonly clics: number[] = [];
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const li = () => [...f.nativeElement.querySelectorAll('li')] as HTMLElement[];
    expect(li().map((l) => l.className)).toEqual(['hecho', 'actual', '']);
    li()[2].querySelector('button')!.click();
    await esperar(f);
    expect(li()[1].classList).toContain('actual'); // adelante no avanza solo
    li()[0].querySelector('button')!.click();
    await esperar(f);
    expect(li()[0].classList).toContain('actual');
    expect(f.componentInstance.clics).toEqual([2, 0]);
  });

  it('jic-sortable reordena con Alt + flechas desde el ítem', async () => {
    @Component({
      imports: [JicSortableModule],
      template: `<jic-sortable [data]="widgets" itemOrientation="horizontal" (onReorder)="mover($event)">
        @for (w of widgets; track w) {
          <div tabindex="0">{{ w }}</div>
        }
      </jic-sortable>`,
    })
    class Anfitrion {
      widgets = ['Citas', 'Cuentas', 'Estudios'];
      mover(e: SortableReorderEvent): void {
        const n = [...this.widgets];
        const [x] = n.splice(e.fromIndex, 1);
        n.splice(e.toIndex, 0, x);
        this.widgets = n;
      }
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const primero = f.nativeElement.querySelector('jic-sortable > div') as HTMLElement;
    primero.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true }));
    await esperar(f);
    expect(f.componentInstance.widgets).toEqual(['Cuentas', 'Citas', 'Estudios']);
  });

  it('jic-html-editor pinta el valor sanitizado, su barra y escribe el HTML al editar', async () => {
    @Component({
      imports: [JicHtmlEditorModule],
      template: `<jic-html-editor [(value)]="html" (onContentReady)="listo = true">
        <jico-toolbar><jici-item name="bold" /><jici-item name="separator" /><jici-item name="bulletList" /></jico-toolbar>
      </jic-html-editor>`,
    })
    class Anfitrion {
      html: string | null = '<p>Hígado <b>normal</b></p><img src="x" onerror="alert(1)">';
      listo = false;
    }
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const area: HTMLElement = f.nativeElement.querySelector('.ql-editor');
    expect(area.innerHTML).toContain('<b>normal</b>');
    expect(area.innerHTML).not.toContain('onerror');
    expect(area.getAttribute('spellcheck')).toBe('true');
    expect([...f.nativeElement.querySelectorAll('.barra button')].map((b) => (b as HTMLElement).title)).toEqual([
      'Negrita',
      'Lista con viñetas',
    ]);
    expect(f.nativeElement.querySelectorAll('.barra .separador').length).toBe(1);
    expect(f.componentInstance.listo).toBe(true);
    area.innerHTML = '<p>Sin hallazgos</p>';
    area.dispatchEvent(new Event('input'));
    await esperar(f);
    expect(f.componentInstance.html).toBe('<p>Sin hallazgos</p>');
  });
});
