# Stock Pequelandia A & A

**Sistema web de stock, inventario y ventas** para el negocio **Multiservicios Pequelandia A & A**, ubicado en Talavera, Andahuaylas, Apurímac (Perú). Proyecto académico de Taller de Ingeniería de Software, Universidad Nacional José María Arguedas (2026-II).

La aplicación centraliza el registro de mercadería y permite relacionar las existencias con los abastecimientos, las ventas, la caja y los reportes de gestión.

**Acceso al sistema desplegado:** https://stockpequelandia.infinityfree.io/login  
**Uso:** interno, mediante cuentas autorizadas. Las credenciales no se publican en este repositorio.

## Funcionalidades

| Área | Funciones principales |
| --- | --- |
| Acceso y usuarios | Autenticación, roles Administrador/Empleado, perfil y administración de cuentas. |
| Productos | Categorías, catálogo, búsqueda, códigos de barras y etiquetas. |
| Inventario | Existencias, lotes, caducidad, ajustes, abastecimientos y alertas. |
| Ventas | Venta en efectivo, descuento automático de stock, nota interna, copia y anulación. |
| Caja | Apertura, movimientos de ingreso/egreso, arqueo, cierre e historial. |
| Reportes | Consultas por período, indicadores, Dashboard y valorización del inventario. |

**Alcance:** sistema de gestión interna. No incorpora tienda virtual, aplicación móvil nativa ni facturación electrónica de SUNAT. Las notas de venta generadas son constancias internas.

## Tecnologías

- **Frontend:** Angular 21, TypeScript y Angular Material.
- **Backend:** Laravel 13, PHP 8.3 y Laravel Sanctum.
- **Base de datos:** MySQL; estructura administrada mediante migraciones de Laravel.
- **Desarrollo y pruebas:** Laragon, Composer, npm, PHPUnit y herramientas de pruebas de frontend.
- **Control de versiones:** Git y GitHub.

## Organización del repositorio

```text
stock-pequelandia/
├── backend/       # API REST, servicios, modelos y migraciones de Laravel
├── frontend/      # Aplicación Angular
├── docs/          # Documentación técnica disponible en el repositorio
└── README.md      # Presentación y guía básica del proyecto
```

Las reglas de negocio se implementan principalmente en `backend/app/Services/`; las rutas HTTP están en `backend/routes/api.php`. En el frontend, los módulos se organizan en `frontend/src/app/features/`.

## Preparación local (para desarrolladores)

> **No se requiere esta instalación en la tienda:** la usuaria accede a la aplicación ya desplegada mediante un navegador. Los pasos siguientes son para revisión técnica en un entorno de desarrollo separado, sin datos de producción.

**Requisitos previos:** PHP 8.3, Composer, Node.js con npm, MySQL y Git. Laragon puede facilitar la configuración en Windows.

1. Clonar la rama que contiene la implementación revisada:

   ```bash
   git clone -b refactor/mejoras-usuarios-roles https://github.com/AnthonyS3bastian/stock-pequelandia.git
   cd stock-pequelandia
   ```

2. Preparar el backend:

   ```bash
   cd backend
   composer install
   ```

   Copiar `.env.example` a `.env` y configurar **una base MySQL local de desarrollo**, con nombre, usuario y contraseña propios. No copiar credenciales ni respaldos del negocio. Luego ejecutar:

   ```bash
   php artisan key:generate
   php artisan migrate
   php artisan serve
   ```

   **Atención:** ejecutar las migraciones únicamente tras comprobar que `.env` apunta a la base de desarrollo prevista. No utilizar este procedimiento sobre producción.

3. Preparar el frontend en otra terminal:

   ```bash
   cd frontend
   npm install
   npm start
   ```

   El entorno de desarrollo de Angular utiliza `http://127.0.0.1:8000/api` como API y normalmente abre su interfaz en `http://localhost:4200/`. Si los puertos cambian, ajustar la configuración local según corresponda.

4. Crear las cuentas de prueba con el procedimiento de administración que corresponda a la instalación local; el repositorio no publica cuentas ni contraseñas reales.

## Pruebas

En un entorno de pruebas aislado, los comandos del proyecto son:

```bash
# Desde backend/
php artisan test

# Desde frontend/
npm test
```

Los resultados detallados de la campaña académica F0–F6 se conservan en el Plan Maestro y en el Informe Final de Pruebas. **El resultado de una ejecución nueva depende de las suites efectivamente disponibles en la versión descargada.** No ejecutar suites de integración sobre la base productiva.

## Despliegue y mantenimiento

La aplicación se encuentra publicada en un alojamiento web gratuito, con acceso por HTTPS y navegador. El equipo realiza el mantenimiento del código mediante Git, migraciones controladas y pruebas de regresión. Las copias de seguridad y la recuperación deben gestionarse fuera del repositorio público.

Durante las pruebas académicas se documentaron observaciones de seguridad que requieren seguimiento y corrección antes de considerar una ampliación de la exposición pública del sistema. Consultar el informe de aseguramiento de calidad del proyecto.

## Equipo

- Huamanquispe Arone Anthony Sebastian
- Nieve Peña Edward Juliano
- Ortiz de Orue Jugo Justin Joorlyd
- Rivera Quintana Fran Marcel

**Docente:** Neptalí Menejes Palomino.  
**Institución:** Universidad Nacional José María Arguedas.

## Licencia

La licencia aplicable al **código propio del proyecto** debe definirse y documentarse por sus titulares. Las dependencias de terceros conservan sus respectivas licencias. La licencia declarada por Laravel en `backend/composer.json` no equivale por sí sola a una licencia del repositorio completo.
