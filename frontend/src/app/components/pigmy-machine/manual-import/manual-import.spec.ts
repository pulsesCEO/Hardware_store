import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ManualImport } from './manual-import';

describe('ManualImport', () => {
  let component: ManualImport;
  let fixture: ComponentFixture<ManualImport>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ManualImport]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ManualImport);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
