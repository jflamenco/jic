import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { DatePipe, DecimalPipe, JsonPipe } from '@angular/common';
import {
  JicButtonModule,
  JicCheckBoxModule,
  JicLoadIndicatorModule,
  JicSelectBoxModule,
  JicDateBoxModule,
  JicDateRangeBoxModule,
  JicCalendarModule,
  JicTagBoxModule,
  JicListModule,
  JicDropDownButtonModule,
  JicLoadPanelModule,
  JicNumberBoxModule,
  JicPopupModule,
  JicTextAreaModule,
  JicTextBoxModule,
  JicToolbarModule,
  JicDrawerModule,
  JicTreeViewModule,
  JicTabsModule,
  JicDataGridModule,
  JicFormModule,
  JicSwitchModule,
  JicValidationGroupModule,
  JicRadioGroupModule,
  JicButtonGroupModule,
  JicLookupModule,
  JicFileUploaderModule,
  JicTooltipModule,
  JicPopoverModule,
  JicTabPanelModule,
  JicAccordionModule,
  JicChartModule,
  JicAutocompleteModule,
  JicBoxModule,
  JicStepperModule,
  JicSortableModule,
  JicHtmlEditorModule,
  JicSchedulerModule,
  JicSpeedDialActionModule,
  JicApariencia,
  JicAparienciaNombre,
  JicPaletaNombre,
  JicValidationGroup,
  DataGridContextMenuPreparingEvent,
  CustomStore,
  DataSource,
  alert,
  confirm,
  notify,
} from 'jic';

