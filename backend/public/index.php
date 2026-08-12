<?php

require_once __DIR__ . '/../vendor/autoload.php';

use Rotaciones\Router;
use Rotaciones\Controllers\CalculateRoundsController;
use Rotaciones\Controllers\GenerateRotationController;

$router = new Router();

CalculateRoundsController::register($router);
GenerateRotationController::register($router);

$method = $_SERVER['REQUEST_METHOD'];
$uri = $_SERVER['REQUEST_URI'];

$router->dispatch($method, $uri);
