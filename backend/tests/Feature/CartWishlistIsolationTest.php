<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

/**
 * Tests d'isolation du panier et des favoris par compte client.
 */
class CartWishlistIsolationTest extends TestCase
{
    use RefreshDatabase;

    private function seedProducts(): array
    {
        $catId = DB::table('categories')->insertGetId([
            'slug'       => 'skincare',
            'name'       => 'Soins visage',
            'sort_order' => 1,
        ]);

        $p1 = DB::table('products')->insertGetId([
            'sku' => 'DP-001', 'slug' => 'p-1', 'name' => 'Produit 1',
            'category_id' => $catId, 'description' => 'Desc 1', 'price' => 150,
            'stock' => 20, 'is_active' => 1, 'created_at' => now(), 'updated_at' => now(),
        ]);

        $p2 = DB::table('products')->insertGetId([
            'sku' => 'DP-002', 'slug' => 'p-2', 'name' => 'Produit 2',
            'category_id' => $catId, 'description' => 'Desc 2', 'price' => 250,
            'stock' => 20, 'is_active' => 1, 'created_at' => now(), 'updated_at' => now(),
        ]);

        return [$p1, $p2];
    }

    private function customer(string $email): User
    {
        return User::factory()->create([
            'email'    => $email,
            'role'     => 'customer',
            'password' => Hash::make('Password1'),
        ]);
    }

    #[Test]
    public function guest_cannot_access_cart_or_wishlist_endpoints(): void
    {
        $this->getJson('/api/cart')->assertStatus(401);
        $this->getJson('/api/wishlist')->assertStatus(401);
    }

    #[Test]
    public function new_account_starts_with_empty_cart_and_empty_wishlist(): void
    {
        $res = $this->postJson('/api/register', [
            'name'                  => 'Nouvelle Cliente',
            'email'                 => 'nouvelle@dunipretty.ma',
            'password'              => 'Password1',
            'password_confirmation' => 'Password1',
        ]);

        $res->assertStatus(201);
        $token = $res->json('token');

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/cart')
            ->assertOk()
            ->assertJsonCount(0, 'items');

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/wishlist')
            ->assertOk()
            ->assertJsonCount(0, 'items');
    }

    #[Test]
    public function two_customers_have_strictly_isolated_carts_and_wishlists(): void
    {
        [$p1, $p2] = $this->seedProducts();
        $alice = $this->customer('alice@dunipretty.ma');
        $bob   = $this->customer('bob@dunipretty.ma');

        // Alice ajoute p1 au panier et aux favoris
        Sanctum::actingAs($alice);
        $this->postJson('/api/cart/items', ['product_id' => "p{$p1}", 'variant' => '30 ml', 'qty' => 2])
            ->assertOk()
            ->assertJsonCount(1, 'items')
            ->assertJsonPath('items.0.id', "p{$p1}")
            ->assertJsonPath('items.0.qty', 2);

        $this->postJson('/api/wishlist/toggle', ['product_id' => "p{$p1}"])
            ->assertOk()
            ->assertJsonPath('added', true)
            ->assertJsonPath('items', ["p{$p1}"]);

        // Bob se connecte : son panier et ses favoris doivent être vides (aucune fuite d'Alice)
        Sanctum::actingAs($bob);
        $this->getJson('/api/cart')->assertOk()->assertJsonCount(0, 'items');
        $this->getJson('/api/wishlist')->assertOk()->assertJsonCount(0, 'items');

        // Bob ajoute p2
        $this->postJson('/api/cart/items', ['product_id' => "p{$p2}", 'variant' => '50 ml', 'qty' => 1])
            ->assertOk()
            ->assertJsonCount(1, 'items')
            ->assertJsonPath('items.0.id', "p{$p2}");

        $this->postJson('/api/wishlist/toggle', ['product_id' => "p{$p2}"])
            ->assertOk()
            ->assertJsonPath('items', ["p{$p2}"]);

        // Alice se reconnecte : elle retrouve uniquement p1, jamais p2
        Sanctum::actingAs($alice);
        $this->getJson('/api/cart')
            ->assertOk()
            ->assertJsonCount(1, 'items')
            ->assertJsonPath('items.0.id', "p{$p1}");

        $this->getJson('/api/wishlist')
            ->assertOk()
            ->assertJsonPath('items', ["p{$p1}"]);
    }
}
