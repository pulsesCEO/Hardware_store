import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HolidayService } from '../../../services/holiday';
import { AuthService } from '../../../services/auth';

@Component({
  selector: 'app-holiday-master',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './holiday-master.html',
  styleUrl: './holiday-master.css'
})
export class HolidayMaster implements OnInit {
  // ---------------- Holidays ----------------
  holidays: any[] = [];
  newHoliday = { date: '', description: '' };
  isLoadingHolidays = false;
  isSavingHoliday = false;
  holidayMessage = '';
  holidayIsError = false;

  // ---------------- Weekly Off ----------------
  weeklyOffs: any[] = [];
  newWeeklyOff = { day_of_week: 0, description: '' };
  isLoadingOffs = false;
  isSavingOff = false;
  offMessage = '';
  offIsError = false;

  // 7 weekday names + "No Holiday" at index 7
dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'No Holiday'];

  // 👇 ADD THIS ONE LINE 
   activeTab: 'holidays' | 'weekly' = 'holidays';

  constructor(private holidayService: HolidayService, private authService: AuthService) {}

  ngOnInit(): void {
    this.loadHolidays();
    this.loadWeeklyOffs();
  }

  // ====================================================
  // HOLIDAYS
  // ====================================================
  loadHolidays(): void {
    this.isLoadingHolidays = true;
    this.holidayService.getHolidays().subscribe({
      next: (res) => {
        this.holidays = res.data || [];
        this.isLoadingHolidays = false;
      },
      error: () => { this.isLoadingHolidays = false; }
    });
  }

  addHoliday(): void {
    if (!this.newHoliday.date || !this.newHoliday.description) {
      this.showHolidayMsg('Date and description are required.', true);
      return;
    }

    const user = this.authService.getUser();
    this.isSavingHoliday = true;

    this.holidayService.addHoliday({
      date: this.newHoliday.date,
      description: this.newHoliday.description,
      user_id: Number(user?.id) || 0
    }).subscribe({
      next: (res) => {
        this.isSavingHoliday = false;
        this.newHoliday = { date: '', description: '' };
        this.showHolidayMsg(res.message || 'Holiday added.', false);
        this.loadHolidays();
      },
      error: (err) => {
        this.isSavingHoliday = false;
        this.showHolidayMsg(err?.error?.message || err?.error?.error || 'Failed to add holiday.', true);
      }
    });
  }

  deleteHoliday(id: number): void {
    if (!confirm('Delete this holiday?')) return;
    this.holidayService.deleteHoliday(id).subscribe({
      next: () => { this.showHolidayMsg('Holiday removed.', false); this.loadHolidays(); },
      error: (err) => this.showHolidayMsg(err?.error?.message || 'Failed to delete.', true)
    });
  }

  private showHolidayMsg(msg: string, isErr: boolean): void {
    this.holidayMessage = msg;
    this.holidayIsError = isErr;
    setTimeout(() => this.holidayMessage = '', 4000);
  }

  // ====================================================
  // WEEKLY OFF
  // ====================================================
  loadWeeklyOffs(): void {
    this.isLoadingOffs = true;
    this.holidayService.getWeeklyOffs().subscribe({
      next: (res) => {
        this.weeklyOffs = res.data || [];
        this.isLoadingOffs = false;
      },
      error: () => { this.isLoadingOffs = false; }
    });
  }

addWeeklyOff(): void {
  if (this.newWeeklyOff.day_of_week === null || this.newWeeklyOff.day_of_week === undefined) {
    this.showOffMsg('Please select a day.', true);
    return;
  }

  // 👇 If user picked "No Holiday", remove any existing weekly offs and stop
  if (Number(this.newWeeklyOff.day_of_week) === 7) {
    if (this.weeklyOffs.length === 0) {
      this.showOffMsg('No weekly offs to remove — the shop is already open every day.', false);
      return;
    }
    if (!confirm('This will remove all weekly offs and keep the shop open every day. Continue?')) {
      return;
    }
    // Delete all existing weekly offs one by one
    const ids = this.weeklyOffs.map(w => w.id);
    let removed = 0;
    ids.forEach(id => {
      this.holidayService.deleteWeeklyOff(id).subscribe({
        next: () => {
          removed++;
          if (removed === ids.length) {
            this.showOffMsg('All weekly offs removed — shop now open every day.', false);
            this.loadWeeklyOffs();
          }
        }
      });
    });
    return;
  }

  // Normal weekday selection
  const user = this.authService.getUser();
  this.isSavingOff = true;

  this.holidayService.addWeeklyOff({
    day_of_week: Number(this.newWeeklyOff.day_of_week),
    description: this.newWeeklyOff.description || this.dayNames[this.newWeeklyOff.day_of_week],
    user_id: Number(user?.id) || 0
  }).subscribe({
    next: (res) => {
      this.isSavingOff = false;
      this.newWeeklyOff = { day_of_week: 0, description: '' };
      this.showOffMsg(res.message || 'Weekly off added.', false);
      this.loadWeeklyOffs();
    },
    error: (err) => {
      this.isSavingOff = false;
      this.showOffMsg(err?.error?.message || err?.error?.error || 'Failed to add weekly off.', true);
    }
  });
}

  deleteWeeklyOff(id: number): void {
    if (!confirm('Remove this weekly off?')) return;
    this.holidayService.deleteWeeklyOff(id).subscribe({
      next: () => { this.showOffMsg('Weekly off removed.', false); this.loadWeeklyOffs(); },
      error: (err) => this.showOffMsg(err?.error?.message || 'Failed to delete.', true)
    });
  }

  private showOffMsg(msg: string, isErr: boolean): void {
    this.offMessage = msg;
    this.offIsError = isErr;
    setTimeout(() => this.offMessage = '', 4000);
  }
}