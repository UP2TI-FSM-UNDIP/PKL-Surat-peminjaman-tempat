<?php

namespace App\Http\Controllers\Web\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\User\StoreUserRequest;
use App\Http\Requests\User\UpdateUserRequest;
use App\Models\Role;
use App\Models\Unit;
use App\Models\User;
use App\Services\UserService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    private const PER_PAGE = 10;

    public function __construct(private UserService $users)
    {
    }

    public function index(Request $request): Response
    {
        $filters = [
            'search' => (string) $request->query('search', ''),
            'role_id' => ctype_digit((string) $request->query('role_id')) ? (string) $request->query('role_id') : 'all',
            'unit_id' => ctype_digit((string) $request->query('unit_id')) ? (string) $request->query('unit_id') : 'all',
            'page' => max(1, $request->integer('page', 1)),
        ];

        $paginator = $this->users->listUsers($request->user(), [
            'search' => $filters['search'],
            'role_id' => $filters['role_id'] === 'all' ? null : $filters['role_id'],
            'unit_id' => $filters['unit_id'] === 'all' ? null : $filters['unit_id'],
            'per_page' => self::PER_PAGE,
        ]);

        return Inertia::render('admin/users/index', [
            'users' => $paginator->items(),
            'pagination' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
            'filters' => $filters,
            // Pilihan filter/form (pengganti GET /api/roles dan /api/units lama untuk admin).
            'roles' => fn () => Role::query()->get(['id', 'name', 'slug']),
            'units' => fn () => Unit::query()->get(['id', 'name', 'code', 'category']),
        ]);
    }

    public function store(StoreUserRequest $request): RedirectResponse
    {
        $this->users->createUser($request->validated());

        return back();
    }

    public function update(UpdateUserRequest $request, int $id): RedirectResponse
    {
        $this->users->updateUser(User::findOrFail($id), $request->validated());

        return back();
    }

    public function destroy(Request $request, int $id): RedirectResponse
    {
        try {
            $this->users->deleteUser(User::findOrFail($id), $request->user());
        } catch (\Exception $e) {
            return back()->with('error', $e->getMessage());
        }

        return back();
    }
}
