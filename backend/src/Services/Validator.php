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
        if ($names !== null && count($names) !== $expectedCount) {
            $this->errors[] = "participant_names count (" . count($names) . ") does not match participants ($expectedCount)";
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
