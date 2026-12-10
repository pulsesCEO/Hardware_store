import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AgentLedger } from './agent-ledger';

describe('AgentLedger', () => {
  let component: AgentLedger;
  let fixture: ComponentFixture<AgentLedger>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AgentLedger]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AgentLedger);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
