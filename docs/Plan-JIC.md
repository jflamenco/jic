# Plan: JIC, los controles propios de HSCloud

**Objetivo.** Sacar DevExtreme de HSCloud (licencia de 899.99 USD) con una librería Angular propia que se vea y se
comporte igual o mejor, y que la migración de cada pantalla sea mecánica: cambiar el prefijo de las etiquetas y los
imports, sin tocar atributos, eventos ni el código que lee `e.value`, `e.data`, `e.component` o `.instance`.

## Qué hay hoy en HSCloud (medido en `proyecto-hscloud` master 6e994b2, 2026-12-26)

382 archivos `.ts` importan DevExtreme 26.1.4. Instancias de cada control (y en cuántos archivos):

| Control                                                                                                                                                    | Instancias    | Archivos | Fase         |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | -------- | ------------ |
| dx-button                                                                                                                                                  | 1,133         | 274      | 1 ✓          |
| dx-select-box                                                                                                                                              | 415           | 161      | 2            |
| dx-text-box                                                                                                                                                | 280           | 122      | 1 ✓          |
| dx-data-grid                                                                                                                                               | 237           | 162      | 3 y 4        |
| dx-popup                                                                                                                                                   | 222           | 148      | 1 ✓          |
| dx-number-box                                                                                                                                              | 197           | 100      | 1 ✓          |
| dx-date-box                                                                                                                                                | 156           | 78       | 2            |
| dx-check-box                                                                                                                                               | 124           | 61       | 1 ✓          |
| dx-text-area                                                                                                                                               | 85            | 65       | 1 ✓          |
| dx-load-indicator                                                                                                                                          | 48            | 42       | 1 ✓          |
| dx-scroll-view                                                                                                                                             | 44            | 39       | 5            |
| dx-form                                                                                                                                                    | 43            | 34       | 4            |
| dx-toolbar                                                                                                                                                 | 33            | 30       | 3            |
| dx-load-panel                                                                                                                                              | 30            | 26       | 1 ✓          |
| dx-validation-group / dx-validator                                                                                                                         | 17 / 12       | 15 / 6   | 4            |
| dx-tag-box, dx-list, dx-drop-down-button, dx-lookup                                                                                                        | 17, 17, 16, 3 |          | 2            |
| dx-radio-group, dx-button-group, dx-switch, dx-tabs, dx-tab-panel, dx-file-uploader, dx-tooltip, dx-popover, dx-accordion, dx-tree-view, dx-date-range-box | 11 o menos    |          | 5            |
| dx-html-editor, dx-chart, dx-scheduler, dx-tree-list, dx-stepper, dx-drawer, dx-sortable, dx-speed-dial-action, dx-box, dx-calendar, dx-autocomplete       | 6 o menos     |          | 5 (al final) |

Dentro de la grilla: 1,747 `dxi-column`; desplazamiento virtual en 101; edición en 44 (cell 19, row 17, popup 6, batch 1,
form 1); selección single 33 / multiple 16; exportar a Excel en 70 (PDF en 19); totales en 82; agrupación en 28;
`remoteOperations` en 4. Más: `confirm` de `devextreme/ui/dialog` (104 llamadas en 68 archivos), `alert` (6), `custom` (1),
`CustomStore` (109, casi todos por `core/data/store-remoto.ts`), `DataSource` (31). Métodos por instancia más usados:
`refresh` 23, `validate` 16, `addRow` 11, `updateData` 10, `saveEditData` 10, `cancelEditData` 8.

175 hojas `.scss` retocan clases internas de DevExtreme (`.dx-toolbar` 110, `.dx-datagrid-header-panel` 94, `.dx-row`
38…): al migrar una pantalla, esos retoques dejan de aplicar y se revisan a mano (el script los avisa).

## Decisiones

- **Angular 22 standalone, signals, OnPush, sin dependencias** fuera de Angular. Exportar a Excel/PDF usará exceljs y
  jspdf, que HSCloud ya tiene (claude, 2026-12-26).
- **Prefijo `jic-`** (usuario, 2026-12-26): `dx-button` → `jic-button`, `dxi-column` → `jici-column`, `dxo-scrolling` →
  `jico-scrolling`, `*dxTemplate` → `*jicTemplate`. Con un prefijo propio DevExtreme y JIC conviven y se migra una
  pantalla a la vez.
- **Misma API que DevExtreme** en nombres de inputs, outputs y forma de los eventos. `Jic…Module` reemplaza a
  `Dx…Module`; `Dx…Component` pasa a la clase `Jic…` (`DxPopupComponent` → `JicPopup`). Las opciones que en HSCloud se
  escriben como objetos sueltos (`[options]` de un ítem de toolbar) aceptan strings, como en DevExtreme.
- **Tokens.** Los controles leen sólo `--jic-*` (`estilos/jic.css`), y cada uno cae primero en el token de HSCloud
  (`--accent-color`, `--dx-component-height`, `--dx-border-radius`, `--hs-font-*`, `--hs-color-aviso`…). Dentro de HSCloud
  el tema claro, el oscuro y el compacto cambian solos, sin revisar pantallas.
