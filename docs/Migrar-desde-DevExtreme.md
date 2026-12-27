# Migrar una pantalla de HSCloud de DevExtreme a JIC

## Una vez, en HSCloud

1. Agregar `jic` como dependencia (mientras no haya registro de paquetes: `pnpm build:jic` en este repo y
   `pnpm add ../jic/dist/jic` en `hscloud/`).
2. En `angular.json`, en `styles`, agregar `node_modules/jic/estilos/jic.css` **después** de los bundles de tema y
   **antes** de `src/styles.scss`. Los íconos usan Flaticon regular rounded, que HSCloud ya carga.

## Por pantalla (o carpeta)

```bash
node ../jic/herramientas/migrar.mjs src/app/pages/compras            # informa qué se puede migrar
node ../jic/herramientas/migrar.mjs src/app/pages/compras --aplicar  # lo cambia
node ../jic/herramientas/migrar.mjs src/app --aplicar --datos        # al final: también CustomStore/DataSource
```

El script toma cada componente (su `.ts`, su `.html` y la plantilla en línea) y:

- cambia `<dx-…>`/`<dxi-…>`/`<dxo-…>` por `<jic-…>`/`<jici-…>`/`<jico-…>` y `*dxTemplate` por `*jicTemplate`;
- cambia los imports: `DxButtonModule` → `JicButtonModule`, `DxPopupComponent` → `JicPopup`, y `confirm`, `alert`,
  `custom` (`devextreme/ui/dialog`) y `notify` (`devextreme/ui/notify`) pasan a `'jic'`;
- **no toca** un componente que use un control que JIC aún no tiene o un atributo enlazado que el control no declara
  (Angular no compilaría): lo lista con el motivo;
- avisa (⚠) las hojas `.scss` del componente que retocan clases internas de DevExtreme (`.dx-toolbar`, `.dx-icon`…):
  esos retoques dejan de aplicar y se revisan a mano; muchas veces ya no hacen falta.

Después: `pnpm verificar-estilos && pnpm build` y ver la pantalla en el navegador.

## La barra principal y el menú lateral

La apariencia se elige una vez, en `app.config.ts`, y se puede cambiar en vivo (p. ej. como preferencia del usuario):

```ts
providers: [provideJic({ apariencia: 'flotante' })]; // 'marca' | 'flotante' | 'riel'
inject(JicApariencia).cambiar('marca'); // en vivo
```

`[apariencia]="'riel'"` en un `jic-toolbar`, `jic-drawer` o `jic-tree-view` la fija sólo ahí. `--jic-marca` cambia el
color de la apariencia `marca` (por defecto, el acento).

- `shared/header`: el script la migra; agregar a mano `principal` al `<jic-toolbar>` para que tome la apariencia.
- `layouts/sidenav-toolbar` y `shared/sidenav`, a mano:
  - `dx-drawer` → `jic-drawer` con los mismos atributos; quitar el `(onInitialized)` del `templateSize` (JIC no mide el
    panel). `OpenedStateMode`/`RevealMode` → `DrawerOpenedStateMode`/`DrawerRevealMode` de `'jic'`.
  - `dx-tree-view` → `jic-tree-view` (mismos atributos e `instance.collapseAll/expandItem/selectItem/scrollToItem`);
    `DxTreeViewTypes.ItemClickEvent` → `TreeViewItemEvent`. Con el panel cerrado en `minSize`, el árbol queda en riel
    solo: no hace falta `[compactMode]`, ni `collapseAll()` al cerrar, ni abrir el menú con el clic (`events.on(…,
'dxclick')` se quita). En riel, una opción se elige desde el submenú al costado, así que `navigationChanged` ya no
    debe ignorar el clic cuando el menú está cerrado.
  - Opcional: `recordar="menu"` guarda los grupos abiertos; `[searchEnabled]="true"` pone el filtro arriba.
  - `dx-tabs` → `jic-tabs`, igual.

## La grilla

- `core/utils/exportar-grilla.ts`, a mano, mientras convivan las dos grillas: aceptar `dxDataGrid | JicDataGrid` y, si es
  `instanceof JicDataGrid`, usar `exportDataGridExcel` / `exportDataGridPdf` de `'jic'` con las mismas opciones
  (`worksheet`, `autoFilterEnabled`; `jsPDFDocument`, `columnWidths`, `margin`, `topLeft`, `customizeCell`). Lo mismo el
  tipo del parámetro en `impresion-de-listados.service.ts`. Así se probó la compilación.
- `main.ts`: el `onExporting` por defecto pasa a `provideJic({ exportarGrilla: exportarAExcel })` en `app.config.ts`.
- `dxo-editing` (row, cell, batch, popup, form) y `dxo-filter-row` migran tal cual. `dxo-master-detail` sigue pendiente:
  el script no toca esas grillas.
