/**
 * La caja de los editores, compartida como hoja de estilos de cada componente. Etiqueta encima en el borde (static y
 * floating), afuera (outside) u oculta; outlined, filled y underlined. Todo con tokens --jic-*.
 */
export const ESTILOS_CAMPO = `
:host { display: block; min-inline-size: 0; font: var(--jic-tam) / 1.43 var(--jic-fuente); color: var(--jic-texto); }
:host(.jic-deshabilitado) { opacity: .55; pointer-events: none; }

.campo { display: flex; flex-direction: column; gap: 4px; min-inline-size: 0; }
.etiqueta-fuera { font-size: var(--jic-tam-chico); color: var(--jic-etiqueta); line-height: 1.2; }

.caja {
  --fondo-caja: var(--jic-fondo-control);
  position: relative; display: flex; align-items: center; gap: 2px;
  min-block-size: var(--jic-alto); padding-inline: 2px;
  background: var(--fondo-caja); border: 1px solid var(--jic-borde-control); border-radius: var(--jic-radio);
  transition: border-color var(--jic-transicion), box-shadow var(--jic-transicion), background var(--jic-transicion);
}
.caja[data-modo='filled'] { --fondo-caja: color-mix(in srgb, var(--jic-texto) 5%, var(--jic-fondo-control)); border-color: transparent; border-block-end-color: var(--jic-borde-control); border-end-start-radius: 0; border-end-end-radius: 0; }
.caja[data-modo='underlined'] { --fondo-caja: transparent; border-color: transparent; border-block-end-color: var(--jic-borde-control); border-radius: 0; }
.caja:hover { border-color: color-mix(in srgb, var(--jic-texto) 35%, var(--jic-borde)); }
.caja[data-modo='filled']:hover, .caja[data-modo='underlined']:hover { border-color: transparent; border-block-end-color: color-mix(in srgb, var(--jic-texto) 45%, var(--jic-borde)); }
.caja.foco { border-color: var(--jic-acento); box-shadow: 0 0 0 1px var(--jic-acento); }
.caja[data-modo='filled'].foco, .caja[data-modo='underlined'].foco { border-color: transparent; border-block-end-color: var(--jic-acento); box-shadow: 0 1px 0 0 var(--jic-acento); }
.caja.invalido, .caja.invalido:hover { border-color: var(--jic-peligro); }
.caja.invalido.foco { box-shadow: 0 0 0 1px var(--jic-peligro); }
.caja[data-modo='filled'].invalido, .caja[data-modo='underlined'].invalido { border-color: transparent; border-block-end-color: var(--jic-peligro); }
.caja[data-modo='filled'].invalido.foco, .caja[data-modo='underlined'].invalido.foco { box-shadow: 0 1px 0 0 var(--jic-peligro); }
:host(.jic-solo-lectura) .caja { --fondo-caja: color-mix(in srgb, var(--jic-texto) 3%, var(--jic-fondo-control)); border-style: dashed; }
:host(.jic-solo-lectura) .caja.foco { box-shadow: none; border-color: var(--jic-borde); }

.etiqueta {
  position: absolute; inset-inline-start: calc(var(--jic-relleno-x) - 4px); inset-block-start: 50%;
  max-inline-size: calc(100% - 2 * var(--jic-relleno-x)); padding-inline: 4px;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; pointer-events: none;
  color: var(--jic-etiqueta); transform: translateY(-50%); transform-origin: left center;
  transition: transform var(--jic-transicion), color var(--jic-transicion), inset-block-start var(--jic-transicion);
  /* El fondo empieza 3 px sobre el centro para tapar el borde y el anillo de foco, que pasan justo por ahí. */
  background: linear-gradient(to bottom, transparent calc(50% - 3px), var(--fondo-caja) calc(50% - 3px));
}
.etiqueta.arriba {
  inset-block-start: 0; transform: translateY(-50%) scale(.82);
  /* El ancho tope se mide antes de achicarla: sin dividir, se cortaba con un 18 % del campo libre. */
  max-inline-size: calc((100% - 2 * var(--jic-relleno-x)) / .82);
}
/* Con contorno, la etiqueta sobresale medio renglón por arriba: el campo le deja ese lugar, como DevExtreme en Fluent
   (margin-top de 7.5 px), y no la tapa la cabecera ni la corta un contenedor con scroll. */
.caja[data-modo='outlined']:has(> .etiqueta) { margin-block-start: calc(var(--jic-tam) * .54); }
.caja.foco .etiqueta.arriba { color: var(--jic-acento); }
.caja.invalido .etiqueta.arriba { color: var(--jic-peligro); }

input, textarea {
  flex: 1; min-inline-size: 0; block-size: calc(var(--jic-alto) - 2px); padding: 0 calc(var(--jic-relleno-x) - 2px);
  border: 0; outline: 0; background: transparent; color: inherit; font: inherit;
}
/* El autocompletado del navegador pinta su propio fondo claro y texto oscuro: en el tema oscuro el campo quedaba blanco
   (login de HSCloud). Se le devuelve el fondo y el texto de la caja; la transición larga evita el destello del fondo. */
input:-webkit-autofill, input:-webkit-autofill:hover, input:-webkit-autofill:focus {
  -webkit-text-fill-color: var(--jic-texto); caret-color: var(--jic-texto);
  box-shadow: 0 0 0 1000px var(--fondo-caja) inset; transition: background-color 100000s;
}
input::placeholder, textarea::placeholder { color: color-mix(in srgb, var(--jic-texto) 45%, transparent); }
input[readonly] { cursor: default; }

.boton-campo {
  display: inline-flex; align-items: center; justify-content: center; flex: none;
  inline-size: calc(var(--jic-alto) - 8px); block-size: calc(var(--jic-alto) - 8px);
  padding: 0; border: 0; border-radius: var(--jic-radio); background: transparent;
  color: var(--jic-texto-secundario); font-size: calc(var(--jic-tam) + 2px); cursor: pointer;
}
.boton-campo:hover { background: var(--jic-hover); color: var(--jic-texto); }
.prefijo { display: inline-flex; padding-inline-start: calc(var(--jic-relleno-x) - 4px); color: var(--jic-texto-secundario); }

/* Los botones propios ([buttons], dxi-text-box-button) van más bajos que la caja, como los del campo. */
.boton-propio { display: inline-flex; --jic-alto: calc(var(--alto-caja, var(--jic-alto)) - 8px); }
.caja { --alto-caja: var(--jic-alto); }
.mensaje-error { font-size: var(--jic-tam-chico); color: var(--jic-peligro); line-height: 1.2; }
`;
