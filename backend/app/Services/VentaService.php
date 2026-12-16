<?php

namespace App\Services;

use App\Models\DetalleVenta;
use App\Models\DetalleVentaLote;
use App\Models\LoteProducto;
use App\Models\Producto;
use App\Models\SerieComprobante;
use App\Models\Usuario;
use App\Models\Venta;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class VentaService
{
    private const ZONA_HORARIA = 'America/Lima';

    private const ESTADO_REGISTRADA = 'REGISTRADA';
    private const ESTADO_ANULADA = 'ANULADA';

    private const SERIE_NOTA_VENTA = 'NV001';

    public function __construct(
        private ConsultaDocumentoService $consultaDocumentoService,
        private ClienteService $clienteService,
        private CajaVentaService $cajaVentaService
    ) {
    }

    public function registrar(array $datos): array
    {
        $usuarioAutenticado =
            $this->obtenerUsuarioAutenticado();

        $idUsuario =
            (int) $usuarioAutenticado->id_usuario;

        $tipoCliente = strtoupper(
            trim((string) ($datos['tipo_comprobante'] ?? ''))
        );

        if (!in_array(
            $tipoCliente,
            ['VENTA RAPIDA', 'BOLETA', 'FACTURA'],
            true
        )) {
            throw ValidationException::withMessages([
                'tipo_comprobante' => [
                    'El tipo de cliente no es valido.',
                ],
            ]);
        }

        $numeroDocumento = preg_replace(
            '/\D+/',
            '',
            (string) ($datos['numero_documento'] ?? '')
        ) ?? '';

        $datosClienteConsultado =
            $this->consultarClienteSegunTipo(
                $tipoCliente,
                $numeroDocumento
            );

        $cantidadesPorProducto =
            $this->normalizarDetalles(
                $datos['detalles']
                ?? $datos['productos']
                ?? []
            );

        $montoRecibido = round(
            (float) ($datos['monto_recibido'] ?? 0),
            2
        );

        $venta = DB::transaction(function () use (
            $idUsuario,
            $tipoCliente,
            $datosClienteConsultado,
            $cantidadesPorProducto,
            $montoRecibido
        ): Venta {

            $usuario = Usuario::query()
                ->where('id_usuario', $idUsuario)
                ->lockForUpdate()
                ->first();

            if (!$usuario || !$usuario->estado_usuario) {
                throw ValidationException::withMessages([
                    'usuario' => [
                        'El usuario no existe o se encuentra inactivo.',
                    ],
                ]);
            }

            /*
             * Validar y bloquear la caja
             * correspondiente al turno.
             */

            $this->cajaVentaService
                ->obtenerCajaParaVenta($idUsuario, true);

            $cliente = match ($tipoCliente) {

                'VENTA RAPIDA' =>
                    $this->clienteService
                        ->obtenerPublicoGeneral(),

                'BOLETA' =>
                    $this->clienteService
                        ->guardarClienteNatural(
                            $datosClienteConsultado ?? []
                        ),

                'FACTURA' =>
                    $this->clienteService
                        ->guardarClienteEmpresa(
                            $datosClienteConsultado ?? []
                        ),
            };

            if (!$cliente) {
                throw ValidationException::withMessages([
                    'cliente' => [
                        'No se pudo resolver el cliente de la venta.',
                    ],
                ]);
            }

            $serie = SerieComprobante::query()
                ->where(
                    'serie_documento',
                    self::SERIE_NOTA_VENTA
                )
                ->lockForUpdate()
                ->first();

            if (!$serie) {
                throw ValidationException::withMessages([
                    'serie_comprobante' => [
                        'No existe la serie NV001 para las notas de venta.',
                    ],
                ]);
            }

            $serieDocumento = strtoupper(
                preg_replace(
                    '/[^A-Z0-9]/',
                    '',
                    trim((string) $serie->serie_documento)
                ) ?? ''
            );

            $numeroCorrelativo =
                (int) $serie->numero_correlativo;

            if (
                $serieDocumento === ''
                || $numeroCorrelativo <= 0
            ) {
                throw ValidationException::withMessages([
                    'serie_comprobante' => [
                        'La serie o correlativo no estan configurados correctamente.',
                    ],
                ]);
            }

            $productosVenta = [];
            $totalVenta = 0.0;

            foreach (
                $cantidadesPorProducto
                as $idProducto => $cantidad
            ) {

                $producto = Producto::query()
                    ->where('id_producto', $idProducto)
                    ->lockForUpdate()
                    ->first();

                if (!$producto) {
                    throw ValidationException::withMessages([
                        'productos' => [
                            "No existe el producto con ID {$idProducto}.",
                        ],
                    ]);
                }

                if (!$producto->estado) {
                    throw ValidationException::withMessages([
                        'productos' => [
                            "El producto {$producto->nombre_producto} se encuentra inactivo.",
                        ],
                    ]);
                }

                $stockRegistrado =
                    (int) $producto->stock_producto;

                if ($stockRegistrado < $cantidad) {
                    throw ValidationException::withMessages([
                        'stock' => [
                            "Stock insuficiente para {$producto->nombre_producto}. "
                            . "Disponible: {$stockRegistrado}. "
                            . "Solicitado: {$cantidad}.",
                        ],
                    ]);
                }

                $precioUnitario = round(
                    (float) $producto->precio_producto,
                    2
                );

                if ($precioUnitario <= 0) {
                    throw ValidationException::withMessages([
                        'precio' => [
                            "El producto {$producto->nombre_producto} no tiene un precio valido.",
                        ],
                    ]);
                }

                /*
                 * Preparar el consumo mediante
                 * FEFO y FIFO.
                 */

                $planConsumo =
                    $this->prepararConsumoLotes(
                        $producto,
                        $cantidad
                    );

                $subtotal = round(
                    $precioUnitario * $cantidad,
                    2
                );

                $totalVenta = round(
                    $totalVenta + $subtotal,
                    2
                );

                $productosVenta[] = [
                    'producto' => $producto,
                    'cantidad' => $cantidad,
                    'precio_unitario' => $precioUnitario,
                    'costo_unitario' =>
                        $planConsumo['costo_promedio'],
                    'consumos' =>
                        $planConsumo['consumos'],
                ];
            }

            if ($totalVenta <= 0) {
                throw ValidationException::withMessages([
                    'total_venta' => [
                        'El total de la venta debe ser mayor que cero.',
                    ],
                ]);
            }

            /*
             * Validar el pago utilizando el total
             * calculado por el servidor.
             */

            $totalCentavos = (int) round(
                $totalVenta * 100
            );

            $recibidoCentavos = (int) round(
                $montoRecibido * 100
            );

            if ($recibidoCentavos < $totalCentavos) {

                throw ValidationException::withMessages([
                    'monto_recibido' => [
                        'El monto recibido es insuficiente para completar la venta.',
                    ],
                ]);
            }

            $vuelto = (
                $recibidoCentavos - $totalCentavos
            ) / 100;

            $numeroComprobante =
                $serieDocumento
                . str_pad(
                    (string) $numeroCorrelativo,
                    8,
                    '0',
                    STR_PAD_LEFT
                );

            if (strlen($numeroComprobante) > 20) {
                throw ValidationException::withMessages([
                    'numero_comprobante' => [
                        'El codigo de la nota de venta supera el limite permitido.',
                    ],
                ]);
            }

            $venta = Venta::create([
                'fecha_venta' =>
                    now(self::ZONA_HORARIA),

                'numero_comprobante' =>
                    $numeroComprobante,

                'total_venta' =>
                    $totalVenta,

                'monto_recibido' =>
                    $montoRecibido,

                'vuelto' =>
                    $vuelto,

                'estado_venta' =>
                    self::ESTADO_REGISTRADA,

                'id_usuario' =>
                    $idUsuario,

                'id_serie_comprobante' =>
                    $serie->id_serie_comprobante,

                'id_cliente' =>
                    $cliente->id_cliente,
            ]);

            foreach ($productosVenta as $productoVenta) {

                $producto = $productoVenta['producto'];

                $cantidad =
                    (int) $productoVenta['cantidad'];

                $detalle = DetalleVenta::create([
                    'precio_publico_venta' =>
                        $productoVenta['precio_unitario'],

                    'costo_detalle_venta' =>
                        $productoVenta['costo_unitario'],

                    'cantidad_detalle_venta' =>
                        $cantidad,

                    'id_producto' =>
                        $producto->id_producto,

                    'id_venta' =>
                        $venta->id_venta,
                ]);

                foreach (
                    $productoVenta['consumos']
                    as $consumo
                ) {

                    $lote = $consumo['lote'];

                    $cantidadLote =
                        (int) $consumo['cantidad'];

                    $lote->cantidad_disponible =
                        (int) $lote->cantidad_disponible
                        - $cantidadLote;

                    $lote->save();

                    /*
                     * Conservar la trazabilidad
                     * y el costo real del lote.
                     */

                    DetalleVentaLote::create([
                        'id_detalle_venta' =>
                            $detalle->id_detalle_venta,

                        'id_lote_producto' =>
                            $lote->id_lote_producto,

                        'cantidad' =>
                            $cantidadLote,

                        'costo_unitario' =>
                            $consumo['costo_unitario'],
                    ]);
                }

                $producto->stock_producto =
                    (int) $producto->stock_producto
                    - $cantidad;

                /*
                 * Actualizar la proxima caducidad
                 * despues de consumir los lotes.
                 */

                $this->actualizarCaducidadProducto(
                    $producto
                );

                $producto->save();
            }

            $serie->numero_correlativo =
                $numeroCorrelativo + 1;

            $serie->save();

            return $venta->load(
                $this->relacionesCompletas()
            );

        }, 3);

        return [
            'mensaje' =>
                'Venta registrada correctamente.',

            'venta' => $venta,
        ];
    }

    /**
     * Preparar consumo mediante FEFO y FIFO.
     *
     * Prioridades:
     *
     * 1. Lotes vigentes con fecha de caducidad.
     * 2. Fecha de caducidad mas cercana.
     * 3. Fecha de ingreso mas antigua.
     * 4. Identificador del lote mas antiguo.
     * 5. Lotes sin caducidad mediante FIFO.
     */
    private function prepararConsumoLotes(
        Producto $producto,
        int $cantidad
    ): array {

        $hoy = now(
            self::ZONA_HORARIA
        )->toDateString();

        $lotes = LoteProducto::query()

            ->where(
                'id_producto',
                $producto->id_producto
            )

            ->where('estado', true)

            ->where(
                'cantidad_disponible',
                '>',
                0
            )

            /*
             * Excluir lotes vencidos.
             */

            ->where(function ($consulta) use ($hoy): void {

                $consulta
                    ->whereNull('fecha_caducidad')
                    ->orWhereDate(
                        'fecha_caducidad',
                        '>=',
                        $hoy
                    );
            })

            /*
             * Los lotes con caducidad
             * tienen prioridad.
             */

            ->orderByRaw(
                'CASE WHEN fecha_caducidad IS NULL
                    THEN 1 ELSE 0 END ASC'
            )

            /*
             * FEFO: primero en vencer.
             */

            ->orderBy('fecha_caducidad', 'asc')

            /*
             * FIFO: primero en ingresar.
             */

            ->orderBy('fecha_ingreso', 'asc')

            ->orderBy('id_lote_producto', 'asc')

            ->lockForUpdate()

            ->get();

        $stockVendible =
            (int) $lotes->sum('cantidad_disponible');

        if ($stockVendible < $cantidad) {

            if (
                (int) $producto->stock_producto
                >= $cantidad
            ) {

                throw ValidationException::withMessages([
                    'stock' => [
                        "El producto {$producto->nombre_producto} no posee suficiente stock vigente para vender. "
                        . "Stock vendible: {$stockVendible}. "
                        . "Solicitado: {$cantidad}.",
                    ],
                ]);
            }

            throw ValidationException::withMessages([
                'stock' => [
                    "Stock insuficiente para {$producto->nombre_producto}. "
                    . "Disponible: {$stockVendible}. "
                    . "Solicitado: {$cantidad}.",
                ],
            ]);
        }

        $cantidadPendiente = $cantidad;

        $consumos = [];

        $costoTotal = 0.0;

        foreach ($lotes as $lote) {

            if ($cantidadPendiente <= 0) {
                break;
            }

            $cantidadTomada = min(
                (int) $lote->cantidad_disponible,
                $cantidadPendiente
            );

            if ($cantidadTomada <= 0) {
                continue;
            }

            $costoUnitario = round(
                (float) $lote->costo_unitario,
                2
            );

            $consumos[] = [
                'lote' => $lote,
                'cantidad' => $cantidadTomada,
                'costo_unitario' => $costoUnitario,
            ];

            $costoTotal +=
                $costoUnitario * $cantidadTomada;

            $cantidadPendiente -= $cantidadTomada;
        }

        if ($cantidadPendiente > 0) {
            throw ValidationException::withMessages([
                'stock' => [
                    "No se pudo completar el consumo de lotes para {$producto->nombre_producto}.",
                ],
            ]);
        }

        return [
            'consumos' => $consumos,

            'costo_promedio' =>
                $cantidad > 0
                    ? round(
                        $costoTotal / $cantidad,
                        2
                    )
                    : 0.0,
        ];
    }

    /**
     * Actualizar la caducidad mas cercana
     * de los lotes con stock disponible.
     *
     * Incluye los lotes vencidos para que
     * puedan seguir generando alertas.
     */
    private function actualizarCaducidadProducto(
        Producto $producto
    ): void {

        $producto->fecha_caducidad =
            LoteProducto::query()
                ->where(
                    'id_producto',
                    $producto->id_producto
                )
                ->where('estado', true)
                ->where(
                    'cantidad_disponible',
                    '>',
                    0
                )
                ->whereNotNull('fecha_caducidad')
                ->min('fecha_caducidad');
    }

    /**
     * Consulta de solo lectura para reimprimir una nota.
     * No modifica ventas, caja, stock ni correlativos.
     */
    public function obtenerNotaParaCopia(
        string $numeroComprobante
    ): array {

        $usuario = $this->obtenerUsuarioAutenticado();

        $numero = $this->normalizarNumeroComprobante(
            $numeroComprobante
        );

        $rol = strtoupper(
            trim((string) $usuario->rol_usuario)
        );

        abort_unless(
            in_array(
                $rol,
                ['ADMINISTRADOR', 'EMPLEADO'],
                true
            ),
            403,
            'No tienes permiso para reimprimir notas de venta.'
        );

        $consulta = $this
            ->consultaPorNumeroNormalizado($numero);

        if ($rol !== 'ADMINISTRADOR') {

            $consulta->where(
                'id_usuario',
                $usuario->id_usuario
            );
        }

        $venta = $consulta
            ->with([
                'usuario:id_usuario,nombre_usuario,id_personal',
                'usuario.personal:id_personal,nombre_personal,apellido_personal',
                'cliente:id_cliente,codigo_cliente,nombres_cliente,apellidos_cliente,razon_social_cliente,direccion_cliente',
                'detalleVentas:id_detalle_venta,id_venta,id_producto,cantidad_detalle_venta,precio_publico_venta',
                'detalleVentas.producto:id_producto,nombre_producto',
            ])
            ->first();

        abort_if(
            !$venta,
            404,
            'No se encontro una nota disponible para tu usuario.'
        );

        if (!$venta->estaRegistrada()) {

            throw ValidationException::withMessages([
                'numero_comprobante' => [
                    'No se puede reimprimir una nota de venta anulada o no registrada.',
                ],
            ]);
        }

        /*
         * Solo devolver datos necesarios para imprimir.
         * No incluir costos, contrasenas ni consumos de lotes.
         */
        return \Illuminate\Support\Arr::only(
            $venta->toArray(),
            [
                'id_venta',
                'id_usuario',
                'fecha_venta',
                'numero_comprobante',
                'estado_venta',
                'total_venta',
                'monto_recibido',
                'vuelto',
                'usuario',
                'cliente',
                'detalle_ventas',
            ]
        );
    }

    public function buscarPorNumeroComprobante(
        string $numeroComprobante
    ): array {

        $usuario = $this->obtenerUsuarioAutenticado();

        $numero = $this->normalizarNumeroComprobante(
            $numeroComprobante
        );

        $venta = $this
            ->consultaPorNumeroNormalizado($numero)
            ->with($this->relacionesCompletas())
            ->first();

        if (!$venta) {
            throw ValidationException::withMessages([
                'numero_comprobante' => [
                    'No se encontro una venta con ese codigo de nota de venta.',
                ],
            ]);
        }

        $evaluacion = $this->evaluarAnulacion(
            $venta,
            $usuario
        );

        /*
         * Un vendedor puede consultar sus ventas.
         * Las ventas ajenas solo se muestran cuando
         * puede anularlas segun las reglas de Caja.
         */

        if (
            strtoupper((string) $usuario->rol_usuario)
                !== 'ADMINISTRADOR'
            && (int) $venta->id_usuario !== (int) $usuario->id_usuario
            && !$evaluacion['puede_anular']
        ) {

            throw ValidationException::withMessages([
                'numero_comprobante' => [
                    'No se encontro una venta disponible para tu usuario.',
                ],
            ]);
        }

        return [
            'venta' => $venta,

            'puede_anular' =>
                $evaluacion['puede_anular'],

            'motivo_bloqueo' =>
                $evaluacion['motivo_bloqueo'],
        ];
    }

    public function anular(
        string $numeroComprobante
    ): array {

        $usuarioAutenticado =
            $this->obtenerUsuarioAutenticado();

        $idUsuario =
            (int) $usuarioAutenticado->id_usuario;

        $numero = $this->normalizarNumeroComprobante(
            $numeroComprobante
        );

        $venta = DB::transaction(function () use (
            $numero,
            $idUsuario
        ): Venta {

            $usuario = Usuario::query()
                ->where('id_usuario', $idUsuario)
                ->lockForUpdate()
                ->first();

            if (!$usuario || !$usuario->estado_usuario) {
                throw ValidationException::withMessages([
                    'usuario' => [
                        'El usuario no existe o se encuentra inactivo.',
                    ],
                ]);
            }

            $cajaActual = $this->cajaVentaService
                ->obtenerCajaParaAnulacion(
                    $usuario,
                    true
                );

            $venta = $this
                ->consultaPorNumeroNormalizado($numero)
                ->lockForUpdate()
                ->first();

            if (!$venta) {
                throw ValidationException::withMessages([
                    'numero_comprobante' => [
                        'No se encontro una venta con ese codigo de nota de venta.',
                    ],
                ]);
            }

            $this->cajaVentaService->validarAnulacion(
                $venta,
                $usuario,
                $cajaActual
            );

            $detalles = DetalleVenta::query()
                ->with('consumosLote')
                ->where('id_venta', $venta->id_venta)
                ->orderBy('id_producto')
                ->get();

            if ($detalles->isEmpty()) {
                throw ValidationException::withMessages([
                    'venta' => [
                        'La venta no contiene detalles y no puede restaurarse el stock.',
                    ],
                ]);
            }

            foreach ($detalles as $detalle) {

                $producto = Producto::query()
                    ->where(
                        'id_producto',
                        $detalle->id_producto
                    )
                    ->lockForUpdate()
                    ->first();

                if (!$producto) {
                    throw ValidationException::withMessages([
                        'producto' => [
                            'No se pudo restaurar el stock porque uno de los productos ya no existe.',
                        ],
                    ]);
                }

                if ($detalle->consumosLote->isNotEmpty()) {

                    /*
                     * Restaurar exactamente los lotes
                     * consumidos por la venta original.
                     */

                    foreach ($detalle->consumosLote as $consumo) {

                        $lote = LoteProducto::query()
                            ->where(
                                'id_lote_producto',
                                $consumo->id_lote_producto
                            )
                            ->lockForUpdate()
                            ->first();

                        if (!$lote) {
                            throw ValidationException::withMessages([
                                'lote' => [
                                    'No se pudo restaurar uno de los lotes utilizados por la venta.',
                                ],
                            ]);
                        }

                        $lote->cantidad_disponible =
                            (int) $lote->cantidad_disponible
                            + (int) $consumo->cantidad;

                        $lote->save();
                    }

                } else {

                    /*
                     * Compatibilidad con ventas
                     * sin trazabilidad de lotes.
                     */

                    LoteProducto::create([
                        'id_producto' =>
                            $producto->id_producto,

                        'cantidad_inicial' =>
                            (int) $detalle->cantidad_detalle_venta,

                        'cantidad_disponible' =>
                            (int) $detalle->cantidad_detalle_venta,

                        'costo_unitario' =>
                            (float) $detalle->costo_detalle_venta,

                        'fecha_ingreso' =>
                            now(self::ZONA_HORARIA)
                                ->toDateString(),

                        'fecha_caducidad' => null,

                        'estado' => true,
                    ]);
                }

                $producto->stock_producto =
                    (int) $producto->stock_producto
                    + (int) $detalle->cantidad_detalle_venta;

                /*
                 * Al restaurar los lotes tambien
                 * se actualiza la proxima caducidad.
                 */

                $this->actualizarCaducidadProducto(
                    $producto
                );

                $producto->save();
            }

            /*
             * Registrar la devolucion desde
             * la caja actualmente abierta.
             */

            $this->cajaVentaService->registrarReembolso(
                $venta,
                $cajaActual,
                $usuario
            );

            $venta->estado_venta =
                self::ESTADO_ANULADA;

            $venta->fecha_anulacion =
                now(self::ZONA_HORARIA);

            $venta->id_usuario_anulacion =
                $idUsuario;

            $venta->save();

            return $venta->load(
                $this->relacionesCompletas()
            );

        }, 3);

        return [
            'mensaje' =>
                'Venta anulada correctamente. Stock restaurado y devolucion registrada en caja.',

            'venta' => $venta,
        ];
    }

    private function consultarClienteSegunTipo(
        string $tipoCliente,
        string $numeroDocumento
    ): ?array {

        if ($tipoCliente === 'VENTA RAPIDA') {
            return null;
        }

        if ($tipoCliente === 'BOLETA') {

            if (!preg_match('/^\d{8}$/', $numeroDocumento)) {
                throw ValidationException::withMessages([
                    'numero_documento' => [
                        'El DNI debe contener exactamente 8 digitos.',
                    ],
                ]);
            }

            $datos = $this->consultaDocumentoService
                ->consultarDni($numeroDocumento);

            $dniDevuelto = preg_replace(
                '/\D+/',
                '',
                (string) ($datos['dni'] ?? '')
            );

            $nombres = trim(
                (string) ($datos['nombres'] ?? '')
            );

            if (
                $dniDevuelto !== $numeroDocumento
                || $nombres === ''
            ) {
                throw ValidationException::withMessages([
                    'numero_documento' => [
                        'No se encontro informacion valida para el DNI ingresado.',
                    ],
                ]);
            }

            return $datos;
        }

        if (!preg_match('/^\d{11}$/', $numeroDocumento)) {
            throw ValidationException::withMessages([
                'numero_documento' => [
                    'El RUC debe contener exactamente 11 digitos.',
                ],
            ]);
        }

        $datos = $this->consultaDocumentoService
            ->consultarRuc($numeroDocumento);

        $rucDevuelto = preg_replace(
            '/\D+/',
            '',
            (string) ($datos['ruc'] ?? '')
        );

        $razonSocial = trim(
            (string) ($datos['razonSocial'] ?? '')
        );

        if (
            $rucDevuelto !== $numeroDocumento
            || $razonSocial === ''
        ) {
            throw ValidationException::withMessages([
                'numero_documento' => [
                    'No se encontro informacion valida para el RUC ingresado.',
                ],
            ]);
        }

        $estadoRuc = strtoupper(
            trim((string) ($datos['estado'] ?? ''))
        );

        $condicionRuc = strtoupper(
            trim((string) ($datos['condicion'] ?? ''))
        );

        if ($estadoRuc !== 'ACTIVO') {
            throw ValidationException::withMessages([
                'numero_documento' => [
                    "El RUC consultado tiene estado {$estadoRuc}.",
                ],
            ]);
        }

        if ($condicionRuc !== 'HABIDO') {
            throw ValidationException::withMessages([
                'numero_documento' => [
                    "El RUC consultado tiene condicion {$condicionRuc}.",
                ],
            ]);
        }

        return $datos;
    }

    private function normalizarDetalles(
        mixed $detallesRecibidos
    ): array {

        if (
            !is_array($detallesRecibidos)
            || count($detallesRecibidos) === 0
        ) {
            throw ValidationException::withMessages([
                'detalles' => [
                    'La venta debe contener al menos un producto.',
                ],
            ]);
        }

        $cantidadesPorProducto = [];

        foreach (
            $detallesRecibidos
            as $indice => $detalle
        ) {

            if (!is_array($detalle)) {
                throw ValidationException::withMessages([
                    "detalles.{$indice}" => [
                        'El detalle del producto no tiene un formato valido.',
                    ],
                ]);
            }

            $idProducto =
                $detalle['id_producto'] ?? null;

            $cantidad =
                $detalle['cantidad']
                ?? $detalle['cantidad_detalle_venta']
                ?? null;

            if (
                !is_numeric($idProducto)
                || (int) $idProducto <= 0
                || (int) $idProducto != (float) $idProducto
            ) {
                throw ValidationException::withMessages([
                    "detalles.{$indice}.id_producto" => [
                        'El producto seleccionado no es valido.',
                    ],
                ]);
            }

            if (
                !is_numeric($cantidad)
                || (float) $cantidad <= 0
                || (int) $cantidad != (float) $cantidad
            ) {
                throw ValidationException::withMessages([
                    "detalles.{$indice}.cantidad" => [
                        'La cantidad debe ser un numero entero mayor que cero.',
                    ],
                ]);
            }

            $idProducto = (int) $idProducto;

            $cantidadesPorProducto[$idProducto] =
                ($cantidadesPorProducto[$idProducto] ?? 0)
                + (int) $cantidad;
        }

        ksort($cantidadesPorProducto);

        return $cantidadesPorProducto;
    }

    private function obtenerUsuarioAutenticado(): Usuario
    {
        $usuario = Auth::user();

        if (!$usuario instanceof Usuario) {
            throw ValidationException::withMessages([
                'usuario' => [
                    'No existe un usuario autenticado para realizar la operacion.',
                ],
            ]);
        }

        if (!$usuario->estado_usuario) {
            throw ValidationException::withMessages([
                'usuario' => [
                    'El usuario autenticado se encuentra inactivo.',
                ],
            ]);
        }

        return $usuario;
    }

    private function consultaPorNumeroNormalizado(
        string $numeroNormalizado
    ): Builder {

        return Venta::query()->whereRaw(
            "REPLACE(
                REPLACE(UPPER(numero_comprobante), '-', ''),
                ' ',
                ''
            ) = ?",
            [$numeroNormalizado]
        );
    }

    private function evaluarAnulacion(
        Venta $venta,
        Usuario $usuario
    ): array {

        if ($venta->estaAnulada()) {
            return [
                'puede_anular' => false,

                'motivo_bloqueo' =>
                    'La venta ya se encuentra anulada.',
            ];
        }

        if (!$venta->estaRegistrada()) {
            return [
                'puede_anular' => false,

                'motivo_bloqueo' =>
                    'La venta no tiene un estado valido para anularse.',
            ];
        }

        try {

            $this->cajaVentaService->validarAnulacion(
                $venta,
                $usuario
            );

        } catch (ValidationException $error) {

            return [
                'puede_anular' => false,

                'motivo_bloqueo' =>
                    collect($error->errors())
                        ->flatten()
                        ->first(),
            ];
        }

        return [
            'puede_anular' => true,
            'motivo_bloqueo' => null,
        ];
    }

    private function normalizarNumeroComprobante(
        string $numeroComprobante
    ): string {

        $numero = strtoupper(
            preg_replace(
                '/[^A-Z0-9]/',
                '',
                trim($numeroComprobante)
            ) ?? ''
        );

        if ($numero === '') {
            throw ValidationException::withMessages([
                'numero_comprobante' => [
                    'El codigo de la nota de venta es obligatorio.',
                ],
            ]);
        }

        if (strlen($numero) > 20) {
            throw ValidationException::withMessages([
                'numero_comprobante' => [
                    'El codigo de la nota de venta no es valido.',
                ],
            ]);
        }

        return $numero;
    }

    private function relacionesCompletas(): array
    {
        return [
            'usuario.personal',
            'usuarioAnulacion.personal',
            'cliente',
            'serieComprobante',
            'detalleVentas.producto',
            'detalleVentas.consumosLote.loteProducto',
        ];
    }
}