- **Compacto web en cada control**: con `.dx-compact` en `<html>` (la que ya pone `ThemeService`) o `.jic-compacto` en
  cualquier contenedor: 24 px de alto, 12 px de letra, rellenos menores.
- **Íconos**: los nombres de DevExtreme (`save`, `overflow`, `exportxlsx`…) se dibujan con Flaticon UIcons, que HSCloud ya
  carga; una clase completa (`fi fi-tr-…`) o una imagen pasan tal cual. Los 102 nombres que usa HSCloud resuelven.
- **Fechas del servidor**: «yyyy-MM-dd» se lee como día local, no UTC (el error que corre un día las fechas del PACS).
- **El `onValueChanged` de los editores también avisa cambios hechos desde el código** (sin `e.event`), como DevExtreme.
- **La validación valida cuando DevExtreme valida** (usuario, 2026-12-30: «que funcione tal y como los de DevExtreme»;
  validar sólo al perder el foco causaba problemas). Medido en el código de DevExtreme 26.1.4: el validador valida en
  cada cambio de valor, del usuario o del código (no sólo los del usuario, como hacía JIC antes de un primer
  `validate()`), menos el vaciado de `reset()`; revalida al cambiar las reglas de un campo validado; un editor
  deshabilitado pasa; el error propio del editor (fecha mal escrita, `invalidDateMessage`/`dateOutOfRangeMessage`) gana
  a las reglas. En el formulario igual, también si la pantalla ya escribió el valor en `formData`, y un `formData` vacío
  quita los mensajes. En la grilla, la celda que cambia se valida al momento (antes, sólo al guardar). Las reglas siguen
  a DevExtreme en `false` y arreglos para `required`, `stringLength` con texto vacío, y los mensajes son los de
  `messages/es.json` con el nombre del campo («Edad fuera de rango»). Pruebas en validacion.spec.ts y edicion.spec.ts.
- **Cuarta apariencia `lateral`** (usuario, 2026-12-26): menú a todo el alto de la pantalla con la marca arriba y la barra
  transparente a su derecha. El drawer avisa por `JicApariencia.reservaDelMenu` cuánto ocupa, y la barra se corre eso.
  La app pone la marca en `*jicTemplate="'marca'"` del drawer y oculta la de la barra con `[visible]`.
- **Paletas de color** (usuario, 2026-12-26): `azul` (la de HSCloud), `turquesa`, `uva` y `granate`, con
  `provideJic({ paleta })` y `JicApariencia.cambiarPaleta()`. Una clase en `<html>` cambia `--accent-color`, así que
  también cambian las pantallas propias de HSCloud. Los gráficos no cambian de colores (son datos, no marca).
- **Editor de texto sin dependencias** (usuario, 2026-12-26): la barra completa de DevExtreme se hace con los comandos de
  edición del navegador y código propio, no con Quill. Las tablas se editan sobre el DOM y no entran a Deshacer. El HTML
  pasa por un sanitizador propio de lista blanca (`limpiarHtml`), porque el de Angular borra los estilos de color,
  tamaño, fuente y alineación.

## Entregas

1. **Básicos** — button, text-box, number-box, check-box, text-area, load-indicator, load-panel, popup con
   `jici-popup-toolbar-item`, `confirm`/`alert`/`custom`/`notify`; app demo; script de migración. _(rama
   `fase-1-controles-basicos`)_
2. **Listas y fechas** — select-box, tag-box, lookup, list, drop-down-button, `CustomStore`/`DataSource`/`ArrayStore`
   con las `loadOptions` de DevExtreme (searchValue, filter, skip, take); date-box (date, datetime, time), date-range-box,
   calendar.
   2b. **Toolbar principal y menú lateral, mejores que DevExtreme** (usuario, 2026-12-26: «la apariencia si los puedes
   hacer mejor aún», y en especial el toolbar principal y el sidenav, en función y apariencia). Hoy son
   `shared/header` (`dx-toolbar` con ítems, `locateInMenu`, plantilla de menú) y `layouts/sidenav-toolbar` +
   `shared/sidenav` (`dx-drawer` shrink/overlap con riel de 48 px según pantalla, `dx-tree-view` del menú, `dx-tabs` de
   las pestañas del grupo). Entregan `jic-toolbar` (genérico, con menú ⋮ automático por ancho; `principal` la vuelve la
   barra de la app), `jic-drawer`, `jic-tree-view` (el menú lateral: riel con nombre y submenú al costado, filtro,
   grupos recordados, ítem activo a la vista, teclado de árbol) y `jic-tabs`. Estilo elegido (usuario, 2026-12-26): **tarjeta flotante** — menú y contenido como tarjetas sobre
   `--base-bg`, ítem activo con barra de acento a la izquierda y sus pantallas debajo, buscador grande (Ctrl K) al
   centro del encabezado, encabezado sin barra propia sobre el fondo de página.
   Cambio (usuario, 2026-12-26): **los tres estilos, intercambiables** — `marca` (menú en el color de acento, activa
   sólida), `flotante` (el de arriba) y `riel` (íconos de módulos + panel de pantallas). Se elige una vez para toda la
   app con `provideJic({ apariencia: 'flotante' })`, y el servicio `JicApariencia` (una señal) la cambia en vivo, como el
   tema oscuro, para poder ofrecerla como preferencia del usuario. `[apariencia]` en un control la fija sólo ahí.
