<?php

return [

    /*
    |--------------------------------------------------------------------------
    | CORS Configuration — DuniPretty
    |--------------------------------------------------------------------------
    | Autorise uniquement le frontend React (localhost:5173) à communiquer
    | avec le backend Laravel. Adapté à l'authentification par token Bearer.
    |--------------------------------------------------------------------------
    */

    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['*'],

    'allowed_origins' => array_values(array_unique(array_filter([
        env('FRONTEND_URL', 'http://localhost:5173'),
        'http://localhost:5173',
        'http://localhost:5174',
        'http://127.0.0.1:5173',
        'http://127.0.0.1:5174',
    ]))),

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    // false pour l'auth par token Bearer (pas de cookies cross-origin)
    'supports_credentials' => false,

];
