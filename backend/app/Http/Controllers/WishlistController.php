<?php

namespace App\Http\Controllers;

use App\Support\ResolvesProduct;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class WishlistController extends Controller
{
    use ResolvesProduct;

    /**
     * GET /api/wishlist
     * Retourne uniquement les favoris de l'utilisateur authentifié.
     */
    public function index(Request $request): JsonResponse
    {
        $ids = DB::table('wishlists')
            ->where('user_id', $request->user()->id)
            ->orderByDesc('created_at')
            ->pluck('product_id')
            ->map(fn ($id) => $this->toFrontendProductId((int) $id))
            ->values();

        return response()->json(['items' => $ids]);
    }

    /**
     * POST /api/wishlist/toggle
     * Ajoute ou retire un produit des favoris de l'utilisateur authentifié.
     */
    public function toggle(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'product_id' => ['required', 'string', 'max:160'],
        ]);

        $product = $this->resolveProduct($validated['product_id']);
        if (! $product) {
            return response()->json(['message' => 'Produit introuvable.'], 404);
        }

        $userId = $request->user()->id;

        $exists = DB::table('wishlists')
            ->where('user_id', $userId)
            ->where('product_id', $product->id)
            ->exists();

        if ($exists) {
            DB::table('wishlists')
                ->where('user_id', $userId)
                ->where('product_id', $product->id)
                ->delete();
        } else {
            DB::table('wishlists')->insert([
                'user_id'    => $userId,
                'product_id' => $product->id,
                'created_at' => now(),
            ]);
        }

        $ids = DB::table('wishlists')
            ->where('user_id', $userId)
            ->orderByDesc('created_at')
            ->pluck('product_id')
            ->map(fn ($id) => $this->toFrontendProductId((int) $id))
            ->values();

        return response()->json([
            'added' => ! $exists,
            'items' => $ids,
        ]);
    }
}