3. **Grilla de consulta** — columnas (`width="auto"`, `minWidth`, `hidingPriority`, plantillas, `calculateCellValue`,
   formatos), orden, header filter, search panel, selector de columnas, redimensionar, fila enfocada y selección,
   desplazamiento virtual, totales, toolbar, exportar a Excel/PDF (reemplaza `devextreme/excel_exporter` y
   `pdf_exporter` en `core/utils/exportar-grilla.ts`), y la API (`refresh`, `searchByText`, `showColumnChooser`,
   `columnOption`, `getVisibleColumns`, `getVisibleRows`).
   **Lo problemático de DevExtreme, resuelto** (usuario, 2026-12-26: la columna de comandos y la primera columna se
   ensanchan con el árbol de agrupado y se pierde espacio). En JIC:
   - El agrupado no agrega columnas de sangría: la fila de grupo ocupa todo el ancho y sangra sólo su propio texto
     (16 px por nivel); las filas de datos no se corren. Un riel fino de color a la izquierda marca el nivel.
   - La columna de comandos mide exactamente sus íconos (32 px cada uno, 24 en compacto), queda fija a la izquierda
     al desplazar en horizontal, y desde el tercer comando los demás van a un ⋮ de la fila (modo auto). `width="auto"`
     y anchos fijos viejos en esa columna se ignoran: el ancho lo da el contenido.
   - La fila de grupo trae el conteo y sus totales alineados bajo su columna, en la misma línea.
4. **Edición y formularios** — edición cell/row/popup/batch, agrupación, `remoteOperations`, dx-form, validator y
   validation-group.
5. **Lo demás** — scroll-view, toolbar con menú ⋮ automático, tabs, tab-panel, radio-group, switch, button-group,
   file-uploader, tooltip, popover, accordion, tree-view. Al final html-editor, chart y scheduler (uso de 1 a 6
   pantallas): ahí se decide si se hace propio o se usa otra pieza.
6. **Retiro** — cuando ninguna pantalla importa DevExtreme: definir en HSCloud los `--dx-*` que hoy emite el tema
   fluent (están en `.design-sync/tokens`), quitar `devextreme`, `devextreme-angular` y los bundles de tema.

Cada fase se prueba en pantallas reales de HSCloud antes de pasar a la siguiente.

## Reglas que no cambian

- Ningún valor fijo de color, letra o radio en un control: todo `var(--jic-*)`.
- Un atributo que HSCloud enlaza (`[x]`, `(x)`) y JIC no declara impide migrar ese componente: el script lo informa.
- Cada control nuevo entra con sus pruebas (`pnpm test`) y su sección en la demo.

## Avance

- 2026-12-26: inventario, decisiones y fase 1 completa en la rama `fase-1-controles-basicos`: 8 controles, diálogos,
  55 pruebas verdes, demo y `herramientas/migrar.mjs`. Contra HSCloud master 6e994b2 el script deja listos 42 de 382
  componentes (los que sólo usan controles de la fase 1); el resto espera select-box, date-box y la grilla.
- 2026-12-26 (tarde): fase 2 en la rama `fase-2-listas-y-fechas`: CustomStore/ArrayStore/DataSource, select-box,
  tag-box, list, drop-down-button, scroll-view, date-box, calendar y date-range-box. 92 pruebas. El script deja listos
  128 de 382 componentes; lo que frena al resto es sobre todo la grilla (162), su toolbar y dx-form.
- 2026-12-26 (noche): copia aparte de HSCloud (el repo original no se toca) con sus dependencias instaladas y las 128
  pantallas migradas por el script: `ng build` compila con 0 errores bajo `strictTemplates`. Para lograrlo, los imports
  de datos quedan en DevExtreme hasta el final (`--datos`) y los controles JIC aceptan sus stores y DataSource.
- 2026-12-26 (noche): fase 2b en la misma rama: `jic-toolbar`, `jic-drawer`, `jic-tree-view`, `jic-tabs`,
  `provideJic`/`JicApariencia` y las tres apariencias. 102 pruebas. La copia de HSCloud compila con 142 pantallas
  migradas (el encabezado entre ellas). El layout (`sidenav-toolbar` + `sidenav`) queda para pasarlo a mano: usa
  `devextreme/events` y tipos de `devextreme/ui/drawer`; los pasos están en Migrar-desde-DevExtreme.md.
