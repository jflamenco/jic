import {
  EnvironmentProviders,
  Injectable,
  InjectionToken,
  Signal,
  computed,
  effect,
  inject,
  makeEnvironmentProviders,
  provideEnvironmentInitializer,
  signal,
} from '@angular/core';

/**
 * Cómo se ven la barra principal (`<jic-toolbar principal>`), el `jic-drawer` y el menú lateral (`jic-tree-view` dentro del drawer):
 * - `marca`: barra y menú en el color de acento, con el texto claro encima.
 * - `flotante`: barra y menú como tarjetas despegadas del borde, con sombra (la que se eligió para HSCloud).
 * - `riel`: barra y menú sobre el fondo de la página, sin sombra; el menú cerrado queda como una columna de íconos.
 * - `lateral`: el menú ocupa todo el alto de la pantalla y lleva la marca arriba (`*jicTemplate="'marca'"` del drawer);
 *   la barra queda transparente, a la derecha del menú.
 */
export type JicAparienciaNombre = 'marca' | 'flotante' | 'riel' | 'lateral';

/**
 * La paleta de color de la app: `azul` es la de HSCloud; las otras cambian el acento (y con él la marca, la selección y
 * el foco) en el tema claro y en el oscuro. Los colores de los gráficos no cambian: son datos, no marca.
 */
export type JicPaletaNombre = 'azul' | 'petroleo' | 'indigo' | 'grafito' | 'rosa';

export interface JicConfig {
  /** La apariencia de toda la app. Por defecto `flotante`. */
  apariencia?: JicAparienciaNombre;
  /** La paleta de color. Por defecto `azul`. */
  paleta?: JicPaletaNombre;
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
  // La paleta se pinta al arrancar aunque ninguna pantalla use la barra o el menú.
  return makeEnvironmentProviders([{ provide: JIC_CONFIG, useValue: config }, provideEnvironmentInitializer(() => inject(JicApariencia))]);
}

/** La apariencia y la paleta vigentes; `cambiar()` y `cambiarPaleta()` las cambian en vivo (p. ej. desde las preferencias). */
@Injectable({ providedIn: 'root' })
export class JicApariencia {
  private readonly config = inject(JIC_CONFIG);
  private readonly valor = signal<JicAparienciaNombre>(this.config.apariencia ?? 'flotante');
  readonly actual = this.valor.asReadonly();
  private readonly paletaActual = signal<JicPaletaNombre>(this.config.paleta ?? 'azul');
  readonly paleta = this.paletaActual.asReadonly();
  /**
   * En `lateral`, el ancho que el menú le quita a la pantalla por cada lado: lo escribe el drawer y la barra principal
   * se corre lo mismo, porque el menú le pasa por encima.
   */
  readonly reservaDelMenu = signal({ inicio: 0, fin: 0 });

  constructor() {
    // Una clase en <html>: los tokens de jic.css cambian el acento de toda la app, pantallas de HSCloud incluidas.
    effect(() => {
      const raiz = document.documentElement;
      for (const c of [...raiz.classList]) if (c.startsWith('jic-paleta-')) raiz.classList.remove(c);
      if (this.paleta() !== 'azul') raiz.classList.add(`jic-paleta-${this.paleta()}`);
    });
  }

  cambiar(apariencia: JicAparienciaNombre): void {
    this.valor.set(apariencia);
  }

  cambiarPaleta(paleta: JicPaletaNombre): void {
    this.paletaActual.set(paleta);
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
