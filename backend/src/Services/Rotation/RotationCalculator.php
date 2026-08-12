<?php

namespace Rotaciones\Services\Rotation;

class RotationCalculator
{
    public function calculateOptimalRounds(int $participants, int $seatsPerTable): int
    {
        if ($seatsPerTable <= 1) {
            return $participants - 1;
        }

        $base = (int)ceil(($participants - 1) / ($seatsPerTable - 1));

        // IEEE extra rounds as a coverage buffer for the heuristic scheduler.
        return $base <= 1 ? $base : $base + 2;
    }

    public function calculatePairings(array $schedule, int $participantCount): array
    {
        $totalPairs = $participantCount * ($participantCount - 1) / 2;
        $met = [];

        foreach ($schedule as $round) {
            foreach ($round['assignments'] as $assignment) {
                $names = $assignment['participants'];
                $count = count($names);
                for ($i = 0; $i < $count; $i++) {
                    for ($j = $i + 1; $j < $count; $j++) {
                        $key = $names[$i] < $names[$j]
                            ? $names[$i] . '|' . $names[$j]
                            : $names[$j] . '|' . $names[$i];
                        $met[$key] = true;
                    }
                }
            }
        }

        $achieved = count($met);
        return [
            'total_possible_pairs' => $totalPairs,
            'achieved_unique_pairs' => $achieved,
            'coverage_percent' => $totalPairs > 0
                ? round(($achieved / $totalPairs) * 100, 2)
                : 100.0,
        ];
    }
}
