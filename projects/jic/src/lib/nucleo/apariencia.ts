import {
  EnvironmentProviders,
  Injectable,
  InjectionToken,
  Signal,
  computed,
  inject,
  makeEnvironmentProviders,
  signal,
} from '@angular/core';

/**
 * Cómo se ven la barra principal (`<jic-toolbar principal>`), el `jic-drawer` y el menú lateral (`jic-tree-view` dentro del drawer):
 * - `marca`: barra y menú en el color de acento, con el texto claro encima.
 * - `flotante`: barra y menú como tarjetas despegadas del borde, con sombra (la que se eligió para HSCloud).
 * - `riel`: barra y menú sobre el fondo de la página, sin sombra; el menú cerrado queda como una columna de íconos.
 */
export type JicAparienciaNombre = 'marca' | 'flotante' | 'riel';

export interface JicConfig {
  /** La apariencia de toda la app. Por defecto `flotante`. */
  apariencia?: JicAparienciaNombre;
  /**
   * Qué hace el botón de exportar de una grilla cuando la pantalla no cancela `onExporting` (como `dxDataGrid.defaultOptions`
   * con `onExporting` en HSCloud). Recibe el mismo evento.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- el evento de la grilla; tiparlo aquí ataría el núcleo a la grilla.
  exportarGrilla?: (e: any) => void | Promise<void>;
}

export const JIC_CONFIG = new InjectionToken<JicConfig>('JIC_CONFIG', { providedIn: 'root', factory: () => ({}) });

/** En `app.config.ts`: `providers: [provideJic({ apariencia: 'marca' })]`. */
export function provideJic(config: JicConfig): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: JIC_CONFIG, useValue: config }]);
}

/** La apariencia vigente; `cambiar()` la cambia en vivo (p. ej. desde las preferencias del usuario). */
@Injectable({ providedIn: 'root' })
export class JicApariencia {
  private readonly valor = signal<JicAparienciaNombre>(inject(JIC_CONFIG).apariencia ?? 'flotante');
  readonly actual = this.valor.asReadonly();

  cambiar(apariencia: JicAparienciaNombre): void {
    this.valor.set(apariencia);
  }
}

/** La que manda en un control: la de su atributo `apariencia`, si la tiene, o la de la app. */
export function aparienciaEfectiva(propia: Signal<JicAparienciaNombre | undefined>): Signal<JicAparienciaNombre> {
  const app = inject(JicApariencia);
  return computed(() => propia() ?? app.actual());
}

/**
 * Los tokens de un contenedor pintado con el color de marca: texto claro, hover y bordes del mismo claro. Lee
 * --jic-sobre-marca y --jic-marca, que nadie redefine aquí: un var() del mismo elemento tomaría el valor nuevo.
 */
export const TOKENS_SOBRE_MARCA = `
  --jic-acento: var(--jic-sobre-marca);
  --jic-texto-sobre-acento: var(--jic-marca);
  --jic-texto: var(--jic-acento);
  --jic-texto-secundario: color-mix(in srgb, var(--jic-acento) 72%, transparent);
  --jic-borde: color-mix(in srgb, var(--jic-acento) 28%, transparent);
  --jic-fondo-control: color-mix(in srgb, var(--jic-acento) 12%, transparent);
  --jic-hover: color-mix(in srgb, var(--jic-acento) 14%, transparent);
  --jic-activo: color-mix(in srgb, var(--jic-acento) 24%, transparent);
  --jic-seleccion: color-mix(in srgb, var(--jic-acento) 18%, transparent);
  --jic-foco: color-mix(in srgb, var(--jic-acento) 45%, transparent);
  color: var(--jic-texto);
`;
