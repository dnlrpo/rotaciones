import { TestBed, ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { RotationConfigFormComponent } from './rotation-config-form.component';
import { RotationService } from '../../services/rotation.service';
import { ApiService } from '../../services/api.service';

describe('RotationConfigFormComponent', () => {
  let fixture: ComponentFixture<RotationConfigFormComponent>;
  let apiMock: jasmine.SpyObj<ApiService>;

  beforeEach(async () => {
    apiMock = jasmine.createSpyObj('ApiService', ['calculateRounds', 'generateRotation']);
    apiMock.calculateRounds.and.returnValue(of({ rounds: 3, formula: 'x' }));

    await TestBed.configureTestingModule({
      imports: [RotationConfigFormComponent, NoopAnimationsModule],
      providers: [{ provide: ApiService, useValue: apiMock }],
    }).compileComponents();

    fixture = TestBed.createComponent(RotationConfigFormComponent);
  });

  it('renders without errors in the default mode (two-group mix)', () => {
    expect(() => fixture.detectChanges()).not.toThrow();
    expect(fixture.debugElement.query(By.css('.group-counts'))).not.toBeNull();
  });

  it('swaps the participants field for group counts when the mix mode is selected', () => {
    fixture.detectChanges();

    const service = TestBed.inject(RotationService);
    service.updateField('tables', 4);
    service.updateField('seatsPerTable', 4);
    component().onFieldChange('algorithm', 'two_group_mix');
    // The Material error "mat-form-field must contain a MatFormFieldControl"
    // throws here if any form-field is left without its input control.
    expect(() => fixture.detectChanges()).not.toThrow();

    expect(fixture.debugElement.query(By.css('.group-counts'))).not.toBeNull();
    const countInputs = fixture.debugElement.queryAll(By.css('.group-counts input'));
    expect(countInputs.length).toBe(2);
  });

  it('shows both name textareas and group label fields in the names step', () => {
    fixture.detectChanges();
    component().onFieldChange('algorithm', 'two_group_mix');
    fixture.detectChanges();

    const textareas = fixture.debugElement.queryAll(By.css('.names-field textarea'));
    expect(textareas.length).toBe(2);
    const labelInputs = fixture.debugElement.queryAll(By.css('input[placeholder="Hombres"]'));
    expect(labelInputs.length).toBe(1);
    const labelInputs2 = fixture.debugElement.queryAll(By.css('input[placeholder="Mujeres"]'));
    expect(labelInputs2.length).toBe(1);
  });

  function component(): RotationConfigFormComponent {
    return fixture.componentInstance;
  }
});
