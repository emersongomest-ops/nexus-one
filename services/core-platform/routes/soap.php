<?php

declare(strict_types=1);

use App\Http\Controllers\Soap\AuthSoapController;
use Illuminate\Support\Facades\Route;

Route::match(['get', 'post'], '/soap/auth', AuthSoapController::class)
    ->middleware('throttle:auth-token');
