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

| JIC | Reemplaza |
|---|---|
| `jic-button` | `dx-button` |
| `jic-text-box`, `jic-number-box`, `jic-text-area`, `jic-check-box` | sus `dx-` |
| `jic-popup` + `jici-popup-toolbar-item` / `jici-toolbar-item` | `dx-popup` |
| `jic-load-indicator`, `jic-load-panel` | sus `dx-` |
| `confirm`, `alert`, `custom`, `notify` desde `'jic'` | `devextreme/ui/dialog`, `devextreme/ui/notify` |
| `*jicTemplate` | `*dxTemplate` |
