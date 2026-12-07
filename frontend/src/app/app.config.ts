import { importProvidersFrom } from '@angular/core';
import { MatDialogModule } from '@angular/material/dialog';

import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners
} from '@angular/core';

import {
  provideRouter
} from '@angular/router';

import {
  provideHttpClient,
  withInterceptors
} from '@angular/common/http';

import { routes } from './app.routes';

import {
  authInterceptor
} from './core/interceptors/auth.interceptor';

import {
  erroresInterceptor
} from './core/interceptors/errores.interceptor';

export const appConfig: ApplicationConfig = {

  providers: [

    importProvidersFrom(MatDialogModule),

    provideBrowserGlobalErrorListeners(),

    provideRouter(routes),

    provideHttpClient(
      withInterceptors([
        authInterceptor,
        erroresInterceptor
      ])
    )

  ]

};