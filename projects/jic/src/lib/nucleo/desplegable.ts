import { DestroyRef, TemplateRef, ViewContainerRef, inject, signal } from '@angular/core';
import { Capa } from './capa';

export interface PosicionDesplegable {
  top: number;
  left: number;
  width: number;
  /** Tope del ancho en las listas que se ajustan a su contenido (`.ajustable`). */
  anchoMaximo: number;
  maxHeight: number;
  arriba: boolean;
}

/** Hasta dónde crece una lista que se ajusta a su contenido; lo que pase de ahí sigue en otra línea. */
const ANCHO_MAXIMO = 480;

/**
 * La lista que se abre bajo un campo (combo, etiquetas, fecha, botón con menú). Va en <body> para que nada la recorte,
 * se ubica bajo el campo o encima si abajo no cabe, sigue al campo si la pantalla se desplaza y se cierra al tocar
 * afuera. Se usa desde el constructor del control que la abre.
 */
export class Desplegable {
  readonly abierto = signal(false);
  readonly posicion = signal<PosicionDesplegable>({ top: 0, left: 0, width: 0, anchoMaximo: 0, maxHeight: 320, arriba: false });
  /** El tamaño que el usuario le dio arrastrando la esquina; se recuerda mientras viva el control. */
  private readonly tamano = signal<{ ancho: number; alto: number } | null>(null);
  private readonly capa: Capa;
  private cuadro = 0;
  private readonly seguir = () => {
    cancelAnimationFrame(this.cuadro);
    this.cuadro = requestAnimationFrame(() => this.ubicar());
  };
  // La lista que se ajusta a su contenido crece al llegar más ítems: se vuelve a ubicar para que no salga de la pantalla.
  private readonly observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(this.seguir);
  private readonly tocarAfuera = (e: PointerEvent) => {
    const t = e.target as Node;
    if (this.ancla().contains(t) || this.capa.nodos().some((n) => n.contains(t))) return;
    this.alCerrarPorFuera();
  };

  constructor(
    plantilla: () => TemplateRef<unknown>,
    private readonly ancla: () => HTMLElement,
    private readonly opciones: { ancho?: () => number | string | null | undefined; altoMaximo?: () => number } = {},
    private readonly alCerrarPorFuera: () => void = () => this.cerrar(),
  ) {
    this.capa = new Capa(inject(ViewContainerRef), plantilla);
    inject(DestroyRef).onDestroy(() => {
      this.quitarOyentes();
      this.capa.destruir();
    });
  }

  abrir(): void {
    if (this.abierto()) return;
    this.ubicar();
    this.abierto.set(true);
    this.capa.mostrar();
    document.addEventListener('pointerdown', this.tocarAfuera, true);
    window.addEventListener('resize', this.seguir);
    window.addEventListener('scroll', this.seguir, true);
    requestAnimationFrame(() => {
      this.ubicar();
      const panel = this.panel();
      if (panel && this.abierto()) this.observador?.observe(panel);
    });
  }

  cerrar(): void {
    if (!this.abierto()) return;
    this.abierto.set(false);
    this.quitarOyentes();
  }

  /** El panel, para medirlo o enfocar dentro. */
  panel(): HTMLElement | undefined {
    return this.capa.nodos()[0];
  }

  ubicar(): void {
    const r = this.ancla().getBoundingClientRect();
    const margen = 4;
    const tamano = this.tamano();
    const alto = tamano?.alto ?? this.opciones.altoMaximo?.() ?? 320;
    const abajo = window.innerHeight - r.bottom - margen - 8;
    const encima = r.top - margen - 8;
    const arriba = abajo < Math.min(alto, 180) && encima > abajo;
    const anchoPedido = this.opciones.ancho?.();
    const ancho = tamano
      ? tamano.ancho
      : typeof anchoPedido === 'number'
        ? anchoPedido
        : anchoPedido
          ? Math.max(r.width, parseFloat(anchoPedido) || r.width)
          : r.width;
    // Con ancho 'auto' el panel crece con su contenido: se corre por lo que mide ya abierto, no por el ancho del ancla.
    const ocupa = Math.max(ancho, this.panel()?.offsetWidth ?? 0);
    const left = Math.max(8, Math.min(r.left, window.innerWidth - ocupa - 8));
    this.posicion.set({
      top: arriba ? r.top - margen : r.bottom + margen,
      left,
      width: Math.min(ancho, window.innerWidth - 16),
      anchoMaximo: Math.min(tamano ? ancho : Math.max(ancho, ANCHO_MAXIMO), window.innerWidth - 16),
      maxHeight: Math.max(120, Math.min(alto, arriba ? encima : abajo)),
      arriba,
    });
  }

