import { TestBed } from '@angular/core/testing';

import { Pigmy } from './pigmy';

describe('Pigmy', () => {
  let service: Pigmy;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Pigmy);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
