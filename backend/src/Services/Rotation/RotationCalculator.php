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

    /**
     * Minimum rounds for full cross-group coverage in the two-group mix mode.
     * Each participant meets about ceil(k/2) members of the other group per
     * round at a balanced table, so each group needs ceil(other / ceil(k/2))
     * rounds; the mode targets the larger of the two, plus the +2 coverage
     * buffer, capped at 50.
     */
    public function calculateOptimalRoundsForGroups(int $group1Count, int $group2Count, int $seatsPerTable): int
    {
        if ($seatsPerTable <= 1) {
            return max($group1Count, $group2Count);
        }

        $otherSeats = (int)ceil($seatsPerTable / 2);
        $rounds = (int)ceil(max($group1Count, $group2Count) / $otherSeats) + 2;
        return min(50, $rounds);
    }

    /**
     * Computes the pairings summary. When $groupOf (name → 0|1) is provided,
     * cross-group counts are added: total cross-group pairs, achieved
     * cross-group pairs, their coverage percent, and achieved same-group pairs.
     * The three legacy fields are always present.
     */
    public function calculatePairings(array $schedule, int $participantCount, ?array $groupOf = null): array
    {
        $totalPairs = $participantCount * ($participantCount - 1) / 2;
        $met = [];
        $metCross = [];
        $metSame = [];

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
                        if ($groupOf !== null) {
                            $a = $groupOf[$names[$i]] ?? null;
                            $b = $groupOf[$names[$j]] ?? null;
                            if ($a === null || $b === null) {
                                continue;
                            }
                            if ($a !== $b) {
                                $metCross[$key] = true;
                            } else {
                                $metSame[$key] = true;
                            }
                        }
                    }
                }
            }
        }

        $achieved = count($met);
        $summary = [
            'total_possible_pairs' => $totalPairs,
            'achieved_unique_pairs' => $achieved,
            'coverage_percent' => $totalPairs > 0
                ? round(($achieved / $totalPairs) * 100, 2)
                : 100.0,
        ];

        if ($groupOf !== null) {
            $g1 = count(array_filter($groupOf, fn($g) => $g === 0));
            $g2 = count($groupOf) - $g1;
            $totalCross = $g1 * $g2;
            $achievedCross = count($metCross);
            $summary['total_cross_group_pairs'] = $totalCross;
            $summary['achieved_cross_group_pairs'] = $achievedCross;
            $summary['cross_group_coverage_percent'] = $totalCross > 0
                ? round(($achievedCross / $totalCross) * 100, 2)
                : 100.0;
            $summary['achieved_same_group_pairs'] = count($metSame);
        }

        return $summary;
    }
}
