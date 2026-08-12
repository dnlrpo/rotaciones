<?php

namespace Rotaciones\Models;

class Round
{
    /** @param TableAssignment[] $assignments */
    public function __construct(
        public readonly int $roundNumber,
        public readonly array $assignments,
    ) {}

    public function toArray(): array
    {
        return [
            'round' => $this->roundNumber,
            'assignments' => array_map(fn(TableAssignment $a) => $a->toArray(), $this->assignments),
        ];
    }
}
