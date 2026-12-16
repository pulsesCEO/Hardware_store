import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class HolidayService {
  private base = 'http://localhost:5000/api/day';

  constructor(private http: HttpClient) {}

  // Holidays
  getHolidays(): Observable<any> {
    return this.http.get<any>(`${this.base}/holidays`);
  }

  addHoliday(payload: { date: string; description: string; user_id: number }): Observable<any> {
    return this.http.post<any>(`${this.base}/holidays`, payload);
  }

  deleteHoliday(id: number): Observable<any> {
    return this.http.delete<any>(`${this.base}/holidays/${id}`);
  }

  // Weekly Off
  getWeeklyOffs(): Observable<any> {
    return this.http.get<any>(`${this.base}/weekly-off`);
  }

  addWeeklyOff(payload: { day_of_week: number; description: string; user_id: number }): Observable<any> {
    return this.http.post<any>(`${this.base}/weekly-off`, payload);
  }

  deleteWeeklyOff(id: number): Observable<any> {
    return this.http.delete<any>(`${this.base}/weekly-off/${id}`);
  }
}