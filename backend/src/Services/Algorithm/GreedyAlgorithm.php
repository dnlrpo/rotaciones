<?php

namespace Rotaciones\Services\Algorithm;

use Rotaciones\Models\EventConfiguration;
use Rotaciones\Models\Participant;
use Rotaciones\Models\Round;
use Rotaciones\Models\TableAssignment;

/**
 * Enhanced table rotation algorithm.
 *
 * Improvements over the original:
 *  1. Balanced resting — rest counts are tracked and influence both greedy
 *     selection and the cost function.
 *  2. Variable table sizes — distributes participants optimally across tables
 *     rather than capping every table at kMax. This minimizes (or eliminates)
 *     resting when v ≤ tables × kMax.
 *  3. Social Golfer precomputation — for small instances where full pair
 *     coverage is mathematically possible, an exact backtracking solver
 *     generates a perfect schedule first. Heuristic rounds fill any remainder.
 *  4. Local search — each generated round is refined by swapping participants
 *     between tables or with resting players to reduce collision cost.
 *  5. Deterministic seeding — optional seed parameter for reproducible schedules.
 */
class GreedyAlgorithm
{
    /** @var int[][] history[i][j] = how many times i sat with j */
    private array $history = [];

    /** @var int[] restCount[i] = how many times i has rested */
    private array $restCount = [];

    private int $v = 0;
    private int $b = 0;
    private int $kMax = 0;
    private array $names = [];

    // Configurable penalties
    private float $repeatPenaltyBase = 10.0;
    private float $restPenalty = 100.0;
    private float $tableFillBonus = 0.15;
    private float $restBalanceWeight = 50.0;

    // Social Golfer backtracking limits
    private int $backtrackSteps = 0;
    private int $maxBacktrackSteps = 400_000;
    private const SOCIAL_GOLFER_ATTEMPTS = 2;
    private const SOCIAL_GOLFER_MAX_RETRIES = 20;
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
        $this->restCount = array_fill(0, $this->v, 0);

        if ($this->b <= 0 || $this->kMax <= 0 || $this->v <= 0) {
            return [];
        }

        $plan = [];
        $requestedRounds = $config->rounds;

        // =====================================================================
        // Enhancement 3: Social Golfer exact precomputation
        // =====================================================================
        $socialGolferRounds = $this->trySocialGolferSchedule($requestedRounds);
        if ($socialGolferRounds !== null) {
            foreach ($socialGolferRounds as $round) {
                $plan[] = $round;
                $this->updateHistory($round);
                // Social Golfer has no resting; everyone plays every round
            }
        }

        // =====================================================================
        // Remaining rounds: stochastic heuristic with local search
        // =====================================================================
        $remaining = $requestedRounds - count($plan);
        for ($r = 0; $r < $remaining; $r++) {
            $bestRound = $this->findBestPossibleRound();
            if ($bestRound === null) {
                break;
            }
            $plan[] = $bestRound;
            $this->updateHistory($bestRound);
            $this->updateRestCounts($bestRound);
        }