- Con un arreglo en `[dataSource]`, la edición cambia ese mismo arreglo (como el ArrayStore de DevExtreme); con un
  store o DataSource llama a su `insert`/`update`/`remove` y recarga.
- `maxWidth` en `jici-column` (DevExtreme no lo tiene): la columna toma el ancho de su contenido en una línea y, si no cabe,
  se queda en ese tope y el texto baja de línea (o se corta, sin `wordWrapEnabled`). Donde hoy hay `width="auto"` como
  sustituto, se puede pasar a `[maxWidth]`. Un `width` en número manda sobre él.

## Tipos y arreglos a mano

- `DxDataGridTypes.RowClickEvent` pasa a `JicDataGridTypes.RowClickEvent` (igual con Button, List, TreeView,
  DropDownButton y Calendar). El migrador cambia el import y los usos.
- `import type dxDataGrid from 'devextreme/ui/data_grid'` pasa a `JicDataGrid as dxDataGrid`; lo mismo con
  `dxTextBox` y `dxSelectBox`. Los exportadores pasan a `exportDataGridExcel` y `exportDataGridPdf` con el nombre
  local que tenían.
- `<dxo-search>` suelto dentro de una grilla (lo ignora DevExtreme) se acepta y no hace nada.
- `DataGrid.getInstance(el)` y `TreeList.getInstance(el)` pasan a `JicDataGrid.getInstance(el)`.

## Gráficos

`jic-chart` dibuja lo que usan las pantallas de HSCloud: `bar`, `stackedBar`, `line` y `spline`, con `rotated`,
`seriesTemplate`, `jico-common-series-settings`, ejes, leyenda, tooltip y etiquetas. Acostadas, el primer dato queda
abajo, como en DevExtreme (`jico-argument-axis [inverted]` lo da vuelta). Sin `<jico-legend>`, la leyenda aparece
sólo con dos series o más. Los colores de serie salen de `--jic-serie-1…8` salvo que la serie traiga `color`.

## Planificador

`jic-scheduler` trae lo que usa el planificador de HSCloud: vistas `day`, `week`, `workWeek`, `month` y `agenda`,
`startDayHour`/`endDayHour`, `cellDuration`, `appointmentTemplate`, recursos con color, `disabledExpr`, `currentView` y
`currentDate`, y los métodos `showAppointmentPopup`, `showAppointmentTooltip`, `deleteAppointment`, `getStartViewDate`,
`getEndViewDate` y `repaint`. El formulario de cita es un `jic-form`: `e.form.option('items', [...])` en
`onAppointmentFormOpening` lo arma igual que en DevExtreme, y `e.cancel` lo evita. Agregar, cambiar y borrar pasan por
`onAppointment…ing` (cancelables) y `…ed`. Arrastrar mueve la cita a otra celda o a otro día; no se cambia la duración
arrastrando el borde. El botón «+N más» del mes lleva la clase `dx-scheduler-appointment-collector`, como en DevExtreme.
Los estilos de una pantalla sobre clases internas de DevExtreme (`.dx-scheduler-work-space`…) no aplican.

## Diferencias a propósito

- `jic-number-box` alinea a la derecha y con cifras tabulares (regla de distribución de HSCloud).
- `jic-text-box mode="password"` trae el botón para ver la clave.
- `jic-popup` cierra con Escape cuando tiene botón de cerrar o cierra al tocar afuera, y mantiene el foco dentro.
- `jic-check-box` y los editores en `readOnly` muestran el borde punteado para que se note que no se edita.
- `jic-toolbar` acepta `locateInMenu="auto"` de verdad: lo que no cabe pasa al ⋮ empezando por el último, y el título
  del centro se acorta antes. Las flechas recorren la barra.
- Los comandos predefinidos de la grilla (editar, borrar, guardar, cancelar, recuperar) van siempre como ícono con su
  texto de ayuda, aunque `useIcons` sea false: así la columna de comandos mide lo mismo que con botones propios.
- En modo cell, una fila nueva se guarda al salir de la fila (o con Enter), no al salir de su primera celda, para no
  darla de alta a medias.
- `jic-form` con etiquetas dentro de los editores (`labelMode` floating o static) pone la de interruptores y casillas
  al lado, a la altura de un editor, para que la fila no crezca.
- `jic-tab-panel` pinta cada pestaña la primera vez que se abre y la deja viva al cambiar, así una grilla o un
  formulario no pierden lo que tenían. `jic-accordion` hace lo mismo con cada sección.
- `jic-lookup` es el mismo combo que `jic-select-box` con la búsqueda prendida: no abre una ventana aparte como el
  `dx-lookup` en celulares.
- `jic-data-grid` agrupa sin columnas de sangría: la fila de grupo cruza el ancho y lleva el conteo y los totales del
  grupo bajo su columna. La columna de comandos va primera, fija, mide sus botones y desde el tercero los manda a un ⋮.
