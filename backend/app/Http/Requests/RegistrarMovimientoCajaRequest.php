<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RegistrarMovimientoCajaRequest
extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'tipo_movimiento' => [
                'required',
                Rule::in([
                    'INGRESO',
                    'EGRESO',
                ]),
            ],

            'concepto_movimiento' => [
                'required',
                'string',
                'max:150',
            ],

            'observacion_movimiento' => [
                'nullable',
                'string',
                'max:255',
            ],

            'monto_movimiento' => [
                'required',
                'numeric',
                'decimal:0,2',
                'gt:0',
                'max:999999.99',
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'monto_movimiento.decimal' => 'El importe debe tener como maximo dos decimales.',
            'tipo_movimiento.required' =>
                'Seleccione el tipo de movimiento.',

            'tipo_movimiento.in' =>
                'El movimiento debe ser INGRESO o EGRESO.',

            'concepto_movimiento.required' =>
                'Ingrese el concepto del movimiento.',

            'concepto_movimiento.max' =>
                'El concepto es demasiado largo.',

            'monto_movimiento.required' =>
                'Ingrese el monto.',

            'monto_movimiento.numeric' =>
                'El monto debe ser numerico.',

            'monto_movimiento.gt' =>
                'El monto debe ser mayor a cero.',

            'monto_movimiento.max' =>
                'El monto excede el limite permitido.',
        ];
    }
}