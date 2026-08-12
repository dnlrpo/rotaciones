<?php

namespace Rotaciones\Services\Algorithm;

use Rotaciones\Models\EventConfiguration;
use Rotaciones\Models\Participant;
use Rotaciones\Models\Round;
use Rotaciones\Models\TableAssignment;

/**
 * High-quality table rotation algorithm.
 *
 * Port of the reference implementation in reference/algorithm.js:
 * for each round, several stochastic "best fit" attempts are generated and
 * the one with the lowest collision cost is kept. Repeating a pair carries
 * an exponential penalty, which drives the schedule towards full pair
 * coverage while balancing how many different people everyone meets.
 */
class RoundRobinAlgorithm
{
    /** @var int[][] history[i][j] = how many times i sat with j */
    private array $history = [];

    private int $v = 0;
    private int $b = 0;
    private int $kMax = 0;
    private array $names = [];

    /** @return Round[] */
    public function generate(EventConfiguration $config): array
    {
        $this->names = $this->buildNames($config);
        $this->v = count($this->names);
        $this->b = $config->tables;
        $this->kMax = $config->seatsPerTable;
        $this->history = array_fill(0, $this->v, array_fill(0, $this->v, 0));

        $plan = [];
        $requestedRounds = $config->rounds;

        for ($r = 0; $r < $requestedRounds; $r++) {
            $bestRound = $this->findBestPossibleRound();
            if ($bestRound === null) {
                break;
            }

            $plan[] = $bestRound;
            $this->updateHistory($bestRound);
        }

        return $this->formatResult($plan);
    }

    /**
     * Generates several versions of the same round and keeps the one with
     * the fewest collisions and the best balance.
     *
     * @return array{tables: int[][], resting: int[]}|null
     */
    private function findBestPossibleRound(): ?array
    {
        $bestRound = null;
        $lowestCost = INF;

        $attempts = $this->v > 30 ? 20 : 50;
        if ($this->v > 200) {
            $attempts = 8;
        }

        for ($i = 0; $i < $attempts; $i++) {
            $currentRound = $this->generateRoundAttempt();
            $currentCost = $this->calculateRoundCost($currentRound);

            if ($currentCost < $lowestCost) {
                $lowestCost = $currentCost;
                $bestRound = $currentRound;
            }

            if ($currentCost === 0) {
                break;
            }
        }

        return $bestRound;
    }

    /**
     * Generates one round attempt using a stochastic best-fit heuristic.
     *
     * @return array{tables: int[][], resting: int[]}
     */
    private function generateRoundAttempt(): array
    {
        $unassigned = range(0, $this->v - 1);
        shuffle($unassigned);

        $metCounts = [];
        for ($i = 0; $i < $this->v; $i++) {
            $metCounts[$i] = 0;
            foreach ($this->history[$i] as $count) {
                if ($count > 0) {
                    $metCounts[$i]++;
                }
            }
        }

        usort($unassigned, fn(int $a, int $b) => $metCounts[$a] <=> $metCounts[$b]);

        $tables = array_fill(0, $this->b, []);
        $resting = [];
        $maxCapacity = $this->b * $this->kMax;

        foreach ($unassigned as $p) {
            if ($this->getTotalSeated($tables) >= $maxCapacity) {
                $resting[] = $p;
                continue;
            }

            $bestTableIdx = -1;
            $minScore = INF;

            for ($t = 0; $t < $this->b; $t++) {
                if (count($tables[$t]) >= $this->kMax) {
                    continue;
                }

                $score = $this->calculateTargetTableScore($p, $tables[$t]);
                $occupancyBonus = count($tables[$t]) === 0 ? 0.1 : 0;
                $totalScore = $score + $occupancyBonus;

                if ($totalScore < $minScore) {
                    $minScore = $totalScore;
                    $bestTableIdx = $t;
                }
            }

            if ($bestTableIdx !== -1) {
                $tables[$bestTableIdx][] = $p;
            } else {
                $resting[] = $p;
            }
        }

        return [
            'tables' => array_values(array_filter($tables, fn(array $t) => count($t) > 0)),
            'resting' => $resting,
        ];
    }

    /**
     * Cost of adding participant $p to a table, based on interaction history.
     */
    private function calculateTargetTableScore(int $p, array $table): float
    {
        $score = 0.0;
        foreach ($table as $member) {
            $encounters = $this->history[$p][$member];
            if ($encounters > 0) {
                $score += pow(10, $encounters);
            }
        }
        return $score;
    }

    /**
     * Total cost of a round, used to compare attempts.
     *
     * @param array{tables: int[][], resting: int[]} $round
     */
    private function calculateRoundCost(array $round): float
    {
        $totalCost = 0.0;
        foreach ($round['tables'] as $table) {
            $len = count($table);
            for ($i = 0; $i < $len; $i++) {
                for ($j = $i + 1; $j < $len; $j++) {
                    $encounters = $this->history[$table[$i]][$table[$j]];
                    if ($encounters > 0) {
                        $totalCost += pow(10, $encounters);
                    }
                }
            }
        }
        $totalCost += count($round['resting']) * 100;
        return $totalCost;
    }

    /**
     * @param array{tables: int[][], resting: int[]} $round
     */
    private function updateHistory(array $round): void
    {
        foreach ($round['tables'] as $table) {
            $len = count($table);
            for ($i = 0; $i < $len; $i++) {
                for ($j = $i + 1; $j < $len; $j++) {
                    $this->history[$table[$i]][$table[$j]]++;
                    $this->history[$table[$j]][$table[$i]]++;
                }
            }
        }
    }

    /**
     * @param int[][] $tables
     */
    private function getTotalSeated(array $tables): int
    {
        return array_sum(array_map(fn(array $t) => count($t), $tables));
    }

    /**
     * @param array<int, array{tables: int[][], resting: int[]}> $plan
     * @return Round[]
     */
    private function formatResult(array $plan): array
    {
        $rounds = [];
        $roundNumber = 1;

        foreach ($plan as $round) {
            $assignments = [];
            $tableNumber = 1;

            foreach ($round['tables'] as $table) {
                $participants = [];
                foreach ($table as $idx) {
                    $participants[] = new Participant($idx, $this->names[$idx]);
                }
                $assignments[] = new TableAssignment($tableNumber++, $participants);
            }

            $rounds[] = new Round($roundNumber++, $assignments);
        }

        return $rounds;
    }

    private function buildNames(EventConfiguration $config): array
    {
        if ($config->participantNames !== null) {
            return $config->participantNames;
        }

        $names = [];
        for ($i = 0; $i < $config->participants; $i++) {
            $names[] = 'Participante ' . ($i + 1);
        }
        return $names;
    }
}