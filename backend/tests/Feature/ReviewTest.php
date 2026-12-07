<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

class ReviewTest extends TestCase
{
    use RefreshDatabase;

    private function createProduct(): int
    {
        $catId = DB::table('categories')->insertGetId([
            'slug'       => 'skincare',
            'name'       => 'Soins visage',
            'sort_order' => 1,
        ]);

        return DB::table('products')->insertGetId([
            'sku'         => 'DP-TST-001',
            'slug'        => 'serum-test',
            'name'        => 'Sérum Test',
            'category_id' => $catId,
            'description' => 'Description test',
            'price'       => 200,
            'stock'       => 10,
            'rating'      => 0,
            'reviews_count' => 0,
            'is_active'   => 1,
            'created_at'  => now(),
            'updated_at'  => now(),
        ]);
    }

    private function customer(): User
    {
        return User::factory()->create([
            'role'     => 'customer',
            'password' => Hash::make('Password1'),
        ]);
    }

    private function admin(): User
    {
        return User::factory()->create([
            'role'     => 'admin',
            'password' => Hash::make('Password1'),
        ]);
    }

    #[Test]
    public function guest_cannot_submit_review(): void
    {
        $productId = $this->createProduct();

        $this->postJson("/api/products/{$productId}/reviews", [
            'rating'  => 5,
            'comment' => 'Super produit !',
        ])->assertStatus(401);
    }

    #[Test]
    public function customer_review_is_created_as_pending_and_not_published_until_admin_approves(): void
    {
        $productId = $this->createProduct();
        $customer  = $this->customer();
        Sanctum::actingAs($customer);

        // Même si le client essaie d'envoyer status='published', le backend force 'pending'
        $res = $this->postJson("/api/products/p{$productId}/reviews", [
            'rating'  => 5,
            'comment' => 'Texture incroyable et peau lumineuse !',
            'status'  => 'published',
        ]);

        $res->assertStatus(201)
            ->assertJsonPath('review.status', 'pending')
            ->assertJsonPath('review.author', $customer->name);

        $reviewId = $res->json('review.id');

        // Tant que l'admin n'a pas accepté, l'avis n'est pas visible publiquement
        $this->getJson("/api/products/p{$productId}/reviews")
            ->assertOk()
            ->assertJsonCount(0, 'reviews');

        // Un client ne peut pas modérer les avis
        $this->patchJson("/api/admin/reviews/{$reviewId}", ['status' => 'published'])
            ->assertStatus(403);

        // L'admin approuve et publie l'avis
        Sanctum::actingAs($this->admin());
        $this->patchJson("/api/admin/reviews/{$reviewId}", ['status' => 'published'])
            ->assertOk()
            ->assertJsonPath('status', 'published');

        // Maintenant l'avis est visible publiquement et la note produit est recalculée
        $this->getJson("/api/products/p{$productId}/reviews")
            ->assertOk()
            ->assertJsonCount(1, 'reviews')
            ->assertJsonPath('reviews.0.id', $reviewId)
            ->assertJsonPath('average_rating', 5);

        $this->assertDatabaseHas('products', [
            'id'            => $productId,
            'reviews_count' => 1,
            'rating'        => 5.0,
        ]);
    }

    #[Test]
    public function admin_can_reject_and_delete_review(): void
    {
        $productId = $this->createProduct();
        $reviewId  = DB::table('reviews')->insertGetId([
            'product_id' => $productId,
            'user_id'    => $this->customer()->id,
            'author'     => 'Salma B.',
            'rating'     => 2,
            'comment'    => 'Avis en attente de modération.',
            'status'     => 'pending',
            'created_at' => now(),
        ]);

        Sanctum::actingAs($this->admin());

        $this->getJson('/api/admin/reviews')
            ->assertOk()
            ->assertJsonCount(1);

        $this->patchJson("/api/admin/reviews/{$reviewId}", ['status' => 'rejected'])
            ->assertOk()
            ->assertJsonPath('status', 'rejected');

        $this->getJson("/api/products/{$productId}/reviews")
            ->assertOk()
            ->assertJsonCount(0, 'reviews');

        $this->deleteJson("/api/admin/reviews/{$reviewId}")
            ->assertOk();

        $this->assertDatabaseMissing('reviews', ['id' => $reviewId]);
    }
}
