<?php

namespace Rotaciones\Models;

class EventConfiguration
{
    public function __construct(
        public readonly int $tables,
        public readonly int $seatsPerTable,
        public readonly int $participants,
        public readonly int $rounds,
        public readonly ?array $participantNames = null,
    ) {}

    public function totalCapacity(): int
    {
        return $this->tables * $this->seatsPerTable;
    }

    public function toArray(): array
    {
        return [
            'tables' => $this->tables,
            'seats_per_table' => $this->seatsPerTable,
            'participants' => $this->participants,
            'rounds' => $this->rounds,
            'participant_names' => $this->participantNames,
        ];
    }

    public static function fromArray(array $data): self
    {
        return new self(
            tables: (int)($data['tables'] ?? 0),
            seatsPerTable: (int)($data['seats_per_table'] ?? 0),
            participants: (int)($data['participants'] ?? 0),
            rounds: (int)($data['rounds'] ?? 0),
            participantNames: $data['participant_names'] !== null
                ? array_values($data['participant_names'])
                : null,
        );
    }
}
