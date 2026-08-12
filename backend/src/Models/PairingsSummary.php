<?php

namespace Rotaciones\Models;

class PairingsSummary
{
    public function __construct(
        public readonly int $totalPossiblePairs,
        public readonly int $achievedUniquePairs,
        public readonly float $coveragePercent,
    ) {}

    public function toArray(): array
    {
        return [
            'total_possible_pairs' => $this->totalPossiblePairs,
            'achieved_unique_pairs' => $this->achievedUniquePairs,
            'coverage_percent' => $this->coveragePercent,
        ];
    }
}
