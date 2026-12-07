import {
  Component,
  EventEmitter,
  Output,
  computed,
  inject
} from '@angular/core';

import {
  RouterModule,
  IsActiveMatchOptions
} from '@angular/router';

import {
  MatIconModule
} from '@angular/material/icon';

import {
  AuthService
} from '../../../../core/services/auth.service';

interface MenuItem {

  titulo: string;

  icono: string;

  ruta: string;
}

interface GrupoMenu {

  titulo: string;

  administrador: boolean;

  items: MenuItem[];
}

@Component({
  selector: 'app-sidebar',

  standalone: true,

  imports: [
    RouterModule,
    MatIconModule
  ],

  templateUrl: './sidebar.html',

  styleUrl: './sidebar.scss'
})
export class SidebarComponent {

  private readonly auth =
    inject(AuthService);

  @Output()
  navegacionSolicitada =
    new EventEmitter<void>();

  readonly coincidenciaRuta: IsActiveMatchOptions = {

    paths: 'exact',

    queryParams: 'ignored',

    matrixParams: 'ignored',

    fragment: 'ignored'
  };

  private readonly grupos: GrupoMenu[] = [

    {
      titulo: 'PRINCIPAL',

      administrador: false,

      items: [
        {
          titulo: 'Inicio',
          icono: 'dashboard',
          ruta: '/dashboard'
        }
      ]
    },

    {
      titulo: 'OPERACIONES',

      administrador: false,

      items: [
        {
          titulo: 'Ventas',
          icono: 'point_of_sale',
          ruta: '/ventas'
        },
        {
          titulo: 'Caja',
          icono: 'account_balance_wallet',
          ruta: '/caja'
        }
      ]
    },

    {
      titulo: 'INVENTARIO',

      administrador: true,

      items: [
        {
          titulo: 'Inventario',
          icono: 'inventory_2',
          ruta: '/inventario'
        },
        {
          titulo: 'Categorías',
          icono: 'category',
          ruta: '/categorias'
        }
      ]
    },

    {
      titulo: 'ANÁLISIS',

      administrador: true,

      items: [
        {
          titulo: 'Reportes',
          icono: 'bar_chart',
          ruta: '/reportes'
        }
      ]
    },

    {
      titulo: 'ADMINISTRACIÓN',

      administrador: true,

      items: [
        {
          titulo: 'Usuarios',
          icono: 'manage_accounts',
          ruta: '/usuarios'
        }
      ]
    }
  ];

  readonly gruposVisibles = computed(() => {

    const rol =
      this.auth.usuarioActual()?.rol_usuario;

    if (
      rol !== 'ADMINISTRADOR'
      && rol !== 'EMPLEADO'
    ) {
      return [];
    }

    return this.grupos.filter(

      grupo =>
        !grupo.administrador
        || rol === 'ADMINISTRADOR'
    );
  });

  navegar(): void {

    this.navegacionSolicitada.emit();
  }
}