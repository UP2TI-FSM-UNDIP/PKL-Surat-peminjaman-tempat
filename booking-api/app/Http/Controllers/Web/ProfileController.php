<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Http\Requests\User\UpdateProfileRequest;
use App\Services\UserService;
use Illuminate\Http\RedirectResponse;

class ProfileController extends Controller
{
    public function __construct(private readonly UserService $userService) {}

    public function update(UpdateProfileRequest $request): RedirectResponse
    {
        $this->userService->updateProfile($request->user(), $request->validated());

        return back()->with('success', 'Profil berhasil dilengkapi.');
    }
}
