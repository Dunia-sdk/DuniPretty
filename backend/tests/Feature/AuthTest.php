<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

/**
 * Tests d'authentification — DuniPretty
 *
 * Couvre : inscription, connexion, déconnexion, profil, rôles,
 * protection des routes et sécurité anti-élévation de privilèges.
 */
class AuthTest extends TestCase
{
    use RefreshDatabase;

    // ─── Helpers ────────────────────────────────────────────────────────────

    private function customer(array $override = []): User
    {
        return User::factory()->create(array_merge([
            'role'     => 'customer',
            'password' => Hash::make('Password1'),
        ], $override));
    }

    private function admin(array $override = []): User
    {
        return User::factory()->create(array_merge([
            'role'     => 'admin',
            'password' => Hash::make('Password1'),
        ], $override));
    }

    private function validRegisterPayload(array $override = []): array
    {
        return array_merge([
            'name'                  => 'Test User',
            'email'                 => 'test@dunipretty.ma',
            'phone'                 => '0661000000',
            'password'              => 'Password1',
            'password_confirmation' => 'Password1',
        ], $override);
    }

    // ─── Inscription ────────────────────────────────────────────────────────

    #[Test]
    public function registration_creates_customer_and_returns_token(): void
    {
        $res = $this->postJson('/api/register', $this->validRegisterPayload());

        $res->assertStatus(201)
            ->assertJsonStructure(['message', 'user' => ['id', 'name', 'email', 'role'], 'token'])
            ->assertJsonPath('user.role', 'customer');

        $this->assertDatabaseHas('users', ['email' => 'test@dunipretty.ma', 'role' => 'customer']);
    }

    #[Test]
    public function registration_ignores_role_field_from_client(): void
    {
        $res = $this->postJson('/api/register', $this->validRegisterPayload([
            'role' => 'admin', // tentative d'élévation de privilèges
        ]));

        // La requête peut réussir (role est ignoré) ou échouer si le validator le refuse
        // Dans les deux cas, le compte créé ne doit PAS avoir role=admin
        if ($res->status() === 201) {
            $res->assertJsonPath('user.role', 'customer');
        }
        $this->assertDatabaseMissing('users', ['email' => 'test@dunipretty.ma', 'role' => 'admin']);
    }

    #[Test]
    public function registration_fails_with_duplicate_email(): void
    {
        $this->customer(['email' => 'test@dunipretty.ma']);

        $this->postJson('/api/register', $this->validRegisterPayload())
             ->assertStatus(422)
             ->assertJsonValidationErrors(['email']);
    }

    #[Test]
    public function registration_fails_without_password_confirmation(): void
    {
        $this->postJson('/api/register', $this->validRegisterPayload([
            'password_confirmation' => 'WrongConfirm1',
        ]))->assertStatus(422)->assertJsonValidationErrors(['password']);
    }

    #[Test]
    public function registration_fails_with_weak_password(): void
    {
        $this->postJson('/api/register', $this->validRegisterPayload([
            'password'              => 'short',
            'password_confirmation' => 'short',
        ]))->assertStatus(422)->assertJsonValidationErrors(['password']);
    }

    #[Test]
    public function password_is_never_returned_in_register_response(): void
    {
        $res = $this->postJson('/api/register', $this->validRegisterPayload());
        $res->assertStatus(201);
        $this->assertArrayNotHasKey('password', $res->json('user'));
    }

    // ─── Connexion ──────────────────────────────────────────────────────────

    #[Test]
    public function login_returns_token_for_valid_credentials(): void
    {
        $this->customer(['email' => 'valid@test.ma']);

        $this->postJson('/api/login', ['email' => 'valid@test.ma', 'password' => 'Password1'])
             ->assertOk()
             ->assertJsonStructure(['token', 'user' => ['id', 'name', 'email', 'role']]);
    }

    #[Test]
    public function login_fails_with_wrong_password(): void
    {
        $this->customer(['email' => 'valid@test.ma']);

        $this->postJson('/api/login', ['email' => 'valid@test.ma', 'password' => 'WrongPassword'])
             ->assertStatus(422)
             ->assertJsonValidationErrors(['email']);
    }

    #[Test]
    public function login_fails_with_unknown_email(): void
    {
        $this->postJson('/api/login', ['email' => 'nobody@test.ma', 'password' => 'Password1'])
             ->assertStatus(422);
    }

    #[Test]
    public function login_does_not_return_password(): void
    {
        $this->customer(['email' => 'nopw@test.ma']);
        $res = $this->postJson('/api/login', ['email' => 'nopw@test.ma', 'password' => 'Password1']);
        $res->assertOk();
        $this->assertArrayNotHasKey('password', $res->json('user'));
    }

    // ─── Profil authentifié ─────────────────────────────────────────────────

    #[Test]
    public function authenticated_user_can_get_profile(): void
    {
        $user = $this->customer();
        Sanctum::actingAs($user);

        $this->getJson('/api/user')
             ->assertOk()
             ->assertJsonPath('id', $user->id)
             ->assertJsonPath('role', 'customer');
    }

    #[Test]
    public function unauthenticated_request_to_user_returns_401(): void
    {
        $this->getJson('/api/user')->assertStatus(401);
    }

    // ─── Déconnexion ────────────────────────────────────────────────────────

    #[Test]
    public function logout_invalidates_token(): void
    {
        $user  = $this->customer();
        $token = $user->createToken('test')->plainTextToken;

        // Déconnexion
        $this->withHeader('Authorization', "Bearer {$token}")
             ->postJson('/api/logout')
             ->assertOk();

        // Vérification : le token est bien supprimé de la base
        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    // ─── Routes admin — contrôle d'accès ────────────────────────────────────

    #[Test]
    public function admin_dashboard_accessible_by_admin(): void
    {
        Sanctum::actingAs($this->admin());
        $this->getJson('/api/admin/dashboard')->assertOk();
    }

    #[Test]
    public function admin_dashboard_forbidden_for_customer(): void
    {
        Sanctum::actingAs($this->customer());
        $this->getJson('/api/admin/dashboard')->assertStatus(403);
    }

    #[Test]
    public function admin_dashboard_requires_authentication(): void
    {
        $this->getJson('/api/admin/dashboard')->assertStatus(401);
    }

    #[Test]
    public function admin_products_forbidden_for_customer(): void
    {
        Sanctum::actingAs($this->customer());
        $this->getJson('/api/admin/products')->assertStatus(403);
    }

    #[Test]
    public function admin_orders_forbidden_for_customer(): void
    {
        Sanctum::actingAs($this->customer());
        $this->getJson('/api/admin/orders')->assertStatus(403);
    }

    // ─── Sécurité — élévation de privilèges ─────────────────────────────────

    #[Test]
    public function customer_cannot_access_admin_stats(): void
    {
        Sanctum::actingAs($this->customer());
        $this->getJson('/api/admin/stats')->assertStatus(403);
    }

    #[Test]
    public function customer_cannot_access_admin_customers(): void
    {
        Sanctum::actingAs($this->customer());
        $this->getJson('/api/admin/customers')->assertStatus(403);
    }
}
