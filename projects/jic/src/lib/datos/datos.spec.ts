import { consultar, cumple } from './consulta';
import { DataSource, aDataSource } from './data-source';
import { ArrayStore, CustomStore } from './stores';

const pacientes = [
  { id: 1, nombre: 'Ana Martínez', edad: 34, sala: 'A' },
  { id: 2, nombre: 'Luis Pérez', edad: 61, sala: 'B' },
  { id: 3, nombre: 'Andrés Núñez', edad: 8, sala: 'A' },
  { id: 4, nombre: 'María Ánzures', edad: 45, sala: 'C' },
];

describe('filtros con la sintaxis de DevExtreme', () => {
  it.each([
    [
      ['nombre', 'contains', 'an'],
      [1, 3, 4],
    ],
    [['nombre', 'contains', 'nunez'], [3]],
    [
      ['edad', '>=', 45],
      [2, 4],
    ],
    [
      ['sala', 'A'],
      [1, 3],
    ],
    [[['sala', '=', 'A'], 'and', ['edad', '<', 18]], [3]],
    [
      [['sala', '=', 'B'], 'or', ['sala', '=', 'C']],
      [2, 4],
    ],
    [
      ['!', ['sala', '=', 'A']],
      [2, 4],
    ],
    [
      [
        ['sala', '=', 'A'],
        ['edad', '>', 10],
      ],
      [1],
    ],
    [['nombre', 'startswith', 'ma'], [4]],
  ] as [unknown[], number[]][])('%j → %j', (filtro, ids) => {
    expect(pacientes.filter((p) => cumple(p, filtro)).map((p) => p.id)).toEqual(ids);
  });

  it('busca en varios campos, ordena y pagina con el total', () => {
    const r = consultar(pacientes, {
      searchExpr: ['nombre', 'sala'],
      searchValue: 'a',
      sort: [{ selector: 'edad', desc: true }],
      skip: 1,
      take: 2,
    });
    // Luis Pérez de la sala B no tiene «a»: quedan 3, de mayor a menor edad 4, 1, 3; la página salta el primero.
    expect(r.totalCount).toBe(3);
    expect(r.data.map((p) => p.id)).toEqual([1, 3]);
  });
});

describe('CustomStore', () => {
  it('normaliza arreglo y { data, totalCount }', async () => {
    const a = new CustomStore({ key: 'id', load: () => pacientes });
    const b = new CustomStore({ key: 'id', load: () => Promise.resolve({ data: pacientes.slice(0, 2), totalCount: 4 }) });
    expect(await a.load()).toHaveLength(4);
    expect(await b.cargar({ take: 2 })).toEqual({ data: pacientes.slice(0, 2), totalCount: 4 });
  });

  it('en loadMode raw pide una sola vez y filtra en memoria', async () => {
    let pedidos = 0;
    const s = new CustomStore({ key: 'id', loadMode: 'raw', load: () => (pedidos++, Promise.resolve(pacientes)) });
    expect((await s.load({ filter: ['sala', '=', 'A'] })).map((p) => p.id)).toEqual([1, 3]);
    expect(await s.byKey(2)).toEqual(pacientes[1]);
    expect(pedidos).toBe(1);
    s.clearRawDataCache();
    await s.load();
    expect(pedidos).toBe(2);
  });

  it('sin byKey busca con un filtro por la clave, como DevExtreme', async () => {
    const vistos: unknown[] = [];
    const s = new CustomStore({ key: 'id', load: (o) => (vistos.push(o.filter), pacientes.filter((p) => cumple(p, o.filter))) });
    expect(await s.byKey(3)).toEqual(pacientes[2]);
    expect(vistos).toEqual([['id', '=', 3]]);
  });
});

