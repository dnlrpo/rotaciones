<?php

namespace Rotaciones\Services;

class Validator
{
    private array $errors = [];

    public function required(mixed $value, string $field): static
    {
        if ($value === null || $value === '') {
            $this->errors[] = "$field is required";
        }
        return $this;
    }

    public function positiveInt(mixed $value, string $field): static
    {
        if (!is_int($value) && !(is_string($value) && ctype_digit($value))) {
            $this->errors[] = "$field must be a positive integer";
            return $this;
        }
        $val = (int)$value;
        if ($val < 1) {
            $this->errors[] = "$field must be a positive integer";
        }
        return $this;
    }

    public function range(mixed $value, string $field, int $min, int $max): static
    {
        $val = (int)$value;
        if ($val < $min || $val > $max) {
            $this->errors[] = "$field must be between $min and $max";
        }
        return $this;
    }

    public function capacity(int $participants, int $tables, int $seatsPerTable): static
    {
        $capacity = $tables * $seatsPerTable;
        if ($participants > $capacity) {
            $this->errors[] = "Los participantes ($participants) superan la capacidad total ($capacity = $tables mesas × $seatsPerTable asientos)";
        }
        return $this;
    }

    public function namesMatchCount(?array $names, int $expectedCount): static
    {
        if ($names !== null && count($names) > $expectedCount) {
            $this->errors[] = "participant_names count (" . count($names) . ") exceeds participants ($expectedCount)";
        }
        return $this;
    }

    public function oneOf(mixed $value, string $field, array $allowed): static
    {
        if (!in_array($value, $allowed, true)) {
            $this->errors[] = "$field must be one of: " . implode(', ', $allowed);
        }
        return $this;
    }

    /**
     * Ensures two totals match, reporting the discrepancy in Spanish.
     */
    public function sumMatches(int $actual, int $expected): static
    {
        if ($actual !== $expected) {
            $this->errors[] = "La suma de los grupos ($actual) no coincide con participants ($expected)";
        }
        return $this;
    }

    public function nonNegativeInt(mixed $value, string $field): static
    {
        if (!is_int($value) && !(is_string($value) && ctype_digit($value))) {
            $this->errors[] = "$field must be a non-negative integer";
            return $this;
        }
        if ((int)$value < 0) {
            $this->errors[] = "$field must be a non-negative integer";
        }
        return $this;
    }

    /**
     * Validates the two-group configuration: both groups must have at least one
     * member, their combined count must equal the declared participant total,
     * and names must be unique across both lists combined.
     */
    public function groupsValid(?array $group1, ?array $group2, int $participants, ?array $groupNames = null): static
    {
        $g1 = $group1 ?? [];
        $g2 = $group2 ?? [];

        if (count($g1) < 1) {
            $this->errors[] = 'El grupo 1 debe tener al menos un participante';
        }
        if (count($g2) < 1) {
            $this->errors[] = 'El grupo 2 debe tener al menos un participante';
        }

        $combined = count($g1) + count($g2);
        if ($combined !== $participants) {
            $this->errors[] = "La cantidad de participantes en los grupos ($combined) no coincide con participants ($participants)";
        }

        if ($groupNames !== null && count($groupNames) !== 2) {
            $this->errors[] = 'group_names debe contener exactamente 2 etiquetas';
        }

        if ($groupNames !== null) {
            foreach ($groupNames as $label) {
                if (mb_strlen(trim((string)$label)) > 20) {
                    $this->errors[] = 'Las etiquetas de group_names no pueden exceder 20 caracteres';
                }
            }
        }

        $seen = [];
        foreach (array_merge($g1, $g2) as $name) {
            $key = mb_strtolower(trim((string)$name));
            if ($key === '') {
                continue;
            }
            if (isset($seen[$key])) {
                $this->errors[] = "El nombre \"$name\" está duplicado entre los grupos";
            } else {
                $seen[$key] = true;
            }
        }

        return $this;
    }

    public function hasErrors(): bool
    {
        return !empty($this->errors);
    }

    public function getErrors(): array
    {
        return $this->errors;
    }

    public function getFirstError(): string
    {
        return $this->errors[0] ?? '';
    }
}
