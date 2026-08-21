<?php

namespace Rotaciones\Services\Algorithm;

use Rotaciones\Models\EventConfiguration;
use Rotaciones\Models\Participant;
use Rotaciones\Models\Round;
use Rotaciones\Models\TableAssignment;

/**
 * Two-group mix rotation algorithm.
 *
 * Produces schedules where every table seats members of both groups whenever
 * group sizes allow, spreading the smaller group one-per-table otherwise.
 * Mirrors GreedyAlgorithm's structure (variable table sizes, history-penalty
 * assignment, local search, optional seed) and adds:
 *
 *  1. Group-quota table composition — each round computes per-table quotas of
 *     group-1 seats (group 2 fills the remainder), so every table has both
 *     groups when both groups are at least as large as the active table count.
 *  2. Group-aware assignment — cross-group pair repeats carry a higher penalty
 *     than same-group repeats, driving toward full cross-group coverage.
 *  3. Quota-preserving local search — only same-group swaps are considered, so
 *     per-table group quotas never drift.
 *
 * No participant is ever rested: capacity validation guarantees participants
 * <= tables * seats_per_table, so everyone seats every round (FR-006 / SC-004).
 */
class TwoGroupMixAlgorithm
{
    /** @var int[][] history[i][j] = how many times i sat with j */
    private array $history = [];

    private int $v = 0;
    private int $b = 0;
    private int $kMax = 0;
    /** @var string[] global participant names (group 1 first, then group 2) */
    private array $names = [];
    /** @var int[] name index -> 0|1 */
    private array $group = [];

    // Configurable penalties
    private float $repeatPenaltyBase = 10.0;
    private float $crossGroupRepeatMultiplier = 4.0;
    private float $tableFillBonus = 0.15;

    private const REFINE_CANDIDATES = 3;

    // Reproducibility
    private ?int $seed = null;

