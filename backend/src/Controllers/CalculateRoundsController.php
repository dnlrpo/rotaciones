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
                )
                ->oneOf($body['algorithm'] ?? 'round_robin', 'algorithm', ['round_robin', 'greedy', 'two_group_mix']);

            $algorithm = $body['algorithm'] ?? 'round_robin';

            if ($algorithm === 'two_group_mix') {
                $g1 = (int)($body['group1_count'] ?? 0);
                $g2 = (int)($body['group2_count'] ?? 0);
                $validator
                    ->positiveInt($g1, 'group1_count')
                    ->positiveInt($g2, 'group2_count');
                if ($g1 < 1) {
                    $validator->groupsValid([], ['x'], $g1 + $g2);
                }
                if ($g2 < 1) {
                    $validator->groupsValid(['x'], [], $g1 + $g2);
                }
                if ($g1 + $g2 !== (int)($body['participants'] ?? 0)) {
                    $validator->sumMatches($g1 + $g2, (int)($body['participants'] ?? 0));
                }
            }

            if ($validator->hasErrors()) {
                $router->sendError(422, 'VALIDATION_ERROR', $validator->getFirstError());
                return;
            }

            $calculator = new RotationCalculator();
            if ($algorithm === 'two_group_mix') {
                $rounds = $calculator->calculateOptimalRoundsForGroups(
                    (int)$body['group1_count'],
                    (int)$body['group2_count'],
                    (int)$body['seats_per_table']
                );
                $formula = 'cross-group coverage: ceil(max(g1, g2) / ceil(k/2)) + 2 buffer';
            } else {
                $rounds = $calculator->calculateOptimalRounds(
                    (int)$body['participants'],
                    (int)$body['seats_per_table']
                );
                $formula = 'ceil((participants - 1) / (seats_per_table - 1)) + 2 coverage buffer';
            }

            $router->sendJson([
                'rounds' => $rounds,
                'formula' => $formula,
            ]);
        });
    }
}
