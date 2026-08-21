<?php

namespace Rotaciones\Models;

class PairingsSummary
{
    public function __construct(
        public readonly int $totalPossiblePairs,
        public readonly int $achievedUniquePairs,
        public readonly float $coveragePercent,
        public readonly ?int $totalCrossGroupPairs = null,
        public readonly ?int $achievedCrossGroupPairs = null,
        public readonly ?float $crossGroupCoveragePercent = null,
        public readonly ?int $achievedSameGroupPairs = null,
    ) {}

    public function toArray(): array
    {
        $data = [
            'total_possible_pairs' => $this->totalPossiblePairs,
            'achieved_unique_pairs' => $this->achievedUniquePairs,
            'coverage_percent' => $this->coveragePercent,
        ];

        if ($this->totalCrossGroupPairs !== null) {
            $data['total_cross_group_pairs'] = $this->totalCrossGroupPairs;
            $data['achieved_cross_group_pairs'] = $this->achievedCrossGroupPairs;
            $data['cross_group_coverage_percent'] = $this->crossGroupCoveragePercent;
            $data['achieved_same_group_pairs'] = $this->achievedSameGroupPairs;
        }

        return $data;
    }
}