        return $this->formatResult($plan);
    }

    // ========================================================================
    // Social Golfer exact solver (Enhancement 3)
    // ========================================================================
    
    /**
     * Attempts to build a perfect Social Golfer schedule.
     * Returns null if the parameters don't admit one or backtracking times out.
     *
     * @return array<int, array{tables: int[][], resting: int[]}>|null
     */
    private function trySocialGolferSchedule(int $requestedRounds): ?array
    {
        // Requires equal group sizes: v must divide evenly into b tables
        if ($this->v % $this->b !== 0) {
            return null;
        }

        $k = (int) ($this->v / $this->b);
        if ($k > $this->kMax || $k < 2) {
            return null;
        }

        // Required rounds for full pair coverage: r = (v - 1) / (k - 1)
        if (($this->v - 1) % ($k - 1) !== 0) {
            return null;
        }

        $requiredRounds = (int) (($this->v - 1) / ($k - 1));
        if ($requiredRounds > $requestedRounds) {
            return null;
        }

        // For large instances, backtracking is infeasible
        if ($this->v > 32) {
            return null;
        }

        // Attempt 0 uses the natural order (deterministic); later attempts
        // diversify the search when a dead end is reached.
        for ($attempt = 0; $attempt < self::SOCIAL_GOLFER_ATTEMPTS; $attempt++) {
            $order = range(0, $this->v - 1);
            if ($attempt > 0) {
                $this->fisherYatesShuffle($order);
            }
            $schedule = $this->buildSocialGolferSchedule($k, $requiredRounds, $order);
            if ($schedule !== null) {
                return $schedule;
            }
        }

        return null;
    }

    /**
     * Builds the full Social Golfer schedule with chronological round-level
     * backtracking.
     *
     * A round is solved exactly; if a later round has no completion, the
     * previous round is popped and re-solved with a different candidate order.
     * If a round's alternatives are exhausted, the backtracking unwinds one
     * round further. This avoids dead ends that a purely sequential (greedy
     * round fixing) search runs into.
     *
     * @param int[] $order Candidate exploration order (tie-breaker)
     * @return array<int, array{tables: int[][], resting: int[]}>|null
     */
    private function buildSocialGolferSchedule(int $k, int $requiredRounds, array $order): ?array
    {
        $pairMet = array_fill(0, $this->v, array_fill(0, $this->v, false));
        $schedule = [];
        $roundRetries = [];
        $this->backtrackSteps = 0;

        if (!$this->solveSocialGolferRound($k, $requiredRounds, $order, $pairMet, $schedule, $roundRetries)) {
            return null;
        }

        return $schedule;
    }

    /**
     * Solves the next round, recursing into the following rounds.
     * On failure, re-solves this round with a different order until its
     * alternatives are exhausted, then lets the caller unwind further.
     *
     * @param int[] $order Candidate exploration order (tie-breaker)
     * @param array<int, array{tables: int[][], resting: int[]}> $schedule
     * @param int[] $roundRetries
     */
    private function solveSocialGolferRound(
        int $k,
        int $requiredRounds,
        array &$order,
        array &$pairMet,
        array &$schedule,
        array &$roundRetries
    ): bool {
        $r = count($schedule);
        if ($r >= $requiredRounds) {
            return true;
        }

        while (true) {
            $tables = array_fill(0, $this->b, []);
            $assigned = array_fill(0, $this->v, false);

            if ($this->backtrackSocialGolferRound($tables, $assigned, $pairMet, $order, 0, 0, $k)) {
                // Record pairs from this round
                foreach ($tables as $table) {
                    $len = count($table);
                    for ($i = 0; $i < $len; $i++) {
                        for ($j = $i + 1; $j < $len; $j++) {
                            $pairMet[$table[$i]][$table[$j]] = true;
                            $pairMet[$table[$j]][$table[$i]] = true;
                        }
                    }
                }

                $schedule[] = ['tables' => $tables, 'resting' => []];
                $roundRetries[$r] = 0;

                if ($this->solveSocialGolferRound($k, $requiredRounds, $order, $pairMet, $schedule, $roundRetries)) {
                    return true;
                }

                // This round's solution led to a dead end: unwind it
                array_pop($schedule);
                foreach ($tables as $table) {
                    $len = count($table);
                    for ($i = 0; $i < $len; $i++) {
                        for ($j = $i + 1; $j < $len; $j++) {
                            $pairMet[$table[$i]][$table[$j]] = false;
                            $pairMet[$table[$j]][$table[$i]] = false;
                        }
                    }
                }
            }

            if (($roundRetries[$r] ?? 0) >= self::SOCIAL_GOLFER_MAX_RETRIES) {
                return false;
            }

            $roundRetries[$r] = ($roundRetries[$r] ?? 0) + 1;
            // Diversify the search for the re-solved round
            $this->fisherYatesShuffle($order);
        }
    }

    /**
     * Backtracking solver for a single Social Golfer round.
     * Uses MRV (most constrained variable) ordering; ties follow $order.
     *
     * @param int[] $order Candidate exploration order
     */
    private function backtrackSocialGolferRound(
        array &$tables,
        array &$assigned,
        array &$pairMet,
        array $order,
        int $tableIdx,
        int $seatIdx,
        int $k
    ): bool {
        $this->backtrackSteps++;
        if ($this->backtrackSteps > $this->maxBacktrackSteps) {
            return false;
        }

        if ($tableIdx >= count($tables)) {
            return true;
        }

        if ($seatIdx >= $k) {
            return $this->backtrackSocialGolferRound($tables, $assigned, $pairMet, $order, $tableIdx + 1, 0, $k);
        }

        // Symmetry breaking: every round contains all players, so pinning
        // player 0 to the first seat prunes the search without losing solutions.
        $first = $tableIdx === 0 && $seatIdx === 0;

        // Gather compatible candidates (unassigned + no pair repeats at this table)
        $candidates = [];
        foreach ($order as $p) {
            if ($assigned[$p]) {
                continue;
            }

            if ($first && $p !== 0) {
                continue;
            }

            $conflict = false;
            foreach ($tables[$tableIdx] as $member) {
                if ($pairMet[$p][$member]) {
                    $conflict = true;
                    break;
                }
            }

            if (!$conflict) {
                $candidates[] = $p;
            }
        }

        if (empty($candidates)) {
            return false;
        }

        // MRV: try most constrained candidates first
        usort($candidates, function (int $a, int $b) use ($assigned, $pairMet) {
            $aCon = 0;
            $bCon = 0;
            for ($i = 0; $i < $this->v; $i++) {
                if (!$assigned[$i]) {
                    if ($pairMet[$a][$i]) {
                        $aCon++;
                    }
                    if ($pairMet[$b][$i]) {
                        $bCon++;
                    }
                }
            }
            return $bCon <=> $aCon;
        });

        foreach ($candidates as $p) {
            $tables[$tableIdx][] = $p;
            $assigned[$p] = true;

            if ($this->backtrackSocialGolferRound($tables, $assigned, $pairMet, $order, $tableIdx, $seatIdx + 1, $k)) {
                return true;
            }

            array_pop($tables[$tableIdx]);
            $assigned[$p] = false;
        }

        return false;
    }

    // ========================================================================
    // Stochastic heuristic with local search
    // ========================================================================
    
    /**
     * Generates several versions of the same round and keeps the one with
     * the lowest collision cost.
     *
     * Local search is expensive, so it is only applied to the best raw
     * attempts instead of every one of them.
     *
     * @return array{tables: int[][], resting: int[]}|null
     */
    private function findBestPossibleRound(): ?array
    {
        // Top raw rounds by cost; local search runs only on these.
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
        $pairs = $this->v * ($this->v - 1) / 2;
        $possiblePairsPerRound = $this->b * ($this->kMax * ($this->kMax - 1) / 2);
        $density = $possiblePairsPerRound / max(1, $pairs);

        if ($this->v > 200) {
            return 12;
        }
        if ($this->v > 100) {
            return 25;
        }
        if ($density > 0.5) {
            return 30;
        }
        return 60;
    }

    /**
     * Generates one round attempt using a stochastic best-fit heuristic.
     * Respects variable table sizes (Enhancement 2).
     *
     * @return array{tables: int[][], resting: int[]}
     */
    private function generateRoundAttempt(): array
    {
        $participants = range(0, $this->v - 1);
        $this->fisherYatesShuffle($participants);

        // How many unique people has each participant met?
        $metCounts = [];
        for ($i = 0; $i < $this->v; $i++) {
            $met = 0;
            foreach ($this->history[$i] as $count) {
                if ($count > 0) {
                    $met++;
                }
            }
            $metCounts[$i] = $met;
        }

        // Priority for SEATING:
        //  1. Those who have met fewer people (maximize pair coverage)
        //  2. Those who have rested MORE often (balance resting)
        // Therefore, people at the END of this sorted list are candidates for resting.
        usort($participants, function (int $a, int $b) use ($metCounts) {
            $cmp = $metCounts[$a] <=> $metCounts[$b];
            if ($cmp !== 0) {
                return $cmp;
            }
            return $this->restCount[$b] <=> $this->restCount[$a];
        });

        // Determine who sits and who rests
        $maxCapacity = $this->b * $this->kMax;
        $numToSeat = min($this->v, $maxCapacity);
        $numToRest = $this->v - $numToSeat;

        $toSeat = array_slice($participants, 0, $numToSeat);
        $resting = array_slice($participants, $numToSeat);

        // =====================================================================
        // Enhancement 2: Variable table sizes
        // =====================================================================
        $tableSizes = $this->computeTableSizes(count($toSeat), $this->b, $this->kMax);
        $numActiveTables = count($tableSizes);
        $tables = array_fill(0, $numActiveTables, []);

        // Shuffle seated participants for stochastic greedy assignment
        $this->fisherYatesShuffle($toSeat);

        foreach ($toSeat as $p) {
            $bestTableIdx = -1;
            $minScore = INF;

            for ($t = 0; $t < $numActiveTables; $t++) {
                if (count($tables[$t]) >= $tableSizes[$t]) {
                    continue;
                }

                $score = $this->calculateTargetTableScore($p, $tables[$t]);

                // Prefer tables that already have people (reduces fragmentation)
                $occupancyBonus = count($tables[$t]) === 0 ? 0.2 : -0.05 * count($tables[$t]);
                $totalScore = $score + $occupancyBonus;

                if ($totalScore < $minScore) {
                    $minScore = $totalScore;
                    $bestTableIdx = $t;
                }
            }

            if ($bestTableIdx !== -1) {
                $tables[$bestTableIdx][] = $p;
            }
        }

        return [
            'tables' => array_values(array_filter($tables, fn(array $t) => count($t) > 0)),
            'resting' => $resting,
        ];
    }

    /**
     * Compute optimal table sizes for a given number of participants.
     * Distributes as evenly as possible without exceeding maxPerTable.
     *
     * Examples:
     *   10 participants, 3 tables, max 4  → [4, 3, 3]
     *   11 participants, 3 tables, max 4  → [4, 4, 3]
     *   7  participants, 3 tables, max 4  → [3, 2, 2]
     *   9  participants, 3 tables, max 4  → [3, 3, 3]
     *
     * @return int[]
     */
    private function computeTableSizes(int $numParticipants, int $numTables, int $maxPerTable): array
    {
        $maxCapacity = $numTables * $maxPerTable;
        $toSeat = min($numParticipants, $maxCapacity);

        if ($toSeat === 0) {
            return [];
        }

        $base = (int) floor($toSeat / $numTables);
        $extra = $toSeat % $numTables;

        $sizes = [];
        for ($t = 0; $t < $numTables; $t++) {
            $sizes[] = $base + ($t < $extra ? 1 : 0);
        }

        return array_values(array_filter($sizes, fn(int $s) => $s > 0));
    }

    /**
     * Local search: try swapping a resting participant with a seated one,
     * or swapping two seated participants between tables, to reduce cost.
     *
     * Each candidate is evaluated through an incremental cost delta
     * (O(seats) per candidate, no array copies) instead of recomputing the
     * full round cost.
     */
    private function localSearch(array $round): array
    {
        $tables = $round['tables'];
        $resting = $round['resting'];
        $improved = true;
        $maxIterations = 30;

        while ($improved && $maxIterations-- > 0) {
            $improved = false;

            // 1) Swap resting ↔ seated
            foreach ($resting as $rIdx => $r) {
                foreach ($tables as $tIdx => $table) {
                    if (count($table) <= 1) {
                        continue; // Don't empty a table
                    }

                    foreach ($table as $seatIdx => $seated) {
                        $delta = $this->swapRestDelta($table, $seatIdx, $r, $seated, $rIdx, $resting);

                        if ($delta < 0) {
                            $tables[$tIdx][$seatIdx] = $r;
                            $resting[$rIdx] = $seated;
                            $improved = true;
                            break 3;
                        }
                    }
                }
            }

            // 2) Swap between two tables
            if (!$improved) {
                for ($t1 = 0; $t1 < count($tables); $t1++) {
                    for ($t2 = $t1 + 1; $t2 < count($tables); $t2++) {
                        foreach ($tables[$t1] as $i1 => $p1) {
                            foreach ($tables[$t2] as $i2 => $p2) {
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
        }

        return ['tables' => $tables, 'resting' => $resting];
    }

    /**
     * Cost delta of swapping resting participant $r with seated $seated.
     *
     * @param int[] $table
     * @param int[] $resting
     */
    private function swapRestDelta(array $table, int $seatIdx, int $r, int $seated, int $rIdx, array $resting): float
    {
        $len = count($table);
        $delta = 0.0;

        for ($i = 0; $i < $len; $i++) {
            if ($i === $seatIdx) {
                continue;
            }
            $m = $table[$i];
            $delta += $this->pairPenalty($r, $m) - $this->pairPenalty($seated, $m);
        }

        // Rest cost: $r stops resting, $seated starts resting
        $delta += $this->restCost($seated) - $this->restCost($r);

        return $delta;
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
     * Penalty for a pair that has already met, exponential in repetitions.
     */
    private function pairPenalty(int $a, int $b): float
    {
        $encounters = $this->history[$a][$b];
        return $encounters > 0 ? pow($this->repeatPenaltyBase, $encounters) : 0.0;
    }

    /**
     * Cost of making participant $p rest this round.
     */
    private function restCost(int $p): float
    {
        return $this->restPenalty + $this->restCount[$p] * $this->restBalanceWeight;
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

        foreach ($round['resting'] as $r) {
            $totalCost += $this->restCost($r);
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

    private function updateRestCounts(array $round): void
    {
        foreach ($round['resting'] as $r) {
            $this->restCount[$r]++;
        }
    }

    // ========================================================================
    // Utilities
    // ========================================================================
    
    /**
     * Deterministic Fisher-Yates shuffle for reproducibility.
     */
    private function fisherYatesShuffle(array &$array): void
    {
        $count = count($array);
        for ($i = $count - 1; $i > 0; $i--) {
            $j = mt_rand(0, $i);
            $temp = $array[$i];
            $array[$i] = $array[$j];
            $array[$j] = $temp;
        }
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