- 2026-12-26 (noche): ajustes de Julio sobre la demo: barra de desplazamiento tenue como la de DevExtreme
  (`.jic-desplazable`) y la etiqueta flotante ya no queda tachada por el borde. La demo es una página privada; al
  actualizarla no se borran los archivos viejos (un índice en caché pidió una hoja borrada).
- 2026-12-26 (noche): fase 3 en la rama `fase-3-grilla`: `jic-data-grid` con columnas (formato, lookup, plantillas,
  `calculateCellValue`/`DisplayValue`/`SortValue`, `customizeText`, fijas, `hidingPriority` con detalle de la fila), orden,
  búsqueda con resaltado, filtro de encabezado, selección, fila enfocada con teclado, paginador, desplazamiento virtual,
  totales, toolbar con `searchPanel`/`exportButton`/`columnChooserButton`, selector de columnas y la API que HSCloud llama.
  Los tres pedidos de Julio quedaron: agrupar sin columnas de sangría, totales del grupo en su fila bajo su columna, y
  la columna de comandos primera, fija y a ancho exacto con ⋮ desde el tercer comando. `exportDataGridExcel` y
  `exportDataGridPdf` escriben en la hoja de exceljs o el documento de jsPDF que la app ya crea; `provideJic({
exportarGrilla })` reemplaza el `onExporting` por defecto de `main.ts`. 114 pruebas. La copia de HSCloud compila con
  234 componentes migrados (90 de las 162 grillas); las demás esperan la edición (fase 4: `dxo-editing`, `dx-form`).
- 2026-12-26 (noche): fase 4 en la rama `fase-4-edicion`: validación (`jic-validator`, reglas de DevExtreme con sus
  mensajes en español, `jic-validation-group`), `jic-form` (ítems, grupos, pestañas, botones, `colCountByScreen`,
  `[items]`), `jic-switch`, botones propios en `jic-text-box`, fila de filtro y los cinco modos de edición de la grilla
  con sus eventos en el orden de DevExtreme. Ajustes de Julio en la demo: campo con error subrayado sin el borde encima
  de la etiqueta, editores del formulario a todo el ancho y el interruptor con la etiqueta al lado. 148 pruebas. La
  copia de HSCloud compila con 297 componentes migrados; los 85 que faltan esperan controles de la fase 5
  (button-group, radio-group, file-uploader, lookup, tooltip, tab-panel, accordion, chart) o tipos de DevExtreme.
- 2026-12-26 (noche): fase 5 en la rama `fase-5-resto`: `jic-radio-group`, `jic-button-group`, `jic-file-uploader`,
  `jic-tooltip`, `jic-popover`, `jic-context-menu` (también en la grilla: ordenar, agrupar y fijar desde el encabezado,
  `onContextMenuPreparing` para las filas), `jic-lookup` (el combo con búsqueda por defecto), `jic-tab-panel` (cada
  pestaña se pinta al abrirla y se conserva) y `jic-accordion`. Pedidos de Julio: fila de filtro sin bordes y en la demo
  las opciones de bordes, líneas y filas alternas de la grilla. Las barras de popup pintan cualquier control, no sólo
  botones, y `itemType="separator"` pinta una línea. 158 pruebas. La copia de HSCloud compila con 331 componentes
  migrados; los 51 que faltan esperan `dx-chart` (4), `dxo-master-detail` (2), `dxi-column` con `lookup` anidado o
  tipos y módulos de `devextreme/*` (exportadores, localización, chat, tree-list, sortable, drawer).
- 2026-12-26 (noche): fase 5b en la rama `fase-5b-tipos`, elegida por Julio (usuario, 2026-12-26) antes que los
  gráficos. Los espacios de nombres de tipos (`DxDataGridTypes`, `DxButtonTypes`… → `JicDataGridTypes`…), `EditorStyle`,
  `ValidationRule`, los eventos de edición y los exportadores salen de `'jic'` con su nombre, y el migrador traduce
  también los imports de `devextreme/common`, `devextreme/ui/data_grid`, `text_box`, `select_box` y los exportadores.
  Un módulo de DevExtreme importado sin usar se quita al migrar. Grilla: `jico-master-detail` con `expandRow`,
  `collapseRow` e `isRowExpanded`; `[editing]` y `[lookup]` como objetos; `activeStateEnabled` aceptado. Editores
  creados por `jicWidget`: `option('mode', …)` y `option({ items, value })` cambian sus entradas, y la caja de texto
  tiene `getButton(nombre)`. 162 pruebas. La copia de HSCloud compila con 363 componentes migrados; los 19 que faltan:
  gráficos (4), un solo uso (8: árbol de cuentas, tablero ordenable, autocompletar, caja, pasos, editor de texto
  enriquecido ×2, planificador), arranque de la app (5), `dxo-search` suelto dentro de una grilla (1, no hace nada
  en DevExtreme: se borra la línea) y `panel-lateral` (1, usa `TreeList.getInstance`).
