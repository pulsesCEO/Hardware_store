import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface DayStatus {
  success: boolean;
  is_open: boolean;
  business_date: string | null;
}

@Injectable({ providedIn: 'root' })
export class DayService {
  private base = 'http://localhost:5000/api/day';

  constructor(private http: HttpClient) {}

  getStatus(): Observable<DayStatus> {
    return this.http.get<DayStatus>(`${this.base}/status`);
  }

  openDay(payload: { user_id: number; business_date: string }): Observable<any> {
    return this.http.post(`${this.base}/open`, payload);
  }

  closeDay(payload: { user_id: number }): Observable<any> {
    return this.http.post(`${this.base}/close`, payload);
  } 

  checkDate(date: string): Observable<any> {
  return this.http.get<any>(`${this.base}/check-date/${date}`);
}
}