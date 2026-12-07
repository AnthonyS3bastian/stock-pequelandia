<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class CerrarCajaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'efectivo_contado' => [
                'required',
                'numeric',
                'decimal:0,2',
                'min:0',
                'max:999999.99',
            ],

            'motivo_cierre' => [
                'nullable',
                'string',
                'max:255',
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'efectivo_contado.decimal' => 'El importe debe tener como maximo dos decimales.',
            'efectivo_contado.required' =>
                'Ingrese el efectivo contado.',

            'efectivo_contado.numeric' =>
                'El efectivo contado debe ser numerico.',

            'efectivo_contado.min' =>
                'El efectivo contado no puede ser negativo.',

            'efectivo_contado.max' =>
                'El efectivo contado excede el limite permitido.',

            'motivo_cierre.max' =>
                'El motivo del cierre no puede superar los 255 caracteres.',
        ];
    }
}