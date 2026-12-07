<?php

namespace App\Http\Controllers;

use App\Support\ResolvesProduct;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CartController extends Controller
{
    use ResolvesProduct;

    /**
     * Récupère ou crée le panier strictement lié à l'utilisateur authentifié.
     */
    private function getOrCreateCart(int $userId): object
    {
        $cart = DB::table('carts')->where('user_id', $userId)->first();
        if ($cart) {
            return $cart;
        }

        $id = DB::table('carts')->insertGetId([
            'user_id'    => $userId,
            'updated_at' => now(),
        ]);

        return DB::table('carts')->where('id', $id)->first();
    }

    /**
     * Formate la réponse complète du panier de l'utilisateur.
     */
    private function formatCart(int $cartId): array
    {
        $rows = DB::table('cart_items')
            ->where('cart_id', $cartId)
            ->orderBy('id')
            ->get(['product_id', 'variant_label', 'quantity']);

        $items = $rows->map(function ($row) {
            $fid = $this->toFrontendProductId((int) $row->product_id);
            $variant = $row->variant_label ?? '';
            return [
                'key'     => "{$fid}|{$variant}",
                'id'      => $fid,
                'variant' => $variant ?: null,
                'qty'     => (int) $row->quantity,
            ];
        })->values();

        return ['items' => $items];
    }

    /**
     * GET /api/cart
     */
    public function index(Request $request): JsonResponse
    {
        $cart = $this->getOrCreateCart($request->user()->id);

        return response()->json($this->formatCart((int) $cart->id));
    }

    /**
     * POST /api/cart/items
     * Ajoute un article ou incrémente sa quantité (plafonnée à 10).
     */
    public function addItem(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'product_id' => ['required', 'string', 'max:160'],
            'variant'    => ['nullable', 'string', 'max:80'],
            'qty'        => ['nullable', 'integer', 'min:1', 'max:10'],
        ]);

        $product = $this->resolveProduct($validated['product_id']);
        if (! $product) {
            return response()->json(['message' => 'Produit introuvable.'], 404);
        }

        $cart    = $this->getOrCreateCart($request->user()->id);
        $variant = trim((string) ($validated['variant'] ?? ''));
        $addQty  = (int) ($validated['qty'] ?? 1);

        $existing = DB::table('cart_items')
            ->where('cart_id', $cart->id)
            ->where('product_id', $product->id)
            ->where('variant_label', $variant)
            ->first();

        if ($existing) {
            DB::table('cart_items')
                ->where('id', $existing->id)
                ->update(['quantity' => min(10, (int) $existing->quantity + $addQty)]);
        } else {
            DB::table('cart_items')->insert([
                'cart_id'       => $cart->id,
                'product_id'    => $product->id,
                'variant_label' => $variant,
                'quantity'      => min(10, $addQty),
            ]);
        }

        return response()->json($this->formatCart((int) $cart->id));
    }

    /**
     * PATCH /api/cart/items
     * Met à jour la quantité d'une ligne (ou la supprime si qty < 1).
     */
    public function updateItem(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'product_id' => ['required', 'string', 'max:160'],
            'variant'    => ['nullable', 'string', 'max:80'],
            'qty'        => ['required', 'integer', 'min:0', 'max:10'],
        ]);

        $product = $this->resolveProduct($validated['product_id']);
        if (! $product) {
            return response()->json(['message' => 'Produit introuvable.'], 404);
        }

        $cart    = $this->getOrCreateCart($request->user()->id);
        $variant = trim((string) ($validated['variant'] ?? ''));
        $qty     = (int) $validated['qty'];

        $query = DB::table('cart_items')
            ->where('cart_id', $cart->id)
            ->where('product_id', $product->id)
            ->where('variant_label', $variant);

        if ($qty < 1) {
            $query->delete();
        } else {
            $query->update(['quantity' => min(10, $qty)]);
        }

        return response()->json($this->formatCart((int) $cart->id));
    }

    /**
     * DELETE /api/cart
     * Vide le panier de l'utilisateur authentifié.
     */
    public function clear(Request $request): JsonResponse
    {
        $cart = DB::table('carts')->where('user_id', $request->user()->id)->first();
        if ($cart) {
            DB::table('cart_items')->where('cart_id', $cart->id)->delete();
            DB::table('carts')->where('id', $cart->id)->update(['coupon_id' => null, 'updated_at' => now()]);
        }

        return response()->json(['items' => []]);
    }
}
