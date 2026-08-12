/**
 * Algoritmo de Rotación de Mesas de Alta Calidad
 * Optimizado para minimizar repeticiones y balancear el networking global.
 */

export class FlexibleTableAlgorithm {
    constructor(participants, numTables, maxSeats) {
        this.originalParticipants = participants;
        this.participants = [...participants];
        this.v = participants.length;
        this.b = numTables;
        this.k_max = maxSeats;

        // Matriz de interacciones: historia[i][j] = cuántas veces i se ha sentado con j
        this.history = Array.from({ length: this.v }, () => new Int8Array(this.v).fill(0));
    }

    generateRounds(requestedRounds = 5) {
        const plan = [];

        for (let r = 0; r < requestedRounds; r++) {
            const bestRound = this.findBestPossibleRound();
            if (!bestRound) break;

            plan.push(bestRound);
            this.updateHistory(bestRound);
        }

        return this.formatResult(plan);
    }

    /**
     * Intenta generar varias versiones de la misma ronda y se queda con la que
     * tenga menos colisiones y mejor balance.
     */
    findBestPossibleRound() {
        let bestRound = null;
        let lowestCost = Infinity;

        const attempts = this.v > 30 ? 20 : 50; // Menos intentos para grupos muy grandes por performance

        for (let i = 0; i < attempts; i++) {
            const currentRound = this.generateRoundAttempt();
            const currentCost = this.calculateRoundCost(currentRound);

            if (currentCost < lowestCost) {
                lowestCost = currentCost;
                bestRound = currentRound;
            }

            // Si encontramos una ronda perfecta (cero repeticiones nuevas), nos la quedamos
            if (currentCost === 0) break;
        }

        return bestRound;
    }

    /**
     * Genera un intento de ronda usando una heurística de "mejor ajuste estocástico".
     */
    generateRoundAttempt() {
        const unassigned = Array.from({ length: this.v }, (_, i) => i);
        // Aleatoriedad controlada para que cada intento explore caminos diferentes
        this.shuffle(unassigned);

        // Priorizar sentar primero a quienes tienen porcentajes de networking más bajos
        // para darles más oportunidades de conocer gente nueva.
        unassigned.sort((a, b) => {
            const metA = this.history[a].filter(count => count > 0).length;
            const metB = this.history[b].filter(count => count > 0).length;
            return metA - metB;
        });

        const tables = Array.from({ length: this.b }, () => []);
        const resting = [];
        const maxCapacity = this.b * this.k_max;

        for (const p of unassigned) {
            if (this.getTotalSeated(tables) >= maxCapacity) {
                resting.push(p);
                continue;
            }

            let bestTableIdx = -1;
            let minScore = Infinity;

            // Buscamos la mesa que genere el menor "ruido" de colisiones
            for (let t = 0; t < this.b; t++) {
                if (tables[t].length >= this.k_max) continue;

                const score = this.calculateTargetTableScore(p, tables[t]);

                // Criterio secundario: favorecer mesas que ya tienen gente pero no están llenas
                // para evitar dispersar demasiado a la gente si hay poca capacidad.
                const occupancyBonus = (tables[t].length === 0) ? 0.1 : 0;
                const totalScore = score + occupancyBonus;

                if (totalScore < minScore) {
                    minScore = totalScore;
                    bestTableIdx = t;
                }
            }

            if (bestTableIdx !== -1) {
                tables[bestTableIdx].push(p);
            } else {
                resting.push(p);
            }
        }

        return {
            tables: tables.filter(t => t.length > 0),
            resting
        };
    }

    /**
     * Calcula el costo de añadir a una persona a una mesa basado en la historia.
     */
    calculateTargetTableScore(p, table) {
        let score = 0;
        for (const member of table) {
            const encounters = this.history[p][member];
            if (encounters > 0) {
                // Penalización exponencial por repeticiones
                score += Math.pow(10, encounters);
            }
        }
        return score;
    }

    /**
     * Calcula el costo total de una ronda para comparar intentos.
     */
    calculateRoundCost(round) {
        let totalCost = 0;
        for (const table of round.tables) {
            for (let i = 0; i < table.length; i++) {
                for (let j = i + 1; j < table.length; j++) {
                    const encounters = this.history[table[i]][table[j]];
                    if (encounters > 0) {
                        totalCost += Math.pow(10, encounters);
                    }
                }
            }
        }
        // Penalizar también si dejamos a gente fuera pudiendo sentarla
        totalCost += (round.resting.length * 100);
        return totalCost;
    }

    updateHistory(round) {
        for (const table of round.tables) {
            for (let i = 0; i < table.length; i++) {
                for (let j = i + 1; j < table.length; j++) {
                    this.history[table[i]][table[j]]++;
                    this.history[table[j]][table[i]]++;
                }
            }
        }
    }

    getTotalSeated(tables) {
        return tables.reduce((sum, t) => sum + t.length, 0);
    }

    shuffle(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
    }

    formatResult(plan) {
        const formattedPlan = plan.map(round => ({
            tables: round.tables.map(table => table.map(idx => this.participants[idx])),
            resting: round.resting.map(idx => this.participants[idx])
        }));

        const participantStats = Array.from({ length: this.v }, (_, i) => {
            let count = 0;
            for (let j = 0; j < this.v; j++) {
                if (this.history[i][j] > 0) count++;
            }
            return count;
        });

        let uniqueInteractions = 0;
        for (let i = 0; i < this.v; i++) {
            for (let j = i + 1; j < this.v; j++) {
                if (this.history[i][j] > 0) uniqueInteractions++;
            }
        }

        const maxPossiblePairs = (this.v * (this.v - 1)) / 2;

        // Calcular balance
        const minInteractions = Math.min(...participantStats);
        const maxInteractions = Math.max(...participantStats);
        const avgInteractions = participantStats.reduce((a, b) => a + b, 0) / this.v;
        const balance = avgInteractions === 0 ? 100 : Math.round((minInteractions / avgInteractions) * 100);

        return {
            plan: formattedPlan,
            totalRounds: plan.length,
            interactions: uniqueInteractions,
            maxPossiblePairs,
            balance: {
                pct: balance,
                min: minInteractions,
                max: maxInteractions,
                avg: avgInteractions.toFixed(1)
            },
            b: this.b,
            k_max: this.k_max,
            v: this.v
        };
    }
}
