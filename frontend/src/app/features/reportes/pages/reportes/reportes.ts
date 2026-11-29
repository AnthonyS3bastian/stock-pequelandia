import {
  Component
} from '@angular/core';

import {
  MatTabsModule
} from '@angular/material/tabs';

import {
  MatIconModule
} from '@angular/material/icon';

import {
  ReporteDiarioComponent
} from '../../components/reporte-diario/reporte-diario';

import {
  ReporteSemanalComponent
} from '../../components/reporte-semanal/reporte-semanal';

import {
  ReporteMensualComponent
} from '../../components/reporte-mensual/reporte-mensual';

@Component({
  selector: 'app-reportes',

  standalone: true,

  imports: [
    MatTabsModule,
    MatIconModule,
    ReporteDiarioComponent,
    ReporteSemanalComponent,
    ReporteMensualComponent
  ],

  templateUrl: './reportes.html',

  styleUrl: './reportes.scss'
})
export class ReportesComponent {
}