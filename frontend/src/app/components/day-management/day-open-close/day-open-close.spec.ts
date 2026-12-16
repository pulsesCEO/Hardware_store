import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DayOpenClose } from './day-open-close';

describe('DayOpenClose', () => {
  let component: DayOpenClose;
  let fixture: ComponentFixture<DayOpenClose>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DayOpenClose]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DayOpenClose);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
