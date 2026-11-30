<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\Admin\AdminController;

// ── ROUTES PUBLIQUES (avec rate limiting anti-bruteforce) ───────
Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
Route::post('/login',    [AuthController::class, 'login'])->middleware('throttle:10,1');

// ── ROUTES AUTHENTIFIÉES (Sanctum) ───────────────────────────
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user',    [AuthController::class, 'user']);
    Route::post('/logout', [AuthController::class, 'logout']);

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
    });
});
