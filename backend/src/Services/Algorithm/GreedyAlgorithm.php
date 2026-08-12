<?php

namespace Rotaciones\Services\Algorithm;

use Rotaciones\Models\EventConfiguration;
use Rotaciones\Models\Participant;
use Rotaciones\Models\Round;
use Rotaciones\Models\TableAssignment;

/**
 * Enhanced table rotation algorithm with balanced resting, local search,
 * configurable penalties, and deterministic seeding.
 */
class RoundRobinAlgorithm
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
    private float $tableFillBonus = 0.15;      // Prefer filling existing tables
    private float $restBalanceWeight = 50.0;   // Penalize resting high-rest-count participants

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

        // Validate configuration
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
            $this->updateRestCounts($bestRound);
        }

        return $this->formatResult($plan);
    }

    /**
     * Generates several versions of the same round, applies local search,
     * and keeps the one with the lowest collision cost.
     *
     * @return array{tables: int[][], resting: int[]}|null
     */
    private function findBestPossibleRound(): ?array
    {
        $bestRound = null;
        $lowestCost = INF;

        // Adaptive attempts: harder problems get more tries
        $attempts = $this->computeAttemptCount();

        for ($i = 0; $i < $attempts; $i++) {
            $currentRound = $this->generateRoundAttempt();
            
            // Local search: try swapping participants between tables to improve cost
            $currentRound = $this->localSearch($currentRound);
            
            $currentCost = $this->calculateRoundCost($currentRound);

            if ($currentCost < $lowestCost) {
                $lowestCost = $currentCost;
                $bestRound = $currentRound;
            }

            if ($lowestCost === 0.0) {
                break;
            }
        }

        return $bestRound;
    }

    /**
     * Adaptive attempt count based on problem difficulty.
     */
    private function computeAttemptCount(): int
    {
        $pairs = $this->v * ($this->v - 1) / 2;
        $possiblePairsPerRound = $this->b * ($this->kMax * ($this->kMax - 1) / 2);
        $density = $possiblePairsPerRound / max(1, $pairs);

        if ($this->v > 200) return 12;
        if ($this->v > 100) return 25;
        if ($density > 0.5) return 30;  // Dense: easier, fewer attempts needed
        return 60;                       // Sparse: harder, more attempts needed
    }

    /**
     * Generates one round attempt using a stochastic best-fit heuristic
     * with balanced resting.
     *
     * @return array{tables: int[][], resting: int[]}
     */
    private function generateRoundAttempt(): array
    {
        $unassigned = range(0, $this->v - 1);
        $this->fisherYatesShuffle($unassigned);

        // Priority: participants who have met fewer unique people,
        // and among those, who have rested less often.
        $metCounts = [];
        for ($i = 0; $i < $this->v; $i++) {
            $met = 0;
            foreach ($this->history[$i] as $count) {
                if ($count > 0) $met++;
            }
            $metCounts[$i] = $met;
        }

        usort($unassigned, function (int $a, int $b) use ($metCounts) {
            $cmp = $metCounts[$a] <=> $metCounts[$b];
            if ($cmp !== 0) return $cmp;
            return $this->restCount[$a] <=> $this->restCount[$b];
        });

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
                
                // Prefer tables that already have people (reduces fragmentation)
                $occupancyBonus = count($tables[$t]) === 0 ? 0 : -$this->tableFillBonus;
                
                // Slight preference for tables where p knows fewer people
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
     * Local search: try swapping a participant with a resting participant
     * or between two tables to reduce total round cost.
     */
    private function localSearch(array $round): array
    {
        $tables = $round['tables'];
        $resting = $round['resting'];
        $improved = true;
        $maxIterations = 100;

        while ($improved && $maxIterations-- > 0) {
            $improved = false;
            $currentCost = $this->calculateRoundCost(['tables' => $tables, 'resting' => $resting]);

            // Try swapping resting participant with seated participant
            foreach ($resting as $rIdx => $r) {
                foreach ($tables as $tIdx => $table) {
                    foreach ($table as $seatIdx => $seated) {
                        // Skip if table would become empty or exceed size limits
                        if (count($table) <= 1) continue;

                        $newTables = $tables;
                        $newResting = $resting;

                        // Swap
                        $newTables[$tIdx][$seatIdx] = $r;
                        $newResting[$rIdx] = $seated;

                        $newCost = $this->calculateRoundCost([
                            'tables' => $newTables,
                            'resting' => $newResting
                        ]);

                        // Also consider rest balance in acceptance
                        $restDelta = ($this->restCount[$r] - $this->restCount[$seated]) * $this->restBalanceWeight * 0.01;
                        
                        if ($newCost + $restDelta < $currentCost) {
                            $tables = $newTables;
                            $resting = $newResting;
                            $currentCost = $newCost;
                            $improved = true;
                            break 3;
                        }
                    }
                }
            }

            // Try swapping between two tables
            if (!$improved) {
                for ($t1 = 0; $t1 < count($tables); $t1++) {
                    for ($t2 = $t1 + 1; $t2 < count($tables); $t2++) {
                        foreach ($tables[$t1] as $i1 => $p1) {
                            foreach ($tables[$t2] as $i2 => $p2) {
                                $newTables = $tables;
                                $newTables[$t1][$i1] = $p2;
                                $newTables[$t2][$i2] = $p1;

                                $newCost = $this->calculateRoundCost([
                                    'tables' => $newTables,
                                    'resting' => $resting
                                ]);

                                if ($newCost < $currentCost) {
                                    $tables = $newTables;
                                    $currentCost = $newCost;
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
     * Cost of adding participant $p to a table, based on interaction history.
     */
    private function calculateTargetTableScore(int $p, array $table): float
    {
        $score = 0.0;
        foreach ($table as $member) {
            $encounters = $this->history[$p][$member];
            if ($encounters > 0) {
                $score += pow($this->repeatPenaltyBase, $encounters);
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
                        $totalCost += pow($this->repeatPenaltyBase, $encounters);
                    }
                }
            }
        }

        // Rest penalty with balance consideration
        foreach ($round['resting'] as $r) {
            $totalCost += $this->restPenalty;
            // Additional penalty if this person has already rested a lot
            $totalCost += $this->restCount[$r] * $this->restBalanceWeight;
        }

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
     * @param array{tables: int[][], resting: int[]} $round
     */
    private function updateRestCounts(array $round): void
    {
        foreach ($round['resting'] as $r) {
            $this->restCount[$r]++;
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

            // Include resting participants in the round for completeness
            $restingParticipants = [];
            foreach ($round['resting'] as $idx) {
                $restingParticipants[] = new Participant($idx, $this->names[$idx]);
            }

            $rounds[] = new Round($roundNumber++, $assignments, $restingParticipants);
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
