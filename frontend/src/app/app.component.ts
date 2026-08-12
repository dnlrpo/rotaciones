import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RotationConfigFormComponent } from './components/rotation-config-form/rotation-config-form.component';
import { RotationProjectionComponent } from './components/rotation-projection/rotation-projection.component';
import { ProjectionService } from './services/projection.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RotationConfigFormComponent, RotationProjectionComponent],
  template: `
    <app-rotation-config-form></app-rotation-config-form>
    <app-rotation-projection *ngIf="projection.state().isActive"></app-rotation-projection>
  `
})
export class AppComponent {
  title = 'Ampliando el círculo';

  constructor(public projection: ProjectionService) {}
}