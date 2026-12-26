import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { JicHtmlEditorModule } from '../html-editor/html-editor';
import { limpiarHtml } from '../html-editor/limpiar';

const esperar = async (f: { whenStable(): Promise<unknown>; detectChanges(): void }) => {
  await f.whenStable();
  await new Promise((r) => setTimeout(r, 20));
  f.detectChanges();
  await f.whenStable();
};

@Component({
  imports: [JicHtmlEditorModule],
  template: `<jic-html-editor [(value)]="html">
    <jico-toolbar>
      <jici-item name="size" [acceptedValues]="['10pt', '14pt']" />
      <jici-item name="header" />
      <jici-item name="link" />
      <jici-item name="insertTable" />
      <jici-item name="insertRowBelow" />
      <jici-item name="insertColumnRight" />
      <jici-item name="deleteRow" />
      <jici-item name="deleteTable" />
      <jici-item name="codeView" />
    </jico-toolbar>
  </jic-html-editor>`,
})
class Anfitrion {
  html: string | null = '<table><tbody><tr><td>a</td><td>b</td></tr><tr><td>c</td><td>d</td></tr></tbody></table>';
}

async function crear() {
  const f = TestBed.createComponent(Anfitrion);
  await esperar(f);
  const raiz: HTMLElement = f.nativeElement;
  const area = raiz.querySelector<HTMLElement>('.ql-editor')!;
  const boton = (titulo: string) => raiz.querySelector<HTMLButtonElement>(`.barra button[title="${titulo}"]`)!;
  /** Pone el cursor dentro del nodo, como un clic del usuario. */
  const cursorEn = async (nodo: Node) => {
    const r = document.createRange();
    r.setStart(nodo, 0);
    getSelection()!.removeAllRanges();
    getSelection()!.addRange(r);
    area.dispatchEvent(new MouseEvent('mouseup'));
    await esperar(f);
  };
  return { f, raiz, area, boton, cursorEn };
}

describe('jic-html-editor con la barra completa', () => {
  it('limpiarHtml deja los formatos y quita lo que puede ejecutar código', () => {
    const sucio =
      '<p style="color: red; position: fixed">Hola <span style="font-size: 14pt; background: url(x)">mundo</span></p>' +
      '<script>alert(1)</script><a href="javascript:alert(1)" onclick="x()">mal</a><a href="https://hs.cloud" target="_blank">bien</a>' +
      '<img src="data:image/svg+xml;base64,AAA"><img src="data:image/png;base64,AAA" onerror="x()"><iframe src="x"></iframe><marquee>texto</marquee>';
    expect(limpiarHtml(sucio)).toBe(
      '<p style="color: red">Hola <span style="font-size: 14pt">mundo</span></p>' +
        '<a>mal</a><a href="https://hs.cloud" target="_blank" rel="noopener noreferrer">bien</a>' +
        '<img><img src="data:image/png;base64,AAA">texto',
    );
  });

  it('arma las listas con acceptedValues o los valores de DevExtreme, y los botones de tabla sólo valen dentro de una tabla', async () => {
    const { raiz, area, boton, cursorEn } = await crear();
    const [tam, encabezado] = [...raiz.querySelectorAll('.barra select')] as HTMLSelectElement[];
    expect([...tam.options].map((o) => o.text)).toEqual(['Tamaño', '10pt', '14pt']);
    expect([...encabezado.options].map((o) => o.text)).toEqual([
      'Encabezado',
      'Texto normal',
      'Título 1',
      'Título 2',
      'Título 3',
      'Título 4',
      'Título 5',
    ]);
    expect(boton('Fila abajo').disabled).toBe(true);
    await cursorEn(area.querySelector('td')!.firstChild!);
    expect(boton('Fila abajo').disabled).toBe(false);
    expect(encabezado.value).toBe('false');
  });

  it('agrega y quita filas y columnas, y borra la tabla', async () => {
    const { f, area, boton, cursorEn } = await crear();
    await cursorEn(area.querySelectorAll('td')[1].firstChild!);
    boton('Fila abajo').click();
    boton('Columna a la derecha').click();
    await esperar(f);
    const tabla = area.querySelector('table')!;
    expect([...tabla.rows].map((r) => r.cells.length)).toEqual([3, 3, 3]);
    expect([...tabla.rows].map((r) => r.textContent)).toEqual(['ab', '', 'cd']);
    expect(f.componentInstance.html).toContain('<tr><td><br></td><td><br></td><td><br></td></tr>');
    boton('Borrar fila').click();
    await esperar(f);
    expect(tabla.rows.length).toBe(2);
    boton('Borrar tabla').click();
    await esperar(f);
    expect(area.querySelector('table')).toBeNull();
    expect(f.componentInstance.html).toBe('');
  });

  it('pone un enlace seguro con su texto y no acepta javascript:', async () => {
    const { f, raiz, area, boton, cursorEn } = await crear();
    const comandos: [string, string | undefined][] = [];
    const original = document.execCommand;
    document.execCommand = ((c: string, _: boolean, v?: string) => (comandos.push([c, v]), true)) as typeof document.execCommand;
    try {
      await cursorEn(area.querySelector('td')!.firstChild!);
      boton('Enlace').click();
      await esperar(f);
      const [url, texto] = [...raiz.querySelectorAll<HTMLInputElement>('.panel input')];
      url.value = 'hs.cloud/"x';
      texto.value = 'Portal <b>';
      raiz.querySelector<HTMLButtonElement>('.panel .principal')!.click();
      expect(comandos).toEqual([['insertHTML', '<a href="https://hs.cloud/&quot;x">Portal &lt;b&gt;</a>']]);
      boton('Enlace').click();
      await esperar(f);
      raiz.querySelector<HTMLInputElement>('.panel input')!.value = 'javascript:alert(1)';
      raiz.querySelector<HTMLButtonElement>('.panel .principal')!.click();
      expect(comandos.length).toBe(1);
    } finally {
      document.execCommand = original;
    }
  });

  it('la vista del HTML edita la fuente y la devuelve limpia', async () => {
    const { f, raiz, boton } = await crear();
    boton('Ver el HTML').click();
    await esperar(f);
    const fuente = raiz.querySelector<HTMLTextAreaElement>('textarea.fuente')!;
    expect(fuente.value).toContain('<td>a</td>');
    expect(boton('Borrar tabla').disabled).toBe(true);
    fuente.value = '<h2 onclick="x()">Conclusión</h2>';
    fuente.dispatchEvent(new Event('input'));
    boton('Ver el HTML').click();
    await esperar(f);
    expect(f.componentInstance.html).toBe('<h2>Conclusión</h2>');
    expect(raiz.querySelector('.ql-editor')!.innerHTML).toBe('<h2>Conclusión</h2>');
  });
});
