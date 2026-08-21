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
        public readonly string $algorithm = 'round_robin',
        public readonly ?int $seed = null,
        public readonly ?array $group1Names = null,
        public readonly ?array $group2Names = null,
        public readonly ?array $groupNames = null,
    ) {}

    public function totalCapacity(): int
    {
        return $this->tables * $this->seatsPerTable;
    }

    public function groupCount(): int
    {
        return ($this->group1Names !== null ? count($this->group1Names) : 0)
            + ($this->group2Names !== null ? count($this->group2Names) : 0);
    }

    public function toArray(): array
    {
        return [
            'tables' => $this->tables,
            'seats_per_table' => $this->seatsPerTable,
            'participants' => $this->participants,
            'rounds' => $this->rounds,
            'participant_names' => $this->participantNames,
            'algorithm' => $this->algorithm,
            'seed' => $this->seed,
            'group1_names' => $this->group1Names,
            'group2_names' => $this->group2Names,
            'group_names' => $this->groupNames,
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
            algorithm: (string)($data['algorithm'] ?? 'round_robin'),
            seed: $data['seed'] !== null ? (int)$data['seed'] : null,
            group1Names: isset($data['group1_names']) && is_array($data['group1_names'])
                ? array_values($data['group1_names'])
                : null,
            group2Names: isset($data['group2_names']) && is_array($data['group2_names'])
                ? array_values($data['group2_names'])
                : null,
            groupNames: isset($data['group_names']) && is_array($data['group_names'])
                ? array_values($data['group_names'])
                : null,
        );
    }
}
