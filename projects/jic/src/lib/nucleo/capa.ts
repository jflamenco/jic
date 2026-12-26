import { EmbeddedViewRef, TemplateRef, ViewContainerRef } from '@angular/core';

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
    if (!this.vista) {
      this.vista = this.vcr.createEmbeddedView(this.plantilla());
      this.vista.detectChanges();
    }
    const nodos = this.nodos();
    for (const n of nodos) if (n.parentNode !== document.body) document.body.appendChild(n);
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

/** El elemento que nombra `position.of` / `container` de DevExtreme: un selector, un elemento o `window`. */
export function resolverObjetivo(of: unknown): HTMLElement | null {
  if (!of || of === window) return null;
  if (of instanceof HTMLElement) return of;
  if (typeof of === 'string') return document.querySelector<HTMLElement>(of);
  const nativo = (of as { nativeElement?: unknown }).nativeElement;
  return nativo instanceof HTMLElement ? nativo : null;
}
