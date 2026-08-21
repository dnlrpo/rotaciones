<?php

namespace Rotaciones\Controllers;

use Rotaciones\Router;
use Rotaciones\Models\EventConfiguration;
use Rotaciones\Services\Validator;
use Rotaciones\Services\Algorithm\RoundRobinAlgorithm;
use Rotaciones\Services\Algorithm\GreedyAlgorithm;
use Rotaciones\Services\Algorithm\TwoGroupMixAlgorithm;
use Rotaciones\Services\Rotation\RotationCalculator;

class GenerateRotationController
{
    /**
     * Fills a partial name list up to $participants with generic
     * "Participante N" labels (skipping any already provided). Returns null when
     * the list is empty so the algorithms fall back to all-generic labels.
     *
     * @param string[]|null $names
     * @return string[]|null
     */
    private static function normalizeParticipantNames(?array $names, int $participants): ?array
    {
        if ($names === null || count($names) === 0) {
            return null;
        }

        $names = array_values($names);
        $used = [];
        foreach ($names as $n) {
            $used[mb_strtolower(trim((string)$n))] = true;
        }

        $idx = 1;
        while (count($names) < $participants) {
            $label = 'Participante ' . $idx;
            if (!isset($used[mb_strtolower($label)])) {
                $names[] = $label;
                $used[mb_strtolower($label)] = true;
            }
            $idx++;
            if ($idx > $participants + count($names) + 1) {
                break; // safety against pathological collision loops
            }
        }

        return $names;
    }

    public static function register(Router $router): void
    {
        $router->post('/api/rotation/generate', function (array $params) use ($router) {
            $body = $router->getJsonBody();
            $algorithm = $body['algorithm'] ?? 'round_robin';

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
                ->oneOf($algorithm, 'algorithm', ['round_robin', 'greedy', 'two_group_mix']);

            if ($algorithm === 'two_group_mix') {
                $validator->groupsValid(
                    is_array($body['group1_names'] ?? null) ? $body['group1_names'] : [],
                    is_array($body['group2_names'] ?? null) ? $body['group2_names'] : [],
                    (int)($body['participants'] ?? 0),
                    is_array($body['group_names'] ?? null) ? $body['group_names'] : null
                );
            } else {
                $validator->namesMatchCount(
                    $body['participant_names'] ?? null,
                    (int)($body['participants'] ?? 0)
                );
            }

            if (($body['seed'] ?? null) !== null) {
                $validator->nonNegativeInt($body['seed'], 'seed');
            }

            if ($validator->hasErrors()) {
                $router->sendError(422, 'VALIDATION_ERROR', $validator->getFirstError());
                return;
            }

            $body['participant_names'] = self::normalizeParticipantNames(
                isset($body['participant_names']) ? $body['participant_names'] : null,
                (int)($body['participants'] ?? 0)
            );

            $config = EventConfiguration::fromArray($body);

            $membership = null;
            $groupNames = null;

            if ($config->algorithm === 'greedy') {
                $rounds = (new GreedyAlgorithm())->generate($config, $config->seed);
            } elseif ($config->algorithm === 'two_group_mix') {
                $mixer = new TwoGroupMixAlgorithm();
                $rounds = $mixer->generate($config, $config->seed);
                $membership = $mixer->getMembership();
                $groupNames = $config->groupNames ?? ['Grupo 1', 'Grupo 2'];
            } else {
                $rounds = (new RoundRobinAlgorithm())->generate($config);
            }

            $scheduleArray = array_map(fn($r) => $r->toArray(), $rounds);

            $calculator = new RotationCalculator();
            $pairings = $membership !== null
                ? $calculator->calculatePairings($scheduleArray, $config->participants, $membership)
                : $calculator->calculatePairings($scheduleArray, $config->participants);

            $response = [
                'schedule' => $scheduleArray,
                'pairings_summary' => $pairings,
            ];

            if ($membership !== null) {
                $response['group_membership'] = $membership;
                $response['group_names'] = $groupNames;
            }

            $router->sendJson($response);
        });
    }
}
