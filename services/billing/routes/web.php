<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

/** Health JSON leve — load tests / probes. */
Route::get('/health', function () {
    return response()->json([
        'status' => 'ok',
        'service' => config('nexus.service', 'billing'),
    ]);
});
