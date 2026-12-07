<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminController extends Controller
{
    /**
     * GET /api/admin/dashboard
     * Statistiques globales.
     */
    public function dashboard(): JsonResponse
    {
        $stats = [
            'total_orders'    => DB::table('orders')->count(),
            'revenue'         => DB::table('orders')->where('status', '!=', 'cancelled')->sum('total'),
            'total_customers' => User::where('role', 'customer')->count(),
            'low_stock'       => DB::table('products')->where('stock', '<', 10)->where('is_active', 1)->count(),
            'pending_orders'  => DB::table('orders')->where('status', 'preparing')->count(),
            'recent_orders'   => DB::table('orders')->orderByDesc('created_at')->limit(5)->get(),
        ];

        return response()->json($stats);
    }

    /**
     * GET /api/admin/products
     */
    public function products(Request $request): JsonResponse
    {
        $products = DB::table('products')
            ->join('categories', 'products.category_id', '=', 'categories.id')
            ->select('products.*', 'categories.name as category_name')
            ->orderByDesc('products.created_at')
            ->paginate(20);

        return response()->json($products);
    }

    /**
     * POST /api/admin/products
     */
    public function storeProduct(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'sku'         => ['required', 'string', 'max:40', 'unique:products,sku'],
            'slug'        => ['required', 'string', 'max:160', 'unique:products,slug'],
            'name'        => ['required', 'string', 'max:190'],
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'description' => ['required', 'string'],
            'price'       => ['required', 'numeric', 'min:0'],
            'stock'       => ['required', 'integer', 'min:0'],
        ]);

        $id = DB::table('products')->insertGetId(array_merge($validated, [
            'created_at' => now(),
            'updated_at' => now(),
        ]));

        return response()->json(['message' => 'Produit créé.', 'id' => $id], 201);
    }

    /**
     * PUT /api/admin/products/{id}
     */
    public function updateProduct(Request $request, int $id): JsonResponse
    {
        $product = DB::table('products')->find($id);
        if (! $product) {
            return response()->json(['message' => 'Produit introuvable.'], 404);
        }

        $validated = $request->validate([
            'name'        => ['sometimes', 'string', 'max:190'],
            'description' => ['sometimes', 'string'],
            'price'       => ['sometimes', 'numeric', 'min:0'],
            'stock'       => ['sometimes', 'integer', 'min:0'],
            'is_active'   => ['sometimes', 'boolean'],
        ]);

        DB::table('products')->where('id', $id)->update(array_merge($validated, ['updated_at' => now()]));

        return response()->json(['message' => 'Produit mis à jour.']);
    }

    /**
     * DELETE /api/admin/products/{id}
     */
    public function destroyProduct(int $id): JsonResponse
    {
        $deleted = DB::table('products')->where('id', $id)->delete();

        if (! $deleted) {
            return response()->json(['message' => 'Produit introuvable.'], 404);
        }

        return response()->json(['message' => 'Produit supprimé.']);
    }

    /**
     * GET /api/admin/orders
     */
    public function orders(Request $request): JsonResponse
    {
        $orders = DB::table('orders')
            ->orderByDesc('created_at')
            ->paginate(20);

        return response()->json($orders);
    }

    /**
     * GET /api/admin/customers
     */
    public function customers(): JsonResponse
    {
        $customers = DB::table('v_customer_stats')->orderByDesc('total_spent')->get();
        return response()->json($customers);
    }

    /**
     * GET /api/admin/stats
     */
    public function stats(): JsonResponse
    {
        $daily = DB::table('v_daily_sales')->orderByDesc('day')->limit(30)->get();
        return response()->json($daily);
    }

    /**
     * GET /api/admin/reviews
     * Liste tous les avis (en attente en premier) pour modération admin.
     */
    public function reviews(): JsonResponse
    {
        $reviews = DB::table('reviews')
            ->join('products', 'reviews.product_id', '=', 'products.id')
            ->leftJoin('users', 'reviews.user_id', '=', 'users.id')
            ->select(
                'reviews.id',
                'reviews.product_id',
                'products.name as product_name',
                'reviews.user_id',
                'reviews.author',
                'users.email as user_email',
                'reviews.rating',
                'reviews.comment',
                'reviews.status',
                'reviews.created_at'
            )
            ->orderByRaw("CASE reviews.status WHEN 'pending' THEN 0 WHEN 'published' THEN 1 ELSE 2 END")
            ->orderByDesc('reviews.created_at')
            ->get();

        return response()->json($reviews);
    }

    /**
     * PATCH /api/admin/reviews/{id}
     * Met à jour le statut d'un avis (published, pending, rejected) et recalcule la note produit.
     */
    public function updateReviewStatus(Request $request, int $id): JsonResponse
    {
        $review = DB::table('reviews')->where('id', $id)->first();
        if (! $review) {
            return response()->json(['message' => 'Avis introuvable.'], 404);
        }

        $validated = $request->validate([
            'status' => ['required', 'in:pending,published,rejected'],
        ]);

        DB::table('reviews')->where('id', $id)->update([
            'status' => $validated['status'],
        ]);

        $this->recalculateProductRating((int) $review->product_id);

        return response()->json([
            'message' => $validated['status'] === 'published'
                ? 'Avis approuvé et publié.'
                : ($validated['status'] === 'rejected' ? 'Avis rejeté.' : 'Avis remis en attente.'),
            'status'  => $validated['status'],
        ]);
    }

    /**
     * DELETE /api/admin/reviews/{id}
     */
    public function destroyReview(int $id): JsonResponse
    {
        $review = DB::table('reviews')->where('id', $id)->first();
        if (! $review) {
            return response()->json(['message' => 'Avis introuvable.'], 404);
        }

        DB::table('reviews')->where('id', $id)->delete();
        $this->recalculateProductRating((int) $review->product_id);

        return response()->json(['message' => 'Avis supprimé.']);
    }

    /**
     * Recalcule la note moyenne et le nombre d'avis publiés d'un produit.
     */
    private function recalculateProductRating(int $productId): void
    {
        $stats = DB::table('reviews')
            ->where('product_id', $productId)
            ->where('status', 'published')
            ->selectRaw('COUNT(*) as cnt, COALESCE(AVG(rating), 0) as avg_rating')
            ->first();

        DB::table('products')->where('id', $productId)->update([
            'reviews_count' => (int) ($stats->cnt ?? 0),
            'rating'        => round((float) ($stats->avg_rating ?? 0), 1),
            'updated_at'    => now(),
        ]);
    }
}
