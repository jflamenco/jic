import { aFecha, formatearFecha, formatearNumero, interpretarFecha, interpretarNumero } from './formato';

// Los formatos son los que HSCloud escribe hoy en sus number-box, columnas y date-box (inventario 2026-12-26).
describe('formatearNumero', () => {
  const casos: [number, unknown, string][] = [
    [1234.5, '#,##0.00', '1,234.50'],
    [1234.5, '#0.##', '1234.5'],
    [1234.567, '#0', '1235'],
    [7, '#', '7'],
    [1234.5, '#,##0.##', '1,234.5'],
    [15, "#0.## '%'", '15 %'],
    [0.15, '#0.##%', '15%'],
    [24.65123, '#,##0.0000##', '24.65123'],
    [24.6, '#,##0.0000##', '24.6000'],
    [3.1, '#,##0.00##', '3.10'],
    [0.5, '0.##', '0.5'],
    [1500, { type: 'fixedPoint', precision: 2 }, '1,500.00'],
    [0.256, { type: 'percent', precision: 1 }, '25.6%'],
    [-1234.5, '#,##0.00', '-1,234.50'],
    [769613.02, '#,##0.00;(#,##0.00)', '769,613.02'],
    [-769613.02, '#,##0.00;(#,##0.00)', '(769,613.02)'],
    [0, '#,##0.00;(#,##0.00)', '0.00'],
    [-0.001, '#,##0.00;(#,##0.00)', '0.00'],
    [-5, "#0' ;'", '-5 ;'],
  ];
  it.each(casos)('%s con %j → %s', (valor, formato, esperado) => {
    expect(formatearNumero(valor, formato as never)).toBe(esperado);
  });

  it('vacío para null', () => expect(formatearNumero(null, '#,##0.00')).toBe(''));
});

describe('interpretarNumero', () => {
  it.each([
    ['1,234.50', '#,##0.00', 1234.5],
    ['15', '#0.##%', 0.15],
    ['-3', '#0', -3],
    ['1,234.5', '#,##0.00;(#,##0.00)', 1234.5],
    ['', '#0', null],
    ['abc', '#0', null],
  ] as const)('«%s» con %s → %s', (texto, formato, esperado) => {
    expect(interpretarNumero(texto, formato)).toBe(esperado);
  });
});

describe('fechas', () => {
  const f = new Date(2026, 11, 26, 9, 5, 0);
  it.each([
    ['dd/MM/yyyy', '26/12/2026'],
    ['HH:mm', '09:05'],
    ['dd/MM/yyyy HH:mm', '26/12/2026 09:05'],
    ["EEEE d 'de' MMMM yyyy", 'sábado 26 de diciembre 2026'],
    ["'Corte' dd/MM/yyyy", 'Corte 26/12/2026'],
    ['shortDate', '26/12/2026'],
  ])('%s → %s', (formato, esperado) => expect(formatearFecha(f, formato)).toBe(esperado));

  it('«yyyy-MM-dd» del servidor es el día local, no el anterior', () => {
    expect(formatearFecha(aFecha('2026-12-26'))).toBe('26/12/2026');
  });

  it('lee lo tecleado según el formato y rechaza fechas que no existen', () => {
    expect(formatearFecha(interpretarFecha('5/1/27', 'dd/MM/yyyy'))).toBe('05/01/2027');
    expect(interpretarFecha('31/02/2026', 'dd/MM/yyyy')).toBeNull();
  });
});
