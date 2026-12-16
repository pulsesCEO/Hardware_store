import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DayManagement } from './day-management';

describe('DayManagement', () => {
  let component: DayManagement;
  let fixture: ComponentFixture<DayManagement>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DayManagement]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DayManagement);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