- 2026-12-26 (noche): pedido de Julio sobre la apariencia «marca»: el menú lateral no llegaba abajo, quedaba separado
  de la barra, el contenido no se desplazaba y la barra amontonaba todo a la izquierda. La causa era una regla `.marca`
  de la demo que alcanzaba al host de la barra y del menú, porque las apariencias se marcaban con clases sin prefijo.
  Ahora son `jic-principal`, `jic-marca`, `jic-flotante` y `jic-riel`, así ninguna regla de la app las toca. El ícono
  `menu` de DevExtreme pasa a `menu-burger` (antes no se veía).
- 2026-12-26 (noche): Julio pidió los íconos del menú minimizado: con revealMode slide el riel mostraba el borde
  derecho del panel, sin íconos. Ahora el riel se ve desde su borde en las tres apariencias.
- 2026-12-26 (noche): fase 6 en la rama `fase-6-graficos`: `jic-chart` en SVG con lo que usan las cuatro pantallas
  (tablero ×2, glucometría, signos vitales): barras, barras apiladas (`seriesTemplate`), líneas y curvas, `rotated`,
  ejes con marcas redondas, cuadrícula, etiquetas con `customizeText`, leyenda y tooltip (`customizeTooltip`; en las
  líneas, una guía vertical con todas las series). Series con la paleta `--jic-serie-1…8` (validada para daltonismo;
  HSCloud puede dar `--hs-serie-N`). La grilla gana `onCellPrepared`. El migrador ignora lo comentado en las plantillas
  y suma los atributos de dos directivas con la misma etiqueta (`jico-label`). 166 pruebas. La copia de HSCloud
  compila con 367 componentes migrados; faltan 15: un solo uso (8), arranque de la app (5), `dxo-search` suelto (1) y
  `panel-lateral` (1).
- 2026-12-26 (noche): fase 7 en la rama `fase-7-un-solo-uso`: `jic-autocomplete` (el combo que sugiere al escribir:
  su valor es el texto, `filterOperation`, `minSearchLength`, `maxItemCount`), `jic-box` (`ratio`, `baseSize`,
  `shrink`), `jic-stepper` (con `linear` el clic sólo vuelve atrás; adelante decide la pantalla), `jic-sortable`
  (arrastrar desde `handle` o Alt + flechas, `onReorder`) y `jic-html-editor` propio, sin dependencias: área editable
  con la barra que usa HSCloud, HTML sanitizado, corrector en español y la clase `ql-editor`. Las barras de popup
  aceptan opciones de cualquier forma. 171 pruebas. La copia de HSCloud compila con 373 componentes migrados; faltan
  9: árbol de cuentas (`dx-tree-list`), planificador (`dx-scheduler`), arranque de la app (5), `dxo-search` suelto y
  `panel-lateral`.
- 2026-12-26 (noche): fase 8 en la rama `fase-8-arbol`: `jic-tree-list` es la misma grilla con `parentIdExpr`,
  `rootValue` y `autoExpandAll`: sangría y flecha en la primera columna, `expandRow`/`collapseRow`/`isRowExpanded`,
  derecha e izquierda en la fila enfocada, y la búsqueda o un filtro muestran lo encontrado con sus antepasados.
  `JicDataGrid.getInstance(el)` como el de DevExtreme (para `panel-lateral`) y `jico-search` aceptado. 173 pruebas.
  La copia de HSCloud compila con 376 componentes migrados; faltan el planificador y el arranque de la app (5).
- 2026-12-26 (noche): fase 9 en la rama `fase-9-editor`: `jic-html-editor` con la barra completa de DevExtreme:
  deshacer y rehacer, `size` y `font` (con `acceptedValues`), tachado, cuatro alineaciones, `header`, color de texto y
  de fondo, enlace (sólo web, correo y teléfono), imagen por dirección o archivo de hasta 2 MB, `clear`, `codeBlock`,
  `blockquote`, tablas (insertar, borrar, filas arriba y abajo, columnas a los lados, borrar fila y columna) y
  `codeView` (extra de JIC: editar el HTML). 178 pruebas. La copia de HSCloud sigue compilando con 376 componentes.
- 2026-12-26 (noche): rama `fase-10-lateral`: apariencia `lateral` (también en riel) y las cuatro paletas, en claro y
  oscuro con contraste AA del texto sobre el acento. 180 pruebas. La copia de HSCloud sigue compilando con 376.
- 2026-12-26 (noche): en `fase-10-lateral`, dos arreglos que pidió Julio: las listas desplegables se pintaban dentro
  del control y no en `<body>` (la barra flotante las dejaba debajo de la grilla), y la fila de filtro dejaba un hueco
  en compacto (ahora el `thead` entero va fijo y el filtro mide lo que una fila).
