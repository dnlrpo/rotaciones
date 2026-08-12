<?php

namespace Rotaciones\Controllers;

use Rotaciones\Router;
use Rotaciones\Services\Validator;
use Rotaciones\Services\Rotation\RotationCalculator;

class CalculateRoundsController
{
    public static function register(Router $router): void
    {
        $router->post('/api/rotation/calculate-rounds', function (array $params) use ($router) {
            $body = $router->getJsonBody();

            $validator = new Validator();
            $validator
                ->required($body['tables'] ?? null, 'tables')
                ->positiveInt($body['tables'] ?? 0, 'tables')
                ->range($body['tables'] ?? 0, 'tables', 1, 50)
                ->required($body['seats_per_table'] ?? null, 'seats_per_table')
                ->positiveInt($body['seats_per_table'] ?? 0, 'seats_per_table')
                ->range($body['seats_per_table'] ?? 0, 'seats_per_table', 2, 20)
                ->required($body['participants'] ?? null, 'participants')
                ->positiveInt($body['participants'] ?? 0, 'participants')
                ->range($body['participants'] ?? 0, 'participants', 2, 500)
                ->capacity(
                    (int)($body['participants'] ?? 0),
                    (int)($body['tables'] ?? 0),
                    (int)($body['seats_per_table'] ?? 0)
                );

            if ($validator->hasErrors()) {
                $router->sendError(422, 'VALIDATION_ERROR', $validator->getFirstError());
                return;
            }

            $calculator = new RotationCalculator();
            $rounds = $calculator->calculateOptimalRounds(
                (int)$body['participants'],
                (int)$body['seats_per_table']
            );

            $router->sendJson([
                'rounds' => $rounds,
                'formula' => 'ceil((participants - 1) / (seats_per_table - 1)) + 2 coverage buffer',
            ]);
        });
    }
}
