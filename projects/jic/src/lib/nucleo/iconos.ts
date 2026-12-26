/**
 * Los nombres de ícono de DevExtreme que usa HSCloud, sobre Flaticon UIcons regular rounded (`fi fi-rr-*`), que HSCloud
 * ya carga. Un nombre que no esté aquí se intenta como `fi-rr-<nombre>`; una clase completa («fi fi-tr-…») o una
 * dirección de imagen pasan tal cual.
 */
const MAPA: Record<string, string> = {
  add: 'plus',
  arrowdown: 'arrow-down',
  arrowleft: 'arrow-left',
  arrowright: 'arrow-right',
  arrowup: 'arrow-up',
  back: 'angle-left',
  bulletlist: 'list',
  cart: 'shopping-cart',
  chart: 'chart-histogram',
  checklist: 'list-check',
  chevrondown: 'angle-small-down',
  chevronleft: 'angle-small-left',
  chevronright: 'angle-small-right',
  chevronup: 'angle-small-up',
  clear: 'cross-circle',
  clearsquare: 'square-x',
  close: 'cross-small',
  columnchooser: 'table-columns',
  detailslayout: 'layout-fluid',
  doc: 'document',
  docfile: 'document',
  edit: 'pencil',
  email: 'envelope',
  event: 'calendar',
  export: 'file-export',
  exportpdf: 'file-pdf',
  exportxlsx: 'file-excel',
  filter: 'filter',
  find: 'search',
  group: 'users-alt',
  image: 'picture',
  menu: 'menu-burger',
  mergecells: 'object-group',
  minus: 'minus-small',
  money: 'dollar',
  movetofolder: 'folder-tree',
  overflow: 'menu-dots-vertical',
  pdffile: 'file-pdf',
  percent: 'percentage',
  preferences: 'settings-sliders',
  product: 'box-open',
  pulldown: 'arrows-repeat',
  remove: 'minus-circle',
  revert: 'undo-alt',
  save: 'disk',
  selectall: 'list-check',
  sortdowntext: 'arrow-small-down',
  sortuptext: 'arrow-small-up',
  send: 'paper-plane',
  tags: 'tags',
  tel: 'phone-flip',
  textdocument: 'document-signed',
  trash: 'trash',
  video: 'video-camera',
  warning: 'triangle-warning',
  xlsxfile: 'file-excel',
};

export type IconoResuelto = { tipo: 'clase'; valor: string } | { tipo: 'imagen'; valor: string } | null;

export function resolverIcono(icono: string | null | undefined): IconoResuelto {
  const nombre = icono?.trim();
  if (!nombre) return null;
  if (/^(data:|https?:|\/|\.)/.test(nombre) || /\.(svg|png|jpe?g|gif|webp)$/i.test(nombre)) return { tipo: 'imagen', valor: nombre };
  if (nombre.includes(' ') || nombre.startsWith('fi-')) return { tipo: 'clase', valor: nombre.startsWith('fi-') ? `fi ${nombre}` : nombre };
  return { tipo: 'clase', valor: `fi fi-rr-${MAPA[nombre] ?? nombre}` };
}