describe('DataSource', () => {
  it('pagina de 20 por defecto y acumula al pedir la siguiente', async () => {
    const muchos = Array.from({ length: 45 }, (_, i) => ({ id: i }));
    const ds = new DataSource(new ArrayStore({ data: muchos, key: 'id' }));
    await ds.load();
    expect(ds.items()).toHaveLength(20);
    await ds.cargarSiguiente();
    await ds.cargarSiguiente();
    expect(ds.items()).toHaveLength(45);
    expect(ds.isLastPage()).toBe(true);
    expect(await ds.cargarSiguiente()).toEqual([]);
  });

  it('pasa searchValue, searchExpr y searchOperation al load del store (lo que lee store-remoto de HSCloud)', async () => {
    let recibido: Record<string, unknown> = {};
    const ds = new DataSource({ store: new CustomStore({ key: 'id', load: (o) => ((recibido = o), []) }), searchExpr: 'nombre' });
    ds.searchValue('ana');
    await ds.load();
    expect(recibido).toMatchObject({ searchValue: 'ana', searchExpr: 'nombre', searchOperation: 'contains', skip: 0, take: 20 });
  });

  it('descarta la respuesta de una búsqueda vieja que llega tarde', async () => {
    const lentos: Record<string, (v: unknown[]) => void> = {};
    const ds = new DataSource({ store: new CustomStore({ load: (o) => new Promise((r) => (lentos[String(o.searchValue)] = r)) }) });
    ds.searchValue('a');
    const primera = ds.load();
    ds.searchValue('an');
    const segunda = ds.load();
    lentos['an']([{ n: 'nuevo' }]);
    await segunda;
    lentos['a']([{ n: 'viejo' }]);
    await primera;
    expect(ds.items()).toEqual([{ n: 'nuevo' }]);
  });

  it('aDataSource acepta arreglo, store, DataSource u opciones', () => {
    const ds = new DataSource(pacientes);
    expect(aDataSource(ds)).toBe(ds);
    expect(aDataSource(pacientes)?.paginate()).toBe(false);
    expect(aDataSource(new ArrayStore(pacientes))).toBeInstanceOf(DataSource);
    expect(aDataSource({ store: pacientes, pageSize: 5 })?.pageSize()).toBe(5);
    expect(aDataSource(null)).toBeNull();
  });
});

describe('stores de otra librería (DevExtreme durante la migración)', () => {
  it('un store con load/byKey/key se usa tal cual, y un DataSource ajeno conserva página y grupo', async () => {
    const ajeno = {
      key: () => 'id',
      load: (o: { skip?: number; take?: number }) => Promise.resolve(pacientes.slice(o.skip ?? 0, (o.skip ?? 0) + (o.take ?? 99))),
      byKey: (k: number) => Promise.resolve(pacientes.find((p) => p.id === k)),
    };
    const ds = aDataSource<(typeof pacientes)[number]>(ajeno)!;
    await ds.load();
    expect(ds.items()).toHaveLength(4);
    expect(await ds.byKey(2 as never)).toEqual(pacientes[1]);
    const dsAjeno = { store: () => ajeno, paginate: () => false, pageSize: () => 20, group: () => 'sala', load: () => Promise.resolve([]) };
    const agrupado = aDataSource<unknown>(dsAjeno)!;
    await agrupado.load();
    expect((agrupado.items() as { key: string }[]).map((g) => g.key)).toEqual(['A', 'B', 'C']);
  });

  it('un DataSource de JIC acepta en `store` el store de un servicio que sigue en DevExtreme, y pagina sobre él', async () => {
    const ajeno = {
      key: () => 'id',
      load: (o: { skip?: number; take?: number }) => Promise.resolve(pacientes.slice(o.skip ?? 0, (o.skip ?? 0) + (o.take ?? 99))),
    };
    const ds = new DataSource<(typeof pacientes)[number]>({ store: ajeno, paginate: true, pageSize: 2 });
    await ds.load();
    expect(ds.items().map((p) => p.id)).toEqual([1, 2]);
    expect(ds.key()).toBe('id');
  });
});
