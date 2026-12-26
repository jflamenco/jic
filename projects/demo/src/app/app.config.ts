import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { notify, provideJic } from 'jic';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // En HSCloud aquí va exportarAExcel (exceljs); la demo no lo trae, así que sólo avisa.
    provideJic({ apariencia: 'flotante', exportarGrilla: () => notify('En HSCloud aquí se descarga el Excel.', 'info', 2000) }),
  ],
};
