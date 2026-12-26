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

## Diferencias a propósito

- `jic-number-box` alinea a la derecha y con cifras tabulares (regla de distribución de HSCloud).
- `jic-text-box mode="password"` trae el botón para ver la clave.
- `jic-popup` cierra con Escape cuando tiene botón de cerrar o cierra al tocar afuera, y mantiene el foco dentro.
- `jic-check-box` y los editores en `readOnly` muestran el borde punteado para que se note que no se edita.
