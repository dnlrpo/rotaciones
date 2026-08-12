import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTableModule } from '@angular/material/table';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RotationService } from '../../services/rotation.service';
import { ProjectionService } from '../../services/projection.service';

@Component({
  selector: 'app-rotation-schedule',
  standalone: true,
  imports: [CommonModule, MatTableModule, MatCardModule, MatButtonModule, MatIconModule],
  template: `
    <div class="schedule-wrapper">
      <h2 class="schedule-title">Programación de rotaciones</h2>

      <div class="pairings-card">
        <mat-card>
          <mat-card-content>
            <p class="pairings-text">
              <strong>{{ schedule()?.pairings_summary?.achieved_unique_pairs ?? 0 }}</strong>
              de
              <strong>{{ schedule()?.pairings_summary?.total_possible_pairs ?? 0 }}</strong>
              pares únicos logrados
              ({{ schedule()?.pairings_summary?.coverage_percent ?? 0 }}%)
            </p>
          </mat-card-content>
        </mat-card>
      </div>

      <div class="round-navigation">
        <button mat-icon-button (click)="prevRound()" [disabled]="currentRound() <= 0">
          <mat-icon>chevron_left</mat-icon>
        </button>
        <span class="round-label">Ronda {{ currentRound() + 1 }} de {{ totalRounds() }}</span>
        <button mat-icon-button (click)="nextRound()" [disabled]="currentRound() >= totalRounds() - 1">
          <mat-icon>chevron_right</mat-icon>
        </button>
      </div>

      <div class="project-launch">
        <button mat-raised-button color="primary" (click)="launchProjection()"
                [disabled]="!projection.canLaunch() || projection.state().isActive">
          <mat-icon>slideshow</mat-icon> Proyectar
        </button>
      </div>

      <!-- Desktop: MatTable -->
      <div class="desktop-table">
        <table mat-table [dataSource]="currentAssignments()" class="schedule-table">
          <ng-container matColumnDef="table">
            <th mat-header-cell *matHeaderCellDef>Mesa</th>
            <td mat-cell *matCellDef="let a">Mesa {{ a.table }}</td>
          </ng-container>
          <ng-container matColumnDef="participants">
            <th mat-header-cell *matHeaderCellDef>Participantes</th>
            <td mat-cell *matCellDef="let a">{{ a.participants.join(', ') }}</td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
          <tr mat-row *matRowDef="let row; columns: displayedColumns;"></tr>
        </table>
      </div>

      <!-- Mobile: stacked MatCards -->
      <div class="mobile-cards">
        <mat-card *ngFor="let a of currentAssignments()" class="assignment-card">
          <mat-card-header>
            <mat-card-title>Mesa {{ a.table }}</mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <p>{{ a.participants.join(', ') }}</p>
          </mat-card-content>
        </mat-card>
      </div>
    </div>
  `,
  styles: [`
    .schedule-wrapper { max-width: 800px; margin: 0 auto; }
    .schedule-title { font-family: 'Courgette', cursive; color: #a10229; font-size: 1.5rem; text-align: center; }
    .pairings-card { margin-bottom: 1rem; }
    .pairings-text { font-family: 'Montserrat', sans-serif; font-size: 1rem; text-align: center; }
    .round-navigation { display: flex; align-items: center; justify-content: center; gap: 1rem; margin: 1rem 0; }
    .round-label { font-family: 'Montserrat', sans-serif; font-weight: 600; font-size: 1.125rem; }
    .project-launch { display: flex; justify-content: center; margin-bottom: 1rem; }
    .desktop-table { display: block; }
    .schedule-table { width: 100%; }
    .mobile-cards { display: none; }
    .assignment-card { margin-bottom: 0.75rem; border-radius: 1rem !important; box-shadow: 0 2px 8px rgba(196, 39, 62, 0.08) !important; }
    .assignment-card mat-card-title { font-family: 'Montserrat', sans-serif; color: #00696d; }
    .assignment-card mat-card-content p { font-family: 'Montserrat', sans-serif; }
    @media (max-width: 1023px) {
      .desktop-table { display: none; }
      .mobile-cards { display: block; }
    }
  `]
})
export class RotationScheduleComponent {
  currentRoundIndex = signal(0);
  displayedColumns = ['table', 'participants'];

  constructor(public rotation: RotationService, public projection: ProjectionService) {}

  schedule = computed(() => this.rotation.scheduleData());
  totalRounds = computed(() => this.schedule()?.schedule?.length ?? 0);
  currentRound = () => this.currentRoundIndex();

  currentAssignments = computed(() => {
    const s = this.schedule();
    if (!s?.schedule?.length) return [];
    const round = s.schedule[this.currentRoundIndex()];
    return round?.assignments ?? [];
  });

  nextRound(): void {
    if (this.currentRoundIndex() < this.totalRounds() - 1) {
      this.currentRoundIndex.update(i => i + 1);
    }
  }

  prevRound(): void {
    if (this.currentRoundIndex() > 0) {
      this.currentRoundIndex.update(i => i - 1);
    }
  }

  launchProjection(): void {
    if (!this.projection.canLaunch() || this.projection.state().isActive) return;
    void this.projection.launch(null, this.currentRoundIndex());
  }
}