- 2026-12-26 (noche): fase 11 en la rama `fase-11-planificador`: `jic-scheduler` (vistas día, semana, semana laboral,
  mes y agenda; recursos con color; plantilla de cita; formulario con `option('items')`; agregar, cambiar y borrar
  cancelables; arrastrar para mover) y `jic-speed-dial-action`. `jic-form` acepta `option('items', […])` y `'jic'`
  exporta `Query` (lo que usa HSCloud: `filter` y `toArray`). 189 pruebas. La copia de HSCloud compila con 377
  componentes migrados; sólo falta el arranque de la app (5), que se migra a mano.
- Con `--datos` (stores y DataSource de `'jic'`) la copia de HSCloud también compila sin errores; el `insert`/`update`/
  `remove` de `CustomStore` devuelve `Promise<any>` como DevExtreme. Quedan en DevExtreme 10 archivos: el arranque
  (`main.ts`, `app.component`, `app.config`, `theme.service`, `auth.service`), el layout (`sidenav-toolbar`,
  `sidenav`, `exp-sidenav`) y los dos puentes de exportar e imprimir.
- 2026-12-26 (noche): tres fallas que vio Julio en la demo, cada una con su prueba: el popover y el tooltip nunca se
  ubicaban (buscaban su caja con `querySelector` desde la caja misma y quedaban en -9999 px); el panel de carga sobre un
  elemento más alto que la pantalla centraba el aviso fuera de la vista (ahora cubre sólo la parte visible); y una
  columna `width="auto"` sin `columnAutoWidth` medía 1 px, por eso el árbol de cuentas no mostraba el código ni la
  flecha (ahora la tabla mide por contenido si alguna columna es `auto`). Los títulos del planificador van con
  mayúscula sólo al inicio.
- 2026-12-26 (noche, prueba de Julio en Bancos): con `columnAutoWidth` todas las columnas quedaban del mismo ancho y no
  se podían angostar, porque los editores de la fila de filtro aportaban su ancho natural (~170 px) a cada columna. Ahora
  la celda de filtro no aporta ancho (lo da el contenido) y el embudo del filtro de encabezado se ve siempre, como en
  DevExtreme.
- 2026-12-26: `maxWidth` de columna, que DevExtreme no tiene (Julio lo pidió el mismo día): ancho de su contenido en una
  línea hasta el tope; si no cabe, queda en el tope y el texto baja de línea. Se mide después de pintar y se vuelve a
  medir cuando cambian los datos o las columnas.
- 2026-12-26 (segunda prueba de Julio): la columna de botones mide los que se ven en las filas pintadas (como `width:
'auto'` en DevExtreme) en vez de reservar dos, y el pie de totales no baja de línea.
- 2026-12-26: el selector de columnas abre bajo el botón que lo pidió (HSCloud oculta la barra de la grilla y lo abre
  desde la suya); antes se anclaba a la barra oculta y salía arriba a la izquierda de la pantalla.
- 2026-12-26: una columna `width="auto"` con `wordWrapEnabled` partía las cifras dígito a dígito (el `overflow-wrap:
anywhere` de las celdas achicaba su mínimo). Ahora `auto` va en una línea, del ancho de lo que tiene, y el resto de las
  celdas parte con `break-word`.
- 2026-12-26: un editor que pasa al menú de la barra (`locateInMenu`) ocupa todo el ancho del menú, como en
  DevExtreme; HSCloud lo forzaba con reglas `.dx-toolbar-menu-section` en cada pantalla.
- 2026-12-26: en la barra de la grilla, una entrada predefinida (`exportButton`, `searchPanel`…) sin `location` va
  donde DevExtreme la pone (a la derecha) y en el orden escrito; antes caía al centro, delante de los botones propios.
  `jici-item` ya no trae `center` por omisión: sin valor, la barra lo trata como centro.
- 2026-12-27: `jici-popup-toolbar-item` pinta lo que lleva adentro sin `*jicTemplate` (un `<jic-button>` directo, como en
  DevExtreme); antes la barra del popup quedaba vacía. `JicPopupModule` trae `JicItem` para eso.
- 2026-12-27: la barra inferior del popup va sin línea divisoria arriba, como en DevExtreme (usuario, 2026-12-27).
- 2026-12-27: el relleno de la barra de la grilla queda sin peso (`:where(.barra)`), así la pantalla le pone el suyo
  como con DevExtreme; antes ganaba el de JIC (4px) y la barra quedaba pegada arriba. La barra recorta sólo a lo ancho
  (`overflow-x: clip`), y la etiqueta de un editor sobre su borde ya no se corta.
- 2026-12-27: la grilla toma todo el ancho de su contenedor (`inline-size: 100%`), como DevExtreme; dentro de una fila
  flex quedaba del ancho de sus columnas (Laboratorio en HSCloud). `[width]` lo sigue cambiando.
- 2026-12-27: `migrar.mjs` también pasa a JIC los selectores de etiqueta de las hojas (`dx-select-box {` →
  `jic-select-box {`); antes dejaba el estilo sin aplicar (el selector de plantilla del informe de imagen quedó angosto).
