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

  // Sin su par, el nombre de DevExtreme se buscaba como fi-rr-<nombre>, que no existe, y el botón quedaba vacío: así
  // quedó el ojo de la contraseña en el login de HSCloud. Que HSCloud no use otro sin par lo vigila su verificar-estilos.
  it.each([
    ['eyeopen', 'fi fi-rr-eye'],
    ['eyeclose', 'fi fi-rr-eye-crossed'],
    ['help', 'fi fi-rr-interrogation'],
    ['runner', 'fi fi-rr-running'],
    ['fullscreen', 'fi fi-rr-expand'],
    ['attach', 'fi fi-rr-clip'],
    ['card', 'fi fi-rr-credit-card'],
    ['repeat', 'fi fi-rr-arrows-repeat'],
    ['errorcircle', 'fi fi-rr-exclamation'],
    ['fieldchooser', 'fi fi-rr-table-list'],
    ['columnfield', 'fi fi-rr-columns-3'],
  ])('%s, que usa HSCloud, → %s', (nombre, clase) => expect(resolverIcono(nombre)).toEqual({ tipo: 'clase', valor: clase }));
});
