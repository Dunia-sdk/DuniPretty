<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\Admin\AdminController;
use App\Http\Controllers\CartController;
use App\Http\Controllers\ReviewController;
use App\Http\Controllers\WishlistController;

// ── ROUTES PUBLIQUES (avec rate limiting anti-bruteforce) ───────
Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
Route::post('/login',    [AuthController::class, 'login'])->middleware('throttle:10,1');
Route::get('/products/{identifier}/reviews', [ReviewController::class, 'index']);

// ── ROUTES AUTHENTIFIÉES (Sanctum) ───────────────────────────
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user',    [AuthController::class, 'user']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::post('/products/{identifier}/reviews', [ReviewController::class, 'store'])->middleware('throttle:10,1');

    // Panier et favoris strictement isolés par utilisateur connecté
    Route::get('/cart',          [CartController::class, 'index']);
    Route::post('/cart/items',   [CartController::class, 'addItem']);
    Route::patch('/cart/items',  [CartController::class, 'updateItem']);
    Route::delete('/cart',       [CartController::class, 'clear']);

    Route::get('/wishlist',         [WishlistController::class, 'index']);
    Route::post('/wishlist/toggle', [WishlistController::class, 'toggle']);

    // ── ROUTES ADMIN ─────────────────────────────────────────
    Route::middleware('role:admin')->prefix('admin')->group(function () {
        Route::get('/dashboard', [AdminController::class, 'dashboard']);
        Route::get('/products',         [AdminController::class, 'products']);
        Route::post('/products',        [AdminController::class, 'storeProduct']);
        Route::put('/products/{id}',    [AdminController::class, 'updateProduct']);
        Route::delete('/products/{id}', [AdminController::class, 'destroyProduct']);
        Route::get('/orders',           [AdminController::class, 'orders']);
        Route::get('/customers',        [AdminController::class, 'customers']);
        Route::get('/stats',            [AdminController::class, 'stats']);
        Route::get('/reviews',          [AdminController::class, 'reviews']);
        Route::patch('/reviews/{id}',   [AdminController::class, 'updateReviewStatus']);
        Route::delete('/reviews/{id}',  [AdminController::class, 'destroyReview']);
    });
});
