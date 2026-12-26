import { Directive, ElementRef, OnInit, inject, input } from '@angular/core';

/** `[jicAlCrear]="fn"`: llama fn con el elemento una vez creado (para onRowPrepared, sin recorrer el DOM después). */
@Directive({ selector: '[jicAlCrear]' })
export class JicAlCrear implements OnInit {
  readonly jicAlCrear = input<((el: HTMLElement) => void) | null | undefined>();
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  ngOnInit(): void {
    this.jicAlCrear()?.(this.el);
  }
}
