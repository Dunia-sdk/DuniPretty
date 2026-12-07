<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;

trait ResolvesProduct
{
    /**
     * Résout un produit par son ID numérique, identifiant frontend ("p1") ou slug.
     */
    protected function resolveProduct(string $identifier): ?object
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
     * Convertit un ID numérique de produit en clé frontend ("p1").
     */
    protected function toFrontendProductId(int $productId): string
    {
        return 'p' . $productId;
    }
}
