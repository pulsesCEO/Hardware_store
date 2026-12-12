import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DailyScroll } from './daily-scroll';

describe('DailyScroll', () => {
  let component: DailyScroll;
  let fixture: ComponentFixture<DailyScroll>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DailyScroll]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DailyScroll);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
