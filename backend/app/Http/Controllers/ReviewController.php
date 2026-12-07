<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReviewController extends Controller
{
    /**
     * Résout un produit par son ID numérique, slug, ou identifiant frontend (ex: "p1").
     */
    private function resolveProduct(string $identifier): ?object
    {
        if (ctype_digit($identifier)) {
            return DB::table('products')->where('id', (int) $identifier)->first();
        }

        if (preg_match('/^p(\d+)$/', $identifier, $matches)) {
            $product = DB::table('products')->where('id', (int) $matches[1])->first();
            if ($product) {
                return $product;
            }
        }

        return DB::table('products')->where('slug', $identifier)->first();
    }

    /**
     * GET /api/products/{identifier}/reviews
     * Retourne uniquement les avis publiés (status = 'published') pour un produit.
     */
    public function index(string $identifier): JsonResponse
    {
        $product = $this->resolveProduct($identifier);

        if (! $product) {
            return response()->json(['message' => 'Produit introuvable.'], 404);
        }

        $reviews = DB::table('reviews')
            ->where('product_id', $product->id)
            ->where('status', 'published')
            ->orderByDesc('created_at')
            ->get(['id', 'product_id', 'author', 'rating', 'comment', 'created_at']);

        $count = $reviews->count();
        $avg   = $count > 0 ? round((float) $reviews->avg('rating'), 1) : (float) $product->rating;

        return response()->json([
            'reviews'        => $reviews,
            'count'          => $count,
            'average_rating' => $avg,
        ]);
    }

    /**
     * POST /api/products/{identifier}/reviews
     * Soumet un nouvel avis client (toujours créé avec status = 'pending').
     * Nécessite une authentification Sanctum.
     */
    public function store(Request $request, string $identifier): JsonResponse
    {
        $product = $this->resolveProduct($identifier);

        if (! $product) {
            return response()->json(['message' => 'Produit introuvable.'], 404);
        }

        $validated = $request->validate([
            'rating'  => ['required', 'integer', 'min:1', 'max:5'],
            'comment' => ['required', 'string', 'min:5', 'max:1500'],
        ]);

        $user = $request->user();

        $reviewId = DB::table('reviews')->insertGetId([
            'product_id' => $product->id,
            'user_id'    => $user->id,
            'author'     => $user->name,
            'rating'     => $validated['rating'],
            'comment'    => trim($validated['comment']),
            'status'     => 'pending', // Sécurité : toujours en attente de validation admin
            'created_at' => now(),
        ]);

        return response()->json([
            'message' => 'Merci ! Votre avis a été soumis et sera publié après validation par un administrateur.',
            'review'  => [
                'id'         => $reviewId,
                'product_id' => $product->id,
                'author'     => $user->name,
                'rating'     => $validated['rating'],
                'comment'    => trim($validated['comment']),
                'status'     => 'pending',
            ],
        ], 201);
    }
}