    /** @return Round[] */
    public function generate(EventConfiguration $config, ?int $seed = null): array
    {
        $this->seed = $seed;
        if ($seed !== null) {
            mt_srand($seed);
        }

        $this->names = $this->buildNames($config);
        $this->v = count($this->names);
        $this->b = $config->tables;
        $this->kMax = $config->seatsPerTable;
        $this->history = array_fill(0, $this->v, array_fill(0, $this->v, 0));

        if ($this->b <= 0 || $this->kMax <= 0 || $this->v <= 0) {
            return [];
        }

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
     * Name-to-group map for the response contract. Total and unambiguous
     * because names are unique and both groups are non-empty (validated).
     *
     * @return array<string, int>
     */
    public function getMembership(): array
    {
        $map = [];
        foreach ($this->names as $idx => $name) {
            $map[$name] = $this->group[$idx];
        }
        return $map;
    }

    // ========================================================================
    // Round generation
    // ========================================================================

    /**
     * Generates several versions of the same round and keeps the one with
     * the lowest collision cost after quota-preserving local search.
     *
     * @return array{tables: int[][]}|null
     */
    private function findBestPossibleRound(): ?array
    {
        $bestRaw = [];
        $attempts = $this->computeAttemptCount();

        for ($i = 0; $i < $attempts; $i++) {
            $round = $this->generateRoundAttempt();
            $cost = $this->calculateRoundCost($round);

            if (count($bestRaw) < self::REFINE_CANDIDATES) {
                $bestRaw[] = ['cost' => $cost, 'round' => $round];
                usort($bestRaw, fn(array $a, array $b) => $a['cost'] <=> $b['cost']);
            } elseif ($cost < $bestRaw[count($bestRaw) - 1]['cost']) {
                $bestRaw[count($bestRaw) - 1] = ['cost' => $cost, 'round' => $round];
                usort($bestRaw, fn(array $a, array $b) => $a['cost'] <=> $b['cost']);
            }

            if ($cost === 0.0) {
                break;
            }
        }

        $bestRound = null;
        $lowestCost = INF;
        foreach ($bestRaw as $candidate) {
            $refined = $this->localSearch($candidate['round']);
            $cost = $this->calculateRoundCost($refined);

            if ($cost < $lowestCost) {
                $lowestCost = $cost;
                $bestRound = $refined;
            }

            if ($cost === 0.0) {
                break;
            }
        }

        return $bestRound;
    }

    private function computeAttemptCount(): int
    {
        if ($this->v > 200) {
            return 12;
        }
        if ($this->v > 100) {
            return 25;
        }
        return 40;
    }

    /**
     * Builds one round attempt. Table sizes are computed first; per-table group
     * quotas derive from those sizes; participants are then placed into the
     * lowest-cost table that still has a quota slot for their group.
     *
     * @return array{tables: int[][]}
     */
    private function generateRoundAttempt(): array
    {
        $sizes = $this->computeTableSizes($this->v, $this->b, $this->kMax);
        $activeTables = count($sizes);
        if ($activeTables === 0) {
            return ['tables' => []];
        }

        $group1Count = 0;
        foreach ($this->group as $g) {
            if ($g === 0) {
                $group1Count++;
            }
        }
        $group2Count = $this->v - $group1Count;

        // Per-table quotas: group 1 spread as evenly as the table sizes allow,
        // group 2 fills the remainder.
        $quotas = $this->distributeSeats($group1Count, $sizes);
        $remaining = array_map(
            fn(int $size, int $q) => max(0, $size - $q),
            $sizes,
            $quotas
        );
        $group2Quotas = $this->distributeSeats($group2Count, $remaining);
        $quotas = array_map(fn(int $q1, int $q2) => $q1 + $q2, $quotas, $group2Quotas);

        $tables = array_fill(0, $activeTables, []);

        // Fewest-met participants first (maximize pair coverage), with a
        // stochastic tie-break among equals.
        $order = range(0, $this->v - 1);
        $metCounts = [];
        foreach ($order as $p) {
            $met = 0;
            foreach ($this->history[$p] as $count) {
                if ($count > 0) {
                    $met++;
                }
            }
            $metCounts[$p] = $met;
        }
        usort($order, function (int $a, int $b) use ($metCounts) {
            $cmp = $metCounts[$a] <=> $metCounts[$b];
            if ($cmp !== 0) {
                return $cmp;
            }
            return mt_rand() <=> mt_rand();
        });

        foreach ($order as $p) {
            $g = $this->group[$p];
            $bestTableIdx = -1;
            $minScore = INF;

            for ($t = 0; $t < $activeTables; $t++) {
                if (count($tables[$t]) >= $quotas[$t]) {
                    continue;
                }
                // Only consider tables that still need this participant's group.
                $g1Quota = $quotas[$t] - $group2Quotas[$t];
                if ($g === 0 && $this->countGroup($tables[$t], 0) >= $g1Quota) {
                    continue;
                }
                if ($g === 1 && $this->countGroup($tables[$t], 1) >= $group2Quotas[$t]) {
                    continue;
                }

                $score = $this->calculateTargetTableScore($p, $tables[$t]);
                $occupancyBonus = count($tables[$t]) === 0 ? $this->tableFillBonus : 0.0;

                if ($score + $occupancyBonus < $minScore) {
                    $minScore = $score + $occupancyBonus;
                    $bestTableIdx = $t;
                }
            }

            if ($bestTableIdx !== -1) {
                $tables[$bestTableIdx][] = $p;
            }
        }

        return [
            'tables' => array_values(array_filter($tables, fn(array $t) => count($t) > 0)),
        ];
    }

    private function countGroup(array $table, int $groupIdx): int
    {
        $count = 0;
        foreach ($table as $p) {
            if ($this->group[$p] === $groupIdx) {
                $count++;
            }
        }
        return $count;
    }

    /**
     * Distributes $count seats across tables with the given capacities,
     * as evenly as possible without exceeding any capacity. Round-robin
     * always fills the least-loaded available table, so no seat is lost.
     *
     * @param int[] $caps
     * @return int[]
     */
    private function distributeSeats(int $count, array $caps): array
    {
        $n = count($caps);
        $quota = array_fill(0, $n, 0);
        if ($count <= 0 || $n === 0) {
            return $quota;
        }

        $count = min($count, array_sum($caps));

        while ($count > 0) {
            $bestIdx = -1;
            $bestQuota = PHP_INT_MAX;
            for ($i = 0; $i < $n; $i++) {
                if ($quota[$i] >= $caps[$i]) {
                    continue;
                }
                if ($quota[$i] < $bestQuota) {
                    $bestQuota = $quota[$i];
                    $bestIdx = $i;
                }
            }
            if ($bestIdx === -1) {
                break;
            }
            $quota[$bestIdx]++;
            $count--;
        }

        return $quota;
    }

    /**
     * Quota-preserving local search: swap same-group participants between
     * tables to reduce collision cost. Group quotas are untouched because only
     * same-group moves are considered.
     *
     * @param array{tables: int[][]} $round
     * @return array{tables: int[][]}
     */
    private function localSearch(array $round): array
    {
        $tables = $round['tables'];
        $improved = true;
        $maxIterations = 30;

        while ($improved && $maxIterations-- > 0) {
            $improved = false;

            for ($t1 = 0; $t1 < count($tables); $t1++) {
                for ($t2 = $t1 + 1; $t2 < count($tables); $t2++) {
                    foreach ($tables[$t1] as $i1 => $p1) {
                        foreach ($tables[$t2] as $i2 => $p2) {
                            if ($this->group[$p1] !== $this->group[$p2]) {
                                continue;
                            }
                            $delta = $this->swapTablesDelta($tables, $t1, $i1, $t2, $i2);
                            if ($delta < 0) {
                                $tables[$t1][$i1] = $p2;
                                $tables[$t2][$i2] = $p1;
                                $improved = true;
                                break 4;
                            }
                        }
                    }
                }
            }
        }

        return ['tables' => $tables];
    }

    /**
     * Cost delta of swapping $p1 (table $t1, seat $i1) with $p2 (table $t2, seat $i2).
     *
     * @param int[][] $tables
     */
    private function swapTablesDelta(array $tables, int $t1, int $i1, int $t2, int $i2): float
    {
        $table1 = $tables[$t1];
        $table2 = $tables[$t2];
        $p1 = $table1[$i1];
        $p2 = $table2[$i2];
        $delta = 0.0;

        foreach ($table1 as $i => $m) {
            if ($i === $i1) {
                continue;
            }
            $delta += $this->pairPenalty($p2, $m) - $this->pairPenalty($p1, $m);
        }

        foreach ($table2 as $i => $m) {
            if ($i === $i2) {
                continue;
            }
            $delta += $this->pairPenalty($p1, $m) - $this->pairPenalty($p2, $m);
        }

        return $delta;
    }

    // ========================================================================
    // Cost functions
    // ========================================================================

    private function calculateTargetTableScore(int $p, array $table): float
    {
        $score = 0.0;
        foreach ($table as $member) {
            $score += $this->pairPenalty($p, $member);
        }
        return $score;
    }

    /**
     * Exponential penalty for a pair that has already met. Cross-group repeats
     * are weighted higher because cross-group coverage is the primary objective.
     */
    private function pairPenalty(int $a, int $b): float
    {
        $encounters = $this->history[$a][$b];
        if ($encounters <= 0) {
            return 0.0;
        }
        $penalty = pow($this->repeatPenaltyBase, $encounters);
        if ($this->group[$a] !== $this->group[$b]) {
            $penalty *= $this->crossGroupRepeatMultiplier;
        }
        return $penalty;
    }

    private function calculateRoundCost(array $round): float
    {
        $totalCost = 0.0;
        foreach ($round['tables'] as $table) {
            $len = count($table);
            for ($i = 0; $i < $len; $i++) {
                for ($j = $i + 1; $j < $len; $j++) {
                    $totalCost += $this->pairPenalty($table[$i], $table[$j]);
                }
            }
        }
        return $totalCost;
    }

    // ========================================================================
    // State updates
    // ========================================================================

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

    // ========================================================================
    // Utilities
    // ========================================================================

    /**
     * Compute optimal table sizes for the whole participant set.
     * Distributes as evenly as possible without exceeding maxPerTable.
     *
     * @return int[]
     */
    private function computeTableSizes(int $numParticipants, int $numTables, int $maxPerTable): array
    {
        $toSeat = min($numParticipants, $numTables * $maxPerTable);
        if ($toSeat === 0) {
            return [];
        }

        $base = (int)floor($toSeat / $numTables);
        $extra = $toSeat % $numTables;

        $sizes = [];
        for ($t = 0; $t < $numTables; $t++) {
            $sizes[] = $base + ($t < $extra ? 1 : 0);
        }

        return array_values(array_filter($sizes, fn(int $s) => $s > 0));
    }

    /**
     * @param array<int, array{tables: int[][]}> $plan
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

    /**
     * Builds the global participant list: group 1 names first, then group 2.
     * Empty group lists fall back to generic "Participante N" labels numbered
     * continuously across the combined roster.
     *
     * @return string[]
     */
    private function buildNames(EventConfiguration $config): array
    {
        $g1 = $config->group1Names ?? [];
        $g2 = $config->group2Names ?? [];

        $names = [];
        $used = [];
        $this->group = [];

        $next = 1;
        foreach ($g1 as $name) {
            $names[] = $name;
            $used[mb_strtolower(trim($name))] = true;
            $this->group[] = 0;
        }
        if (empty($g1)) {
            // Infer group-1 size: total minus the explicitly listed group-2 names.
            $g1Count = max(0, $config->participants - count($g2));
            foreach ($this->genericLabels($g1Count, $next, $used) as $name) {
                $names[] = $name;
                $this->group[] = 0;
            }
        }

        $next = count($names) + 1;
        foreach ($g2 as $name) {
            $names[] = $name;
            $used[mb_strtolower(trim($name))] = true;
            $this->group[] = 1;
        }
        if (empty($g2)) {
            $g2Count = max(0, $config->participants - count($names));
            foreach ($this->genericLabels($g2Count, $next, $used) as $name) {
                $names[] = $name;
                $this->group[] = 1;
            }
        }

        return $names;
    }

    /**
     * Produces $count "Participante N" labels starting at $start, skipping any
     * label already in use so generic names never collide with provided ones.
     *
     * @param array<string, bool> $used
     * @return string[]
     */
    private function genericLabels(int $count, int $start, array &$used): array
    {
        $labels = [];
        $n = $start;
        while (count($labels) < $count) {
            $label = 'Participante ' . $n;
            if (!isset($used[mb_strtolower($label)])) {
                $labels[] = $label;
                $used[mb_strtolower($label)] = true;
            }
            $n++;
        }
        return $labels;
    }
}