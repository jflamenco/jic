import { siguienteCapa } from '../nucleo/capa';

/**
 * `confirm`, `alert` y `custom` con la firma de `devextreme/ui/dialog`, y `notify` con la de `devextreme/ui/notify`.
 * Se dibujan fuera de Angular (como DevExtreme) con las clases de `jic.css`. El mensaje es HTML, igual que en
 * DevExtreme: quien llama escapa lo que venga del usuario (HSCloud ya lo hace con `escaparHtml`).
 */

export interface DialogButton {
  text?: string;
  type?: 'normal' | 'default' | 'success' | 'danger';
  stylingMode?: string;
  onClick?: (e: { event: Event }) => unknown;
}

export interface CustomDialogOptions {
  title?: string;
  messageHtml?: string;
  showTitle?: boolean;
  buttons?: DialogButton[];
}

export interface CustomDialog {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- como DevExtreme: el resultado es lo que devuelva el onClick del botón.
  show(): Promise<any>;
  hide(resultado?: unknown): void;
}

export function custom(opciones: CustomDialogOptions): CustomDialog {
  let cerrar: ((resultado: unknown) => void) | null = null;
  let velo: HTMLElement | null = null;
  const focoPrevio = () => document.activeElement as HTMLElement | null;

  const hide = (resultado?: unknown) => {
    velo?.remove();
    velo = null;
    cerrar?.(resultado);
    cerrar = null;
  };

  const show = () =>
    new Promise<unknown>((resolver) => {
      const previo = focoPrevio();
      cerrar = (r) => {
        previo?.focus?.({ preventScroll: true });
        resolver(r);
      };
      velo = document.createElement('div');
      velo.className = 'jic-velo';
      velo.style.zIndex = siguienteCapa();
      const dialogo = document.createElement('div');
      dialogo.className = 'jic-dialogo';
      dialogo.setAttribute('role', 'alertdialog');
      dialogo.setAttribute('aria-modal', 'true');
      if (opciones.showTitle !== false && opciones.title) {
        const h = document.createElement('h2');
        h.className = 'jic-dialogo-titulo';
        h.id = `jic-dialogo-${Date.now()}`;
        h.textContent = opciones.title;
        dialogo.setAttribute('aria-labelledby', h.id);
        dialogo.append(h);
      }
      const mensaje = document.createElement('div');
      mensaje.className = 'jic-dialogo-mensaje';
      mensaje.innerHTML = opciones.messageHtml ?? '';
      const acciones = document.createElement('div');
      acciones.className = 'jic-dialogo-acciones';
      const botones = (opciones.buttons?.length ? opciones.buttons : [{ text: 'Aceptar', type: 'default' as const }]).map((b, i, todos) => {
        const boton = document.createElement('button');
        boton.type = 'button';
        boton.className = 'jic-boton-plano' + (b.type === 'default' || (!b.type && i === todos.length - 1) ? ' jic-principal' : '');
        boton.textContent = b.text ?? '';
        boton.addEventListener('click', (event) => hide(b.onClick ? b.onClick({ event }) : undefined));
        return boton;
      });
      acciones.append(...botones);
      dialogo.append(mensaje, acciones);
      velo.append(dialogo);
      velo.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') hide(undefined);
        if (e.key === 'Tab') {
          const i = botones.indexOf(document.activeElement as HTMLButtonElement);
          e.preventDefault();
          botones[(i + (e.shiftKey ? -1 : 1) + botones.length) % botones.length].focus();
        }
      });
      document.body.append(velo);
      (botones.find((b) => b.classList.contains('jic-principal')) ?? botones[0]).focus();
    });

  return { show, hide };
}

/** Promise<true> con «Sí», false con «No» o Escape. */
export function confirm(messageHtml: string, title = 'Confirmar'): Promise<boolean> {
  return custom({
    title,
    messageHtml,
    buttons: [
      { text: 'No', type: 'normal', onClick: () => false },
      { text: 'Sí', type: 'default', onClick: () => true },
    ],
  })
    .show()
    .then((r) => r === true);
}

export function alert(messageHtml: string, title = 'Aviso'): Promise<void> {
  return custom({ title, messageHtml, buttons: [{ text: 'Aceptar', type: 'default' }] })
    .show()
    .then(() => undefined);
}

// ---------- notify ----------

export type NotifyType = 'info' | 'success' | 'error' | 'warning' | 'custom';
export interface NotifyOptions {
  message?: string;
  type?: NotifyType;
  displayTime?: number;
  width?: number | string;
  onHidden?: () => void;
}

let pila: HTMLElement | null = null;

export function notify(mensaje: string | NotifyOptions, tipo: NotifyType = 'info', tiempo?: number): void {
  const o: NotifyOptions = typeof mensaje === 'string' ? { message: mensaje } : mensaje;
  const type = o.type ?? tipo;
  const duracion = o.displayTime ?? tiempo ?? (type === 'error' ? 5000 : 2500);
  if (!pila || !pila.isConnected) {
    pila = document.createElement('div');
    pila.className = 'jic-avisos';
    pila.setAttribute('aria-live', 'polite');
    document.body.append(pila);
  }
  const aviso = document.createElement('div');
  aviso.className = 'jic-aviso';
  aviso.dataset['tipo'] = type;
  aviso.setAttribute('role', type === 'error' ? 'alert' : 'status');
  if (o.width != null) aviso.style.inlineSize = typeof o.width === 'number' ? `${o.width}px` : o.width;
  aviso.textContent = o.message ?? '';
  const quitar = () => {
    aviso.classList.add('jic-saliendo');
    setTimeout(() => {
      aviso.remove();
      o.onHidden?.();
    }, 160);
  };
  aviso.addEventListener('click', quitar);
  pila.style.zIndex = siguienteCapa();
  pila.append(aviso);
  setTimeout(quitar, duracion);
}
