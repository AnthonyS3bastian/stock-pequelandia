import {
  Component,
  EventEmitter,
  Input,
  Output
} from '@angular/core';

import { MatIconModule } from '@angular/material/icon';

import {
  fechaUTC,
  sumarDiasISO,
  sumarMesesISO,
  lunesISO,
  ultimoDiaMesISO
} from './periodo-fechas';

type ModoPeriodo = 'dia' | 'mes';

interface DiaCalendario {
  iso: string;
  numero: number;
  fueraMes: boolean;
  futuro: boolean;
  seleccionado: boolean;
  hoy: boolean;
  etiqueta: string;
}

interface MesCalendario {
  iso: string;
  nombre: string;
  futuro: boolean;
  seleccionado: boolean;
}

@Component({
  selector: 'app-selector-periodo',
  standalone: true,
  imports: [MatIconModule],
  templateUrl: './selector-periodo.html',
  styleUrl: './selector-periodo.scss'
})
export class SelectorPeriodoComponent {

  @Input({ required: true })
  modo: ModoPeriodo = 'dia';

  @Input({ required: true })
  valor = '';

  @Input({ required: true })
  maximo = '';

  @Input()
  cargando = false;

  @Output()
  cambio = new EventEmitter<string>();

  abierto = false;
  mesVisible = '';
  anioVisible = 0;

  readonly nombresDias = [
    'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'
  ];

  readonly nombresMeses = [
    'Enero', 'Febrero', 'Marzo', 'Abril',
    'Mayo', 'Junio', 'Julio', 'Agosto',
    'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];

  get tituloSeleccion(): string {
    if (!this.valor) {
      return 'Selecciona un período';
    }

    const fecha = this.modo === 'dia'
      ? this.valor
      : `${this.valor}-01`;

    const formato = new Intl.DateTimeFormat('es-PE', {
      day: this.modo === 'dia' ? 'numeric' : undefined,
      month: this.modo === 'dia' ? 'short' : 'long',
      year: 'numeric',
      timeZone: 'UTC'
    });

    const resultado = formato.format(fechaUTC(fecha));

    return resultado.charAt(0).toUpperCase() +
      resultado.slice(1);
  }

  get esActual(): boolean {
    return this.valor === this.maximo;
  }

  get puedeAvanzar(): boolean {
    return !!this.valor && this.valor < this.maximo;
  }

  get puedeAvanzarVista(): boolean {
    if (this.modo === 'dia') {
      return this.mesVisible < this.maximo.slice(0, 7);
    }

    return this.anioVisible < Number(this.maximo.slice(0, 4));
  }

  get tituloVista(): string {
    if (this.modo === 'mes') {
      return String(this.anioVisible);
    }

    if (!this.mesVisible) {
      return '';
    }

    const texto = new Intl.DateTimeFormat('es-PE', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC'
    }).format(fechaUTC(`${this.mesVisible}-01`));

    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }

  get semanas(): DiaCalendario[][] {
    if (!this.mesVisible) {
      return [];
    }

    const primero = `${this.mesVisible}-01`;
    const ultimo = ultimoDiaMesISO(this.mesVisible);

    const filas: DiaCalendario[][] = [];

    const formato = new Intl.DateTimeFormat('es-PE', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC'
    });

    let lunes = lunesISO(primero);

    while (lunes <= ultimo) {
      const fila: DiaCalendario[] = [];

      for (let indice = 0; indice < 7; indice++) {
        const iso = sumarDiasISO(lunes, indice);

        fila.push({
          iso,
          numero: Number(iso.slice(8, 10)),
          fueraMes: iso.slice(0, 7) !== this.mesVisible,
          futuro: iso > this.maximo,
          seleccionado: iso === this.valor,
          hoy: iso === this.maximo,
          etiqueta: formato.format(fechaUTC(iso))
        });
      }

      filas.push(fila);
      lunes = sumarDiasISO(lunes, 7);
    }

    return filas;
  }

  get meses(): MesCalendario[] {
    if (!this.anioVisible) {
      return [];
    }

    return this.nombresMeses.map((nombre, indice) => {
      const iso = `${this.anioVisible}-${
        String(indice + 1).padStart(2, '0')
      }`;

      return {
        iso,
        nombre,
        futuro: iso > this.maximo,
        seleccionado: iso === this.valor
      };
    });
  }

  alternar(): void {
    if (this.cargando) {
      return;
    }

    this.abierto = !this.abierto;

    if (this.abierto) {
      const referencia = this.valor || this.maximo;

      this.mesVisible = referencia.slice(0, 7);
      this.anioVisible = Number(referencia.slice(0, 4));
    }
  }

  cerrar(): void {
    this.abierto = false;
  }

  desplazar(cantidad: number): void {
    if (!this.valor || this.cargando) {
      return;
    }

    const nuevo = this.modo === 'dia'
      ? sumarDiasISO(this.valor, cantidad)
      : sumarMesesISO(this.valor, cantidad);

    this.elegir(nuevo);
  }

  irActual(): void {
    this.elegir(this.maximo);
  }

  moverVista(cantidad: number): void {
    if (this.cargando) {
      return;
    }

    if (this.modo === 'dia') {
      const nuevo = sumarMesesISO(
        this.mesVisible,
        cantidad
      );

      if (nuevo > this.maximo.slice(0, 7)) {
        return;
      }

      this.mesVisible = nuevo;
      return;
    }

    const nuevoAnio = this.anioVisible + cantidad;

    if (nuevoAnio > Number(this.maximo.slice(0, 4))) {
      return;
    }

    this.anioVisible = nuevoAnio;
  }

  elegir(nuevo: string): void {
    if (
      this.cargando ||
      !nuevo ||
      nuevo > this.maximo
    ) {
      return;
    }

    this.abierto = false;

    if (nuevo !== this.valor) {
      this.cambio.emit(nuevo);
    }
  }
}
