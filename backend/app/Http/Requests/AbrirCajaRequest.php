<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class AbrirCajaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'monto_inicial' => [
                'required',
                'numeric',
                'decimal:0,2',
                'min:0',
                'max:999999.99',
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'monto_inicial.decimal' => 'El importe debe tener como maximo dos decimales.',
            'monto_inicial.required' =>
                'Ingrese el monto inicial de la caja.',

            'monto_inicial.numeric' =>
                'El monto inicial debe ser numerico.',

            'monto_inicial.min' =>
                'El monto inicial no puede ser negativo.',

            'monto_inicial.max' =>
                'El monto inicial excede el limite permitido.',
        ];
    }
}