- 2026-12-27: los editores con `label` y sin `labelMode` ponen la etiqueta fuera del campo, como DevExtreme en Fluent
  (el tema de HSCloud), en vez de dentro; los combos dicen «Seleccionar...», como el español de DevExtreme, y el área de
  texto no tiene tirador. El usuario lo vio en el popup de nueva atención ambulatoria de Consulta externa.
- 2026-12-27: el grosor de las barras sale de la banda como en DevExtreme: `barGroupPadding` del gráfico (0.3 por
  defecto) deja el espacio entre grupos y `barPadding` de la serie achica cada barra dentro del suyo. Antes JIC usaba
  `barPadding` como el espacio del grupo y las barras quedaban más gruesas (el usuario lo vio en el tablero).
- 2026-12-27: la fila de títulos de columna mide como la de DevExtreme Fluent: 48 px en normal y 36 en compacto
  (`padding-block` y `line-height` salen de `--jic-alto`). Con el aire de las filas de datos medía 34 y se veía apretada
  junto a las grillas aún sin migrar (el usuario, en Contratos). Las filas de datos no cambian.
- 2026-12-27: la etiqueta en el borde (static y floating) ya no se corta. Con contorno, el campo deja arriba medio
  renglón para ella, como DevExtreme en Fluent (`margin-top` de 7.5 px); sin eso la primera fila de un formulario bajo una
  cabecera o dentro de un scroll perdía la parte de arriba. Y su ancho tope se divide por la escala (.82): antes se cortaba
  con puntos suspensivos aunque quedara campo libre (el usuario lo vio en el formulario de contrato).
- 2026-12-27: la grilla aísla sus capas (`isolation: isolate`). El encabezado fijo y las columnas fijas usan z-index 2 y 3
  para el sticky y, sin contexto propio, quedaban por encima del panel lateral de HSCloud (z-index 2): el usuario lo vio
  en Acceso de red con «Nueva regla» abierta. Los desplegables de la grilla van en `<body>`, así que no quedan atrapados.
  Prueba en carga-y-columnas.spec.ts (falla sin la regla); 203 pruebas pasan.
- 2026-12-27: jic-tag-box con `acceptCustomValue` deja escribir aunque no tenga `searchEnabled` (como DevExtreme) y Enter
  agrega lo escrito salvo que sea justo el ítem resaltado; antes el campo quedaba de sólo lectura y no había cómo agregar
  un valor nuevo (el usuario lo vio en Configuraciones, tipo Lista). Prueba en listas.spec.ts.
- 2026-12-27: `DataSource` de JIC acepta en `store` el store de un servicio que sigue en DevExtreme. En ejecución ya se
  envolvía; sólo el tipo lo rechazaba, y Gerencial (receta de producto, insumos paginados) no compilaba. Prueba en
  datos.spec.ts; 205 pruebas pasan.
- 2026-12-27: el desplegable con ancho `auto` (menú «Más» de un panel derecho) se corre por lo que mide ya abierto y cabe
  entero en la pantalla; antes se acomodaba por el ancho del botón y quedaba cortado a la derecha (el usuario lo vio en
  el panel del Censo). Vale para todo lo que usa el desplegable: combos, etiquetas, fechas y menús. Prueba en
  listas.spec.ts; 206 pruebas pasan.
- 2026-12-27: en el calendario, pasar el puntero por un día del mes anterior o siguiente (o un año fuera de la década)
  ya no cambia lo que se ve: el puntero sólo movía el cursor, y el cursor decide el mes. El usuario lo vio en el
  selector de fecha. Prueba en fechas.spec.ts; 207 pruebas pasan.
- 2026-12-27: en las vistas de Día y Semana del planificador la etiqueta de la primera hora ya no queda tapada por la
  cabecera de los días, y una cita corta pone título y hora seguidos en vez de en dos renglones. Es sólo de estilo
  (jsdom no mide alturas): lo prueba el usuario en el navegador.
- 2026-12-27: en la vista Mes del planificador la fila de los nombres de los días ya no se estira como una semana más
  (dejaba una franja vacía bajo la cabecera). Sólo de estilo: lo prueba el usuario en el navegador.
- Encontrado de paso en HSCloud (no se tocó): `onCellClick` del planificador lee `cellData.startDate` del evento, pero el
  evento trae la celda en `e.cellData`, así que con DevExtreme y con JIC siempre toma la fecha de hoy.
- 2026-12-27: con `showCheckBoxesMode="always"` tocar la fila ya no la tilda: sólo la casilla (usuario, 2026-12-27; en
  HSCloud, abrir una cuenta por pagar la tildaba). Marcar con toda la fila queda para los ítems de Control de accesos.
  Prueba en `pruebas/grilla.spec.ts`. `onClick` sigue eligiendo la fila tocada, y Ctrl la suma.
