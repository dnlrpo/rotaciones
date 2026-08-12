<?php

namespace Rotaciones\Models;

class RotationSchedule
{
    /** @param Round[] $rounds */
    public function __construct(
        public readonly array $rounds,
        public readonly array $pairingsSummary,
    ) {}

    public function toArray(): array
    {
        return [
            'schedule' => array_map(fn(Round $r) => $r->toArray(), $this->rounds),
            'pairings_summary' => $this->pairingsSummary,
        ];
    }
}
