<?php

namespace Rotaciones\Models;

class TableAssignment
{
    /** @param Participant[] $participants */
    public function __construct(
        public readonly int $tableNumber,
        public readonly array $participants,
    ) {}

    public function toArray(): array
    {
        return [
            'table' => $this->tableNumber,
            'participants' => array_map(fn(Participant $p) => $p->name, $this->participants),
        ];
    }
}
