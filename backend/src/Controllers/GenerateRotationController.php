<?php

namespace Rotaciones\Controllers;

use Rotaciones\Router;
use Rotaciones\Models\EventConfiguration;
use Rotaciones\Services\Validator;
use Rotaciones\Services\Algorithm\RoundRobinAlgorithm;
use Rotaciones\Services\Algorithm\GreedyAlgorithm;
use Rotaciones\Services\Rotation\RotationCalculator;

class GenerateRotationController
{
    public static function register(Router $router): void
    {
        $router->post('/api/rotation/generate', function (array $params) use ($router) {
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
                ->required($body['rounds'] ?? null, 'rounds')
                ->positiveInt($body['rounds'] ?? 0, 'rounds')
                ->range($body['rounds'] ?? 0, 'rounds', 1, 50)
                ->capacity(
                    (int)($body['participants'] ?? 0),
                    (int)($body['tables'] ?? 0),
                    (int)($body['seats_per_table'] ?? 0)
                )
                ->namesMatchCount(
                    $body['participant_names'] ?? null,
                    (int)($body['participants'] ?? 0)
                )
                ->oneOf($body['algorithm'] ?? 'round_robin', 'algorithm', ['round_robin', 'greedy']);

            if (($body['seed'] ?? null) !== null) {
                $validator->nonNegativeInt($body['seed'], 'seed');
            }

            if ($validator->hasErrors()) {
                $router->sendError(422, 'VALIDATION_ERROR', $validator->getFirstError());
                return;
            }

            $config = EventConfiguration::fromArray($body);
            if ($config->algorithm === 'greedy') {
                $rounds = (new GreedyAlgorithm())->generate($config, $config->seed);
            } else {
                $rounds = (new RoundRobinAlgorithm())->generate($config);
            }

            $scheduleArray = array_map(fn($r) => $r->toArray(), $rounds);

            $calculator = new RotationCalculator();
            $pairings = $calculator->calculatePairings($scheduleArray, $config->participants);

            $router->sendJson([
                'schedule' => $scheduleArray,
                'pairings_summary' => $pairings,
            ]);
        });
    }
}
