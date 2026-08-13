import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

@Component({
  selector: 'app-participant-names-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>Editar nombres de participantes</h2>

    <mat-dialog-content class="dialog-content">
      <p class="hint">Cada participante permanece en las mismas mesas y rondas; solo cambia el nombre mostrado.</p>
      <div *ngFor="let canonicalIdx of order; trackBy: trackByIndex" class="name-row">
        <mat-form-field appearance="outline" class="name-field">
          <input
            matInput
            [(ngModel)]="names[canonicalIdx]"
            (ngModelChange)="revalidate()"
            aria-label="Nombre del participante"
            [attr.aria-invalid]="errors[canonicalIdx] !== null"
          />
          <mat-error *ngIf="errors[canonicalIdx]">{{ errors[canonicalIdx] }}</mat-error>
        </mat-form-field>
      </div>
    </mat-dialog-content>

    <mat-dialog-actions align="end">
      <button mat-button (click)="cancel()">Cancelar</button>
      <button mat-raised-button color="primary" [disabled]="!allValid" (click)="save()">
        Guardar nombres
      </button>
    </mat-dialog-actions>
  `,
  styles: [`
    .dialog-content { display: flex; flex-direction: column; gap: 0.5rem; max-height: 60vh; overflow-y: auto; }
    .hint { font-family: 'Montserrat', sans-serif; font-size: 0.875rem; color: #555; margin: 0 0 0.5rem; }
    .name-row { width: 100%; }
    .name-field { width: 100%; }
  `]
})
export class ParticipantNamesDialogComponent {
  names: string[];
  errors: (string | null)[] = [];
  order: number[] = [];

  constructor(
    public dialogRef: MatDialogRef<ParticipantNamesDialogComponent>,
    @Inject(MAT_DIALOG_DATA) data: string[],
  ) {
    this.names = [...data];
    this.order = this.sortOrder(this.names);
    this.revalidate();
  }

  trackByIndex(_: number, canonicalIdx: number): number {
    return canonicalIdx;
  }

  private sortOrder(names: string[]): number[] {
    return names
      .map((name, idx) => ({ idx, name }))
      .sort((a, b) => {
        const aNum = genericNumber(a.name);
        const bNum = genericNumber(b.name);
        const aGeneric = aNum !== null ? 1 : 0;
        const bGeneric = bNum !== null ? 1 : 0;
        if (aGeneric !== bGeneric) return aGeneric - bGeneric;
        if (aNum !== null && bNum !== null) return aNum - bNum;
        const byName = a.name.localeCompare(b.name);
        return byName !== 0 ? byName : a.idx - b.idx;
      })
      .map(e => e.idx);
  }

  get allValid(): boolean {
    return this.errors.every(e => e === null);
  }

  revalidate(): void {
    const trimmed = this.names.map(n => n.trim());
    this.errors = this.names.map((_, i) => {
      if (trimmed[i].length === 0) return 'El nombre no puede estar vacío';
      if (trimmed[i].length > 60) return 'El nombre no puede exceder 60 caracteres';
      return null;
    });

    const seen = new Map<string, number>();
    trimmed.forEach((name, i) => {
      if (name.length === 0) return;
      const key = name.toLowerCase();
      if (seen.has(key)) {
        this.errors[i] = `El nombre "${name}" está duplicado`;
        this.errors[seen.get(key)!] = `El nombre "${name}" está duplicado`;
      } else {
        seen.set(key, i);
      }
    });
  }

  save(): void {
    this.dialogRef.close(this.names.map(n => n.trim()));
  }

  cancel(): void {
    this.dialogRef.close();
  }
}

function genericNumber(name: string): number | null {
  const match = /^participante\s+(\d+)$/i.exec(name.trim());
  return match ? parseInt(match[1], 10) : null;
}