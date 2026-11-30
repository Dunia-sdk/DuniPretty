<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Middleware CheckRole — vérifie le rôle de l'utilisateur authentifié.
 *
 * Usage dans les routes :
 *   Route::middleware(['auth:sanctum', 'role:admin'])->...
 *   Route::middleware(['auth:sanctum', 'role:admin,customer'])->...
 */
class CheckRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        // Double vérification — l'utilisateur doit être authentifié
        if (! $user) {
            return response()->json(['message' => 'Non authentifié.'], 401);
        }

        // Vérifier que le rôle provient de la base de données, jamais du frontend
        if (! in_array($user->role, $roles, true)) {
            return response()->json([
                'message' => 'Accès interdit. Vous ne disposez pas des permissions nécessaires.',
            ], 403);
        }

        return $next($request);
    }
}
