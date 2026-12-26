import { Directive, TemplateRef, inject, input } from '@angular/core';

/**
 * `*jicTemplate="let d of 'content'"`: la misma forma que `*dxTemplate`, para que la migración sea cambiar el nombre.
 * El control dueño la busca por nombre (`cellTemplate="resumen"`, `itemTemplate="item"`, la 'content' del popup).
 */
@Directive({ selector: '[jicTemplate]' })
export class JicTemplate {
  /** Sin nombre (`<div *jicTemplate>`) es la plantilla del elemento que la contiene, p. ej. un ítem de toolbar. */
  readonly jicTemplateOf = input<string>('');
  readonly plantilla = inject<TemplateRef<{ $implicit: unknown; [extra: string]: unknown }>>(TemplateRef);
}

/** La plantilla con ese nombre, o null. Acepta también una TemplateRef pasada directo por input. */
export function plantillaPorNombre(
  plantillas: readonly JicTemplate[],
  nombre: string | TemplateRef<unknown> | null | undefined,
): TemplateRef<{ $implicit: unknown; [extra: string]: unknown }> | null {
  if (!nombre) return null;
  if (nombre instanceof TemplateRef) return nombre as TemplateRef<{ $implicit: unknown; [extra: string]: unknown }>;
  return plantillas.find((p) => p.jicTemplateOf() === nombre)?.plantilla ?? null;
}

/** Lo que reemplaza a `DxTemplateModule`. */
export const JicTemplateModule = [JicTemplate] as const;
