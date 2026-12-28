<?php

namespace App\Http\Requests\Document;

use Illuminate\Foundation\Http\FormRequest;

class RejectDocumentRequest extends FormRequest
{
    public const NOTE_MIN_LENGTH = 10;

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'note' => 'required|string|min:'.self::NOTE_MIN_LENGTH,
        ];
    }

    public function messages(): array
    {
        return [
            'note.required' => 'Alasan penolakan wajib diisi',
            'note.min'       => 'Alasan penolakan minimal '.self::NOTE_MIN_LENGTH.' karakter',
        ];
    }
}
