import { resolverIcono } from './iconos';

describe('resolverIcono', () => {
  it.each([
    ['save', 'fi fi-rr-disk'],
    ['plus', 'fi fi-rr-plus'],
    ['overflow', 'fi fi-rr-menu-dots-vertical'],
    ['fi fi-tr-comment-alt-medical', 'fi fi-tr-comment-alt-medical'],
    ['fi-rr-calendar', 'fi fi-rr-calendar'],
  ])('%s → %s', (nombre, clase) => expect(resolverIcono(nombre)).toEqual({ tipo: 'clase', valor: clase }));

  it('una dirección es imagen', () => expect(resolverIcono('assets/logo.svg')?.tipo).toBe('imagen'));
  it('vacío no dibuja nada', () => expect(resolverIcono('')).toBeNull());
});