  /** Arrastrar la esquina del panel le cambia el tamaño (en la lista que abre hacia arriba, la esquina va arriba). */
  redimensionar(e: PointerEvent): void {
    const panel = this.panel();
    if (!panel) return;
    const asa = e.currentTarget as HTMLElement;
    asa.setPointerCapture(e.pointerId);
    const { offsetWidth: ancho, offsetHeight: alto } = panel;
    const arriba = this.posicion().arriba;
    const mover = (m: PointerEvent) => {
      this.tamano.set({
        ancho: Math.max(160, ancho + m.clientX - e.clientX),
        alto: Math.max(120, alto + (arriba ? e.clientY - m.clientY : m.clientY - e.clientY)),
      });
      this.ubicar();
    };
    const soltar = () => {
      asa.removeEventListener('pointermove', mover);
      asa.removeEventListener('pointerup', soltar);
      asa.removeEventListener('pointercancel', soltar);
    };
    asa.addEventListener('pointermove', mover);
    asa.addEventListener('pointerup', soltar);
    asa.addEventListener('pointercancel', soltar);
  }

  private quitarOyentes(): void {
    document.removeEventListener('pointerdown', this.tocarAfuera, true);
    window.removeEventListener('resize', this.seguir);
    window.removeEventListener('scroll', this.seguir, true);
    this.observador?.disconnect();
    cancelAnimationFrame(this.cuadro);
  }
}

/** La hoja del panel desplegable y sus ítems, compartida por combo, etiquetas y menús. */
export const ESTILOS_DESPLEGABLE = `
.desplegable {
  position: fixed; z-index: calc(var(--jic-capa) + 20); display: flex; flex-direction: column; overflow: hidden;
  background: var(--jic-fondo); color: var(--jic-texto); font: var(--jic-tam) / 1.43 var(--jic-fuente);
  border: 1px solid var(--jic-borde); border-radius: var(--jic-radio); box-shadow: var(--jic-sombra-flotante);
  animation: jic-desplegar var(--jic-transicion);
}
.desplegable.arriba { transform: translateY(-100%); animation-name: jic-desplegar-arriba; }
.desplegable .lista { flex: 1; min-block-size: 0; overflow: auto; padding-block: 4px; overscroll-behavior: contain; }
.desplegable .item {
  display: flex; align-items: center; gap: var(--jic-espacio); min-block-size: var(--jic-alto);
  padding: 4px var(--jic-relleno-x); cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.desplegable.ajustable { inline-size: max-content; }
.desplegable.ajustable .item { white-space: normal; overflow-wrap: anywhere; }
.desplegable .asa {
  position: absolute; inset-block-end: 0; inset-inline-end: 0; inline-size: 14px; block-size: 14px;
  cursor: nwse-resize; touch-action: none;
  background: linear-gradient(135deg, transparent 55%, var(--jic-texto-secundario) 55% 62%, transparent 62% 76%, var(--jic-texto-secundario) 76% 83%, transparent 83%);
}
.desplegable.arriba .asa {
  inset-block: 0 auto; cursor: nesw-resize;
  background: linear-gradient(45deg, transparent 55%, var(--jic-texto-secundario) 55% 62%, transparent 62% 76%, var(--jic-texto-secundario) 76% 83%, transparent 83%);
}
.desplegable .item.resaltado { background: var(--jic-hover); }
.desplegable .item.elegido { background: var(--jic-seleccion); color: var(--jic-acento); font-weight: 600; }
.desplegable .item.elegido.resaltado { background: color-mix(in srgb, var(--jic-acento) 18%, transparent); }
.desplegable .grupo {
  position: sticky; inset-block-start: -4px; padding: 6px var(--jic-relleno-x) 2px; background: var(--jic-fondo);
  font-size: var(--jic-tam-chico); font-weight: 700; color: var(--jic-texto-secundario); text-transform: uppercase; letter-spacing: .04em;
}
.desplegable .vacio { padding: 10px var(--jic-relleno-x); color: var(--jic-texto-secundario); }
.desplegable .mas { display: flex; justify-content: center; padding: 6px; }
@keyframes jic-desplegar { from { opacity: 0; transform: translateY(-4px); } }
@keyframes jic-desplegar-arriba { from { opacity: 0; transform: translateY(calc(-100% + 4px)); } }
@media (prefers-reduced-motion: reduce) { .desplegable { animation: none; } }
@media (pointer: coarse) { .desplegable .asa { display: none; } }
`;
