# JIC

Controles Angular para HSCloud con la API de DevExtreme: misma forma de atributos, eventos y plantillas, con prefijo
`jic-`, los tokens de diseño de HSCloud y modo compacto en cada control. El plan, el inventario y las decisiones están
en [docs/Plan-JIC.md](docs/Plan-JIC.md); cómo migrar una pantalla, en [docs/Migrar-desde-DevExtreme.md](docs/Migrar-desde-DevExtreme.md).

```bash
pnpm install
pnpm start        # demo en http://localhost:4200 (tema oscuro y compacto en la barra)
pnpm test         # pruebas de la librería
pnpm build        # la librería en dist/jic
pnpm migrar <carpeta de HSCloud> [--aplicar]
```

## Controles

| JIC                                                                            | Reemplaza                                                              |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| `jic-button`                                                                   | `dx-button`                                                            |
| `jic-text-box`, `jic-number-box`, `jic-text-area`, `jic-check-box`             | sus `dx-`                                                              |
| `jic-popup` + `jici-popup-toolbar-item` / `jici-toolbar-item`                  | `dx-popup`                                                             |
| `jic-load-indicator`, `jic-load-panel`, `jic-scroll-view`                      | sus `dx-`                                                              |
| `jic-select-box`, `jic-tag-box`, `jic-list`, `jic-drop-down-button`            | sus `dx-`                                                              |
| `jic-date-box`, `jic-date-range-box`, `jic-calendar`                           | sus `dx-`                                                              |
| `jic-toolbar` + `jici-item` / `jici-toolbar-item`, `jic-tabs`                  | `dx-toolbar`, `dx-tabs`                                                |
| `jic-drawer`, `jic-tree-view`                                                  | `dx-drawer`, `dx-tree-view`                                            |
| `jic-data-grid` + `jici-column`, `jici-button`, `jico-*`, `jici-total-item`    | `dx-data-grid` (consulta, fila de filtro y los cinco modos de edición) |
| `jic-form` + `jici-item`, `jico-label`, `jico-col-count-by-screen`, `jici-tab` | `dx-form`                                                              |
| `jic-validator` + `jici-validation-rule`, `jic-validation-group`               | `dx-validator`, `dx-validation-group`                                  |
| `jic-switch`                                                                   | `dx-switch`                                                            |
| `jic-radio-group`, `jic-button-group`                                          | `dx-radio-group`, `dx-button-group`                                    |
| `jic-file-uploader`                                                            | `dx-file-uploader`                                                     |
| `jic-tooltip`, `jic-popover`, `jic-context-menu`                               | `dx-tooltip`, `dx-popover`, `dx-context-menu`                          |
| `jic-lookup`, `jic-tab-panel`, `jic-accordion`                                 | `dx-lookup`, `dx-tab-panel`, `dx-accordion`                            |
| `jic-chart` + `jici-series`, `jico-legend`, `jico-tooltip`, ejes               | `dx-chart` (barras, apiladas, líneas y curvas)                         |
| `jic-tree-list` (la grilla con `parentIdExpr`)                                 | `dx-tree-list`                                                         |
| `jic-autocomplete`, `jic-box`, `jic-stepper`, `jic-sortable`                   | `dx-autocomplete`, `dx-box`, `dx-stepper`, `dx-sortable`               |
| `jic-html-editor` + `jico-toolbar`                                             | `dx-html-editor` con la barra completa, tablas incluidas               |
| `jic-scheduler` + `jici-scheduler-view`, `jici-scheduler-resource`             | `dx-scheduler` (día, semana, semana laboral, mes y agenda)             |
| `jic-speed-dial-action`                                                        | `dx-speed-dial-action` (una acción)                                    |
| `JicDataGridTypes`, `JicButtonTypes`, `JicListTypes`… desde `'jic'`            | `DxDataGridTypes`, `DxButtonTypes`, `DxListTypes`…                     |
| `exportDataGridExcel`, `exportDataGridPdf` desde `'jic'`                       | `devextreme/excel_exporter`, `pdf_exporter`                            |
| `CustomStore`, `ArrayStore`, `DataSource`, `Query` desde `'jic'`               | `devextreme/data/*`, `devextreme/common/data`                          |
| `confirm`, `alert`, `custom`, `notify` desde `'jic'`                           | `devextreme/ui/dialog`, `devextreme/ui/notify`                         |
| `*jicTemplate`                                                                 | `*dxTemplate`                                                          |

La barra principal (`<jic-toolbar principal>`), el drawer y su menú vienen en cuatro apariencias, `marca`, `flotante`,
`riel` y `lateral` (menú a todo el alto con la marca arriba, `*jicTemplate="let m of 'marca'"` en el drawer, y la barra
transparente): `provideJic({ apariencia })` la elige para toda la app y `JicApariencia.cambiar()` la cambia en vivo. La
paleta de color (`azul`, `petroleo`, `indigo`, `grafito`, `rosa`) se elige igual, con `provideJic({ paleta })` y
`JicApariencia.cambiarPaleta()`.
