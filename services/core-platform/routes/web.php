<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

/** Health JSON leve (RNF-NX-004 / load) — /up Laravel continua HTML. */
Route::get('/health', function () {
    return response()->json([
        'status' => 'ok',
        'service' => config('nexus.service', 'core-platform'),
    ]);
});