/** Banco de pruebas: cada control con los atributos que HSCloud usa de verdad, en claro/oscuro y normal/compacto. */
@Component({
  selector: 'demo-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    JicButtonModule,
    JicTextBoxModule,
    JicNumberBoxModule,
    JicCheckBoxModule,
    JicTextAreaModule,
    JicFormModule,
    JicSwitchModule,
    JicValidationGroupModule,
    JicRadioGroupModule,
    JicButtonGroupModule,
    JicLookupModule,
    JicFileUploaderModule,
    JicTooltipModule,
    JicPopoverModule,
    JicTabPanelModule,
    JicAccordionModule,
    JicChartModule,
    JicAutocompleteModule,
    JicBoxModule,
    JicStepperModule,
    JicSortableModule,
    JicHtmlEditorModule,
    JicSchedulerModule,
    JicSpeedDialActionModule,
    JicLoadIndicatorModule,
    JicSelectBoxModule,
    JicDateBoxModule,
    JicDateRangeBoxModule,
    JicCalendarModule,
    JicTagBoxModule,
    JicListModule,
    JicDropDownButtonModule,
    JicLoadPanelModule,
    JicPopupModule,
    JicToolbarModule,
    JicDrawerModule,
    JicTreeViewModule,
    JicTabsModule,
    JicDataGridModule,
    JsonPipe,
    DatePipe,
    DecimalPipe,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly oscuro = signal(false);
  protected readonly compacto = signal(false);
  protected readonly popup = signal(false);
  protected readonly cargando = signal(false);
  private readonly grupo = viewChild.required<JicValidationGroup>('grupoPaciente');
  protected readonly bitacora = signal<string[]>([]);
  protected readonly apariencia = inject(JicApariencia);
  protected readonly apariencias: { id: JicAparienciaNombre; text: string }[] = [
    { id: 'marca', text: 'Marca' },
    { id: 'flotante', text: 'Flotante' },
    { id: 'riel', text: 'Riel' },
    { id: 'lateral', text: 'Lateral' },
  ];
  protected vistaPlanificador: 'day' | 'week' | 'workWeek' | 'month' | 'agenda' = 'workWeek';
  protected readonly tiposDeCita = [
    { id: 'consulta', text: 'Consulta', color: '#4a5fd0' },
    { id: 'pre-admision', text: 'Pre-Admisión', color: '#c07a1e' },
  ];
  protected readonly citasDemo = (() => {
    const hoy = new Date();
    const en = (dias: number, h: number, m = 0) => new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + dias, h, m);
    return [
      { text: 'Ana Martínez', calendarId: 'consulta', startDate: en(0, 8), endDate: en(0, 8, 30) },
      { text: 'Luis Pérez', calendarId: 'consulta', startDate: en(0, 8, 15), endDate: en(0, 9) },
      { text: 'Rosa Díaz', calendarId: 'pre-admision', startDate: en(1, 8), endDate: en(1, 9), disabled: true },
      { text: 'Marta Ruiz', calendarId: 'consulta', startDate: en(2, 11), endDate: en(2, 12) },
      { text: 'Jorge Flores', calendarId: 'consulta', startDate: en(-1, 15), endDate: en(-1, 16) },
    ];
  })();
  protected readonly paletas: { id: JicPaletaNombre; text: string }[] = [
    { id: 'azul', text: 'Azul' },
    { id: 'petroleo', text: 'Petróleo' },
    { id: 'indigo', text: 'Índigo' },
    { id: 'grafito', text: 'Grafito' },
    { id: 'rosa', text: 'Rosa' },
  ];
  protected readonly menuAbierto = signal(true);
  protected readonly alternarMenu = () => this.menuAbierto.update((v) => !v);
  protected readonly accionDeMenu = () => notify('Acción del menú', 'info', 1500);
  protected readonly agruparGrilla = signal(false);
  protected readonly documentosElegidos = signal<unknown[] | null | undefined>([]);
  protected readonly documentos = Array.from({ length: 240 }, (_, i) => {
    const proveedores = ['Farmacia Kielsa', 'Distribuidora Médica', 'Laboratorios Finlay', 'Simán Hospitalario', 'Ámbar Médica'];
    const monto = Math.round(((i * 7919) % 50000) + 350) / 1;
    const pagado = i % 4 === 0;
    const dia = (n: number) => new Date(2026, 11 - (i % 6), 1 + (i % 27) + n);
    return {
      id: i + 1,
      proveedor: proveedores[i % proveedores.length],
      numero: `F-${String(1200 + i).padStart(6, '0')}`,
      fecha: dia(0),
      vence: dia(30),
      monto,
      saldo: pagado ? 0 : Math.round(monto * (i % 3 ? 1 : 0.4)),
      estado: pagado ? 'Pagado' : i % 3 ? 'Pendiente' : 'Abonado',
    };
  });
  protected readonly accionDocumento = (e: { row: { data: { numero: string } } }) =>
    notify(`Acción sobre ${e.row.data.numero}`, 'info', 1500);
  protected readonly conSaldo = (e: { row: { data: { saldo: number } } }) => e.row.data.saldo > 0;
  protected readonly menu = [
    { path: '/inicio', text: 'Inicio', icon: 'home' },
    {
      path: '/compras',
      text: 'Compras',
      icon: 'cart',
      items: [
        { path: '/compras/ordenes', text: 'Órdenes de compra', badge: 3 },
        { path: '/compras/cxp', text: 'Cuentas por pagar' },
        { path: '/compras/proveedores', text: 'Proveedores' },
      ],
    },
    {
      path: '/hospital',
      text: 'Hospital',
      icon: 'hospital',
      items: [
        { path: '/hospital/admisiones', text: 'Admisiones' },
        { path: '/hospital/expedientes', text: 'Expedientes' },
        { path: '/hospital/salas', text: 'Ocupación de salas' },
      ],
    },
    { path: '/inventarios', text: 'Inventarios', icon: 'box', items: [{ path: '/inventarios/conteo', text: 'Conteo' }] },
    { path: '/planilla', text: 'Planilla', icon: 'users', items: [{ path: '/planilla/asistencia', text: 'Asistencia' }] },
  ];

  protected nombre = 'Ana Martínez';
  protected buscar = '';
  protected clave = '';
  protected monto: number | null = 1234.5;
  protected porcentaje: number | null = 0.15;
  protected cantidad: number | null = 3;
  protected activo: boolean | null = true;
  protected tres: boolean | null = null;
  protected nota = '';
  protected conDetalle = false;
  protected sexo = 'F';
  protected readonly sexos = [
    { id: 'F', texto: 'Femenino' },
    { id: 'M', texto: 'Masculino' },
  ];
  protected vistas: string[] = ['dia'];
  protected readonly opcionesVista = [
    { key: 'dia', text: 'Día', icon: 'calendar' },
    { key: 'semana', text: 'Semana' },
    { key: 'mes', text: 'Mes' },
  ];
  protected medico: number | null = null;
  protected readonly medicos = [
    { id: 1, nombre: 'Dra. Ana Ríos', especialidad: 'Pediatría' },
    { id: 2, nombre: 'Dr. Luis Mejía', especialidad: 'Cardiología' },
    { id: 3, nombre: 'Dra. Carla Paz', especialidad: 'Medicina interna' },
  ];
  protected readonly secciones = [
    { titulo: 'Signos vitales', texto: 'Presión 120/80, pulso 72, temperatura 36.8 °C.' },
    { titulo: 'Alergias', texto: 'Penicilina (reacción cutánea).' },
    { titulo: 'Diagnósticos', texto: 'Hipertensión arterial controlada.' },
  ];
  protected readonly popoverVisible = signal(false);
  protected readonly catalogoCuentas = [
    { cuentaId: 1, padreId: null, nomenclatura: '1', nombre: 'Activo', esDetalle: false },
    { cuentaId: 2, padreId: 1, nomenclatura: '1.1', nombre: 'Activo corriente', esDetalle: false },
    { cuentaId: 3, padreId: 2, nomenclatura: '1.1.01', nombre: 'Caja general', esDetalle: true },
    { cuentaId: 4, padreId: 2, nomenclatura: '1.1.02', nombre: 'Bancos', esDetalle: true },
    { cuentaId: 5, padreId: 1, nomenclatura: '1.2', nombre: 'Activo no corriente', esDetalle: false },
    { cuentaId: 6, padreId: 5, nomenclatura: '1.2.01', nombre: 'Equipo médico', esDetalle: true },
    { cuentaId: 7, padreId: null, nomenclatura: '2', nombre: 'Pasivo', esDetalle: false },
    { cuentaId: 8, padreId: 7, nomenclatura: '2.1', nombre: 'Proveedores', esDetalle: true },
  ];
  protected readonly pasos = [
    { label: 'Datos de admisión', icon: 'event' },
    { label: 'Información personal', icon: 'user' },
    { label: 'Responsables', icon: 'group' },
    { label: 'Seguro médico', icon: 'money' },
  ];
  protected pasoActual = 1;
  protected readonly dietas = ['Dieta blanda', 'Dieta líquida', 'Dieta hiposódica', 'Dieta para diabético', 'Ayuno'];
  protected dieta = '';
  protected tarjetas = ['Citas de hoy', 'Cuentas abiertas', 'Estudios', 'Por autorizar'];
  protected hallazgos = '<p>Hígado de tamaño y ecogenicidad <b>normales</b>.</p>';
  protected informe =
    '<h2>Ultrasonido abdominal</h2><p>Hígado de tamaño <span style="color: #2980b9">normal</span>, sin lesiones focales.</p>' +
    '<table style="border-collapse: collapse; width: 100%"><tbody><tr><td style="border: 1px solid #c8c8c8; padding: 4px 8px">Órgano</td><td style="border: 1px solid #c8c8c8; padding: 4px 8px">Medida</td></tr>' +
    '<tr><td style="border: 1px solid #c8c8c8; padding: 4px 8px">Hígado</td><td style="border: 1px solid #c8c8c8; padding: 4px 8px">14 cm</td></tr></tbody></table>';
  protected reordenar(e: { fromIndex: number; toIndex: number }): void {
    const n = [...this.tarjetas];
    const [t] = n.splice(e.fromIndex, 1);
    n.splice(e.toIndex, 0, t);
    this.tarjetas = n;
  }
  protected readonly estudios = [
    { nombre: 'Mamografía', cantidad: 38 },
    { nombre: 'Ultrasonido abdominal', cantidad: 64 },
    { nombre: 'Tomografía de cráneo', cantidad: 91 },
    { nombre: 'Rayos X de tórax', cantidad: 152 },
  ];
  protected readonly cajas = [
    { nombre: 'Caja principal', serie: 'Efectivo', monto: 18250 },
    { nombre: 'Caja principal', serie: 'Tarjeta', monto: 9400 },
    { nombre: 'Caja emergencia', serie: 'Efectivo', monto: 6100 },
    { nombre: 'Caja emergencia', serie: 'Tarjeta', monto: 7350 },
    { nombre: 'Caja farmacia', serie: 'Efectivo', monto: 4300 },
  ];
  protected readonly vitales = Array.from({ length: 8 }, (_, i) => ({
    fecha: new Date(2026, 11, 22 + Math.floor(i / 2), i % 2 ? 20 : 8),
    temp: [36.8, 37.4, 38.1, 37.9, 37.2, 36.9, 36.7, 36.6][i],
    fc: [78, 84, 96, 92, 86, 80, 76, 74][i],
    spo2: [97, 96, 94, 95, 96, 97, 98, 98][i],
  }));
  protected readonly etiquetaEstudios = (p: { value: number }) => `${p.value}`;
  protected readonly tooltipCajas = (p: { argumentText: string; seriesName: string; value: number }) => ({
    text: `${p.argumentText} · ${p.seriesName}\nL ${p.value.toLocaleString('es-HN', { minimumFractionDigits: 2 })}`,
  });
  protected alta = { descripcion: '', precio: null as number | null, exento: false };

  // Un catálogo «remoto» de 300 pacientes: pagina de 20, busca en el servidor y resuelve el elegido por byKey,
  // igual que core/data/store-remoto.ts de HSCloud.
  private readonly todos = Array.from({ length: 300 }, (_, i) => ({
    pacienteId: i + 1,
    nombre: `Paciente ${String(i + 1).padStart(3, '0')}`,
    dni: `0801-19${80 + (i % 20)}-${10000 + i}`,
  }));
  protected readonly pacientes = new DataSource({
    store: new CustomStore({
      key: 'pacienteId',
      load: async (o) => {
        await new Promise((r) => setTimeout(r, 350));
        const t = String(o.searchValue ?? '').toLowerCase();
        const lista = this.todos.filter((p) => !t || p.nombre.toLowerCase().includes(t) || p.dni.includes(t));
        return { data: lista.slice(o.skip ?? 0, (o.skip ?? 0) + (o.take ?? 50)), totalCount: lista.length };
      },
      byKey: async (id: number) => this.todos.find((p) => p.pacienteId === id)!,
    }),
  });
  protected paciente: number | null = 187;
  protected readonly cuentas = [
    { id: 1, codigo: '1101', nombre: 'Caja general' },
    { id: 2, codigo: '1102', nombre: 'Bancos' },
    { id: 3, codigo: '1201', nombre: 'Clientes' },
    { id: 4, codigo: '2101', nombre: 'Proveedores' },
    { id: 5, codigo: '4101', nombre: 'Ingresos por servicios' },
  ];
  protected readonly textoCuenta = (c: { codigo: string; nombre: string } | null) => (c ? `${c.codigo} · ${c.nombre}` : '');
  protected cuenta: number | null = 2;
  protected forma: string | null = 'Contado';
  protected fecha: string | null = '2026-12-26';
  protected cita: Date | null = new Date(2026, 11, 28, 9, 30);
  protected hora: string | null = '14:15:00';
  protected desde = '2026-12-01';
  protected hasta = '2026-12-26';
  protected dia: Date | null = null;
  protected examenes: unknown[] | null | undefined = [2];
  protected readonly catalogo = [
    { id: 1, nombre: 'Hemograma' },
    { id: 2, nombre: 'Glucosa' },
    { id: 3, nombre: 'Creatinina' },
    { id: 4, nombre: 'Perfil lipídico' },
  ];
  protected readonly acciones = [
    { text: 'Imprimir', icon: 'print' },
    { text: 'Enviar por correo', icon: 'email' },
    { text: 'Anular', icon: 'trash', type: 'danger' },
  ];
  protected readonly botonesCuenta = [
    'clear' as const,
    {
      name: 'recargar',
      location: 'after' as const,
      options: {
        icon: 'refresh',
        hint: 'Recargar cuentas',
        stylingMode: 'text',
        onClick: () => notify('Cuentas recargadas', 'info', 1500),
      },
    },
  ];

  protected readonly opcionesGuardar = { text: 'Guardar', type: 'default', stylingMode: 'contained', onClick: () => this.guardar() };
  protected readonly opcionesCancelar = { text: 'Cancelar', type: 'danger', stylingMode: 'text', onClick: () => this.popup.set(false) };

  protected readonly pacienteForm = { nombre: '', identidad: '', correo: '', edad: null, asegurado: false, notas: '' };
  protected interruptor = true;
  protected readonly modosEdicion = [
    { id: 'row', text: 'Fila' },
    { id: 'cell', text: 'Celda' },
    { id: 'batch', text: 'Lote' },
    { id: 'popup', text: 'Popup' },
    { id: 'form', text: 'Formulario' },
  ];
  protected readonly modoEdicion = signal('row');
  protected readonly categorias = [
    { id: 1, nombre: 'Material de curación' },
    { id: 2, nombre: 'Medicamentos' },
    { id: 3, nombre: 'Laboratorio' },
  ];
  protected readonly productos = [
    { id: 1, nombre: 'Gasa estéril 10x10', categoria: 1, cantidad: 20, precio: 4.5, total: 90, activo: true },
    { id: 2, nombre: 'Paracetamol 500 mg', categoria: 2, cantidad: 100, precio: 0.8, total: 80, activo: true },
    { id: 3, nombre: 'Tubo de ensayo', categoria: 3, cantidad: 50, precio: 2.25, total: 112.5, activo: false },
    { id: 4, nombre: 'Jeringa 5 ml', categoria: 1, cantidad: 200, precio: 1.1, total: 220, activo: true },
  ];
  protected readonly fijarCantidad = (nuevo: { cantidad?: number; total?: number }, valor: number, fila: { precio?: number }) => {
    nuevo.cantidad = valor;
    nuevo.total = (valor ?? 0) * (fila.precio ?? 0);
  };
  protected readonly fijarPrecio = (nuevo: { precio?: number; total?: number }, valor: number, fila: { cantidad?: number }) => {
    nuevo.precio = valor;
    nuevo.total = (valor ?? 0) * (fila.cantidad ?? 0);
  };
  protected filaFiltro: boolean | null = true;
  protected readonly lineas: Record<'bordes' | 'filas' | 'columnas' | 'alternas', boolean | null> = {
    bordes: true,
    filas: true,
    columnas: false,
    alternas: false,
  };

  protected readonly buscarPaciente = () => this.anotar('buscar paciente');

  protected validarPaciente(): void {
    const r = this.grupo().instance.validate();
    this.anotar(r.isValid ? 'formulario válido' : `${r.brokenRules.length} campo(s) con error`);
  }

  /** Clic derecho en una fila: opciones propias además de las del encabezado que trae la grilla. */
  protected menuDeDocumento(e: DataGridContextMenuPreparingEvent): void {
    if (e.target !== 'content' || !e.row) return;
    const doc = e.row.data as { numero?: string };
    e.items = [
      { text: 'Ver detalle', icon: 'search', onItemClick: () => this.anotar(`detalle de ${doc.numero}`) },
      { text: 'Copiar número', icon: 'copy', onItemClick: () => this.anotar(`copiado ${doc.numero}`) },
      {
        text: 'Marcar',
        icon: 'check',
        beginGroup: true,
        items: [{ text: 'Como pagado' }, { text: 'Como pendiente' }].map((i) => ({
          ...i,
          onItemClick: () => this.anotar(`${doc.numero}: ${i.text.toLowerCase()}`),
        })),
      },
    ];
  }

  protected anotar(texto: string): void {
    this.bitacora.update((b) => [`${new Date().toLocaleTimeString()}  ${texto}`, ...b].slice(0, 8));
  }

  protected alternarTema(): void {
    this.oscuro.update((v) => !v);
    document.documentElement.classList.toggle('theme-dark', this.oscuro());
  }

  protected alternarCompacto(): void {
    this.compacto.update((v) => !v);
    document.documentElement.classList.toggle('dx-compact', this.compacto());
  }

  protected async preguntar(): Promise<void> {
    const si = await confirm('¿Anular la factura <b>F-001-0042</b>? Esta acción no se puede deshacer.', 'Anular factura');
    this.anotar(`confirm → ${si}`);
  }

  protected avisar(): void {
    alert('El paciente tiene una alergia registrada.', 'Atención').then(() => this.anotar('alert cerrado'));
  }

  protected notificar(tipo: 'success' | 'error' | 'warning' | 'info'): void {
    notify({ message: tipo === 'error' ? 'No se pudo guardar el cargo.' : 'Cargo guardado.', type: tipo, displayTime: 2500 });
  }

  protected cargar(): void {
    this.cargando.set(true);
    setTimeout(() => this.cargando.set(false), 1800);
  }

  protected guardar(): void {
    this.anotar(`guardar ${JSON.stringify(this.alta)}`);
    this.popup.set(false);
    notify('Producto creado.', 'success', 2000);
  }

  protected antesDeCerrar(e: { cancel: boolean | Promise<boolean> }): void {
    if (this.alta.descripcion) e.cancel = confirm('Hay cambios sin guardar. ¿Cerrar de todos modos?', 'Cerrar').then((si) => !si);
  }
}
