import { EmbeddedViewRef, TemplateRef, ViewContainerRef } from '@angular/core';

let turno = 0;

/**
 * El z-index de la capa que se muestra ahora: popups, diálogos, avisos, listas, menús y paneles de carga comparten este
 * turno, así lo último que se abre queda encima de todo lo abierto antes. Con un número fijo por tipo de capa, un popup
 * (que subía en cada apertura) terminaba tapando la confirmación o la lista que se abría desde él.
 */
export function siguienteCapa(): string {
  return String(1500 + ++turno);
}

/**
 * Lleva una plantilla al final de <body> (como hace DevExtreme con popups y paneles): así ningún `overflow: hidden` o
 * `transform` de la pantalla la recorta. La vista sigue en el árbol de Angular, por lo que enlaces y detección de cambios
 * funcionan igual; se crea la primera vez que se muestra y se conserva hasta que el control se destruye.
 */
export class Capa {
  private vista: EmbeddedViewRef<unknown> | null = null;

  constructor(
    private readonly vcr: ViewContainerRef,
    private readonly plantilla: () => TemplateRef<unknown>,
  ) {}

  mostrar(): HTMLElement[] {
    this.vista ??= this.vcr.createEmbeddedView(this.plantilla());
    this.vista.detectChanges();
    // También los comentarios: son las anclas de los @if de la plantilla, y lo que un @if pinte después nace junto a su
    // ancla. Si el ancla se quedara en el control, la lista se pintaría ahí, dentro de quien la recorte o la tape.
    for (const n of this.vista.rootNodes as Node[]) if (n.parentNode !== document.body) document.body.appendChild(n);
    const nodos = this.nodos();
    const capa = siguienteCapa();
    for (const n of nodos) n.style.zIndex = capa;
    return nodos;
  }

  nodos(): HTMLElement[] {
    return (this.vista?.rootNodes ?? []).filter((n): n is HTMLElement => n instanceof HTMLElement);
  }

  get creada(): boolean {
    return this.vista !== null;
  }

  destruir(): void {
    this.vista?.destroy();
    this.vista = null;
  }
}

/** Los elementos que reciben el foco con Tab dentro de un contenedor, en orden. */
export function enfocables(contenedor: HTMLElement): HTMLElement[] {
  return Array.from(
    contenedor.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((e) => e.offsetParent !== null || e === document.activeElement);
}

/** El siguiente elemento al apretar una flecha (en círculo), Inicio o Fin. */
export function moverFoco(elementos: HTMLElement[], tecla: string, [atras, adelante]: [string, string]): HTMLElement | undefined {
  if (!elementos.length) return undefined;
  const i = elementos.indexOf(document.activeElement as HTMLElement);
  if (tecla === adelante) return elementos[(i + 1) % elementos.length];
  if (tecla === atras) return elementos.at(i <= 0 ? -1 : i - 1);
  if (tecla === 'Home') return elementos[0];
  if (tecla === 'End') return elementos.at(-1);
  return undefined;
}

/** El elemento que nombra `position.of` / `container` de DevExtreme: un selector, un elemento o `window`. */
export function resolverObjetivo(of: unknown): HTMLElement | null {
  if (!of || of === window) return null;
  if (of instanceof HTMLElement) return of;
  if (typeof of === 'string') return document.querySelector<HTMLElement>(of);
  const nativo = (of as { nativeElement?: unknown }).nativeElement;
  return nativo instanceof HTMLElement ? nativo : null;
}