- 2026-12-27 (prueba del usuario sin DevExtreme): once nombres de ícono de DevExtreme que usa HSCloud no tenían par en
  Flaticon (`eyeopen`, `eyeclose`, `help`, `runner`, `fullscreen`, `attach`, `card`, `repeat`, `errorcircle`,
  `fieldchooser`, `columnfield`) y dibujaban un botón vacío, como el ojo de la contraseña del login; pruebas en
  `nucleo/iconos.spec.ts`, y el `verificar-estilos` de HSCloud avisa de cualquier otro. El autocompletado del navegador
  ya no pinta el campo de claro en el tema oscuro. El drawer le da su alto al contenido del panel: el menú se desplaza
  solo y la rueda lo mueve (antes se desplazaba el panel y el menú, con `overscroll-behavior: contain`, se tragaba la
  rueda). Estilo: lo prueba el usuario en el navegador.
- Sin probar aún: ver las pantallas migradas y las tres apariencias en un navegador con sesión real de HSCloud.
- 2026-12-27: las paletas exponen su color en `--jic-color-turquesa|uva|granate` (claro y oscuro), y el acento de cada
  paleta sale de ahí: así una pantalla de preferencias pinta la muestra de una paleta que no es la vigente. El texto
  sobre el acento en el oscuro queda en una sola regla para las tres.
- 2026-12-27: el drawer sí le da el alto a la plantilla `panel` (la regla anterior no la alcanzaba por el encapsulado:
  la plantilla es del componente que usa el drawer; ahora va con `::ng-deep`, también dentro de `.menu` en lateral), con
  su prueba. `jic-tree-view` gana `focus()`, como DevExtreme: al buscador si está a la vista, si no a la fila activa.
- 2026-12-27: `.jic-desplazable` vuelve `scrollbar-width` y `scrollbar-color` a `auto`. `scrollbar-color` se hereda: si
  la app lo pone en cualquier contenedor (HSCloud lo pone en `*`), Chrome deja de lado `::-webkit-scrollbar` y pinta la
  barra nativa con flechas; era la causa de que el menú de HSCloud siguiera con la barra nativa. Se comprobó en el CSS
  compilado de HSCloud que la regla de JIC gana por especificidad; falta verlo en el navegador del usuario.
- 2026-12-28: se agrega la paleta `rosa`, rosado sobrio de contraste AA en claro y oscuro (usuario).
- 2026-12-27: las paletas pasan a `azul`, `petroleo`, `indigo` y `grafito` (turquesa, uva y granate se confundían con los
  estados clínicos o los de error), y la apariencia `marca` usa un tono profundo con texto claro (usuario, 2026-12-27).
- 2026-12-30: popups, diálogos, avisos, listas, menús y paneles de carga comparten un solo turno de z-index
  (`siguienteCapa()` en `nucleo/capa.ts`): lo último que se abre queda encima. Antes el popup subía su z-index en cada
  apertura (1500 + n) y los demás tenían uno fijo (diálogos 1500, avisos 1510, listas 1520), así la confirmación de un
  popup abierto siempre quedaba detrás y, tras unas 20 aperturas, también las listas de sus combos (el usuario lo vio al
  recibir una devolución con otro lote). Prueba en capas.spec.ts (falla sin el cambio); 227 pruebas pasan.
- 2026-12-30: una grilla en modo cell guarda lo tecleado al salir de la celda tocando otra cosa del mismo popup, con
  Enter o con Tab. Antes todo el popup contaba como «capa encima» (`.velo`) y la celda no se cerraba; y el pointerdown,
  Enter y Tab llegan antes de que el editor avise su valor (lo confirma al perder el foco y `onValueChanged` sale en la
  detección de cambios), así que se guardaba sin lo último tecleado. En la bandeja de despachos de HSCloud, la
  transferencia y el pedido de departamento quedaban con la cantidad de antes (siempre 1). Ahora un `.velo` sólo
  retiene la celda si no contiene la grilla, y `trasConfirmar()` le quita el foco al editor y sigue en la vuelta
  siguiente. Prueba en grilla-en-popup.spec.ts (tres fallan sin el cambio); 249 pruebas pasan. Falta verlo en el
  navegador.
- 2026-12-31: las listas de `jic-select-box` (y `jic-lookup`, `jic-autocomplete`) y `jic-tag-box` se ajustan a su
  contenido: crecen desde el ancho del campo hasta 480 px (o el ancho de la pantalla menos 16 px) y lo que pase de ahí
  sigue en otra línea, en vez de cortarse con «…» (usuario: en el editor de partida y en el selector de insumos de
  órdenes médicas había que elegir al azar). Cada opción y el campo llevan `title` con el texto completo. Una esquina
  del panel cambia ancho y alto al arrastrarla (arriba si la lista abre hacia arriba); el tamaño se recuerda mientras
  viva el control y no se muestra con puntero táctil. Un `ResizeObserver` vuelve a ubicar la lista cuando crece al
  llegar más ítems. `wrapItemText` queda por compatibilidad. Dos pruebas nuevas en select-box.spec.ts; 251 pasan.
  Falta verlo en el navegador.
