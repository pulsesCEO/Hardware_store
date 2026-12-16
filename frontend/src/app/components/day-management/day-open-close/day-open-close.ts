import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
// In day-open-close.ts, change to:
import { DayService } from '../../../services/day';
import { AuthService } from '../../../services/auth';

@Component({
  selector: 'app-day-open-close',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './day-open-close.html',
  styleUrl: './day-open-close.css'
})
export class DayOpenClose implements OnInit {
  isOpen = false;
  businessDate: string | null = null;
  selectedDate = new Date().toISOString().split('T')[0];
  isLoading = false;
  message = '';
  isError = false; 
  dateCheckMessage = '';
dateCheckIsBlocked = false;

  constructor(private dayService: DayService, private authService: AuthService) {}

  ngOnInit(): void {
    this.loadStatus();
     this.onDateChange(); 
  }

  loadStatus(): void {
    this.isLoading = true;
    this.dayService.getStatus().subscribe({
      next: (res) => {
        this.isOpen = res.is_open;
        this.businessDate = res.business_date;
        this.isLoading = false;
      },
      error: () => { this.isLoading = false; }
    });
  }

  openDay(): void {
    const user = this.authService.getUser();
    this.isLoading = true;
    this.dayService.openDay({
      user_id: Number(user?.id),
      business_date: this.selectedDate
    }).subscribe({
      next: (res) => {
        this.isOpen = true;
        this.businessDate = this.selectedDate;
        this.isLoading = false;
        this.showMessage(res.message || 'Day opened!', false);
      },
      error: (err) => {
        this.isLoading = false;
        this.showMessage(err?.error?.message || 'Failed to open day', true);
      }
    });
  }

  closeDay(): void {
    if (!confirm('Are you sure? All operations will be blocked until the day is reopened.')) return;
    const user = this.authService.getUser();
    this.isLoading = true;
    this.dayService.closeDay({ user_id: Number(user?.id) }).subscribe({
      next: (res) => {
        this.isOpen = false;
        this.isLoading = false;
        this.showMessage(res.message || 'Day closed!', false);
      },
      error: (err) => {
        this.isLoading = false;
        this.showMessage(err?.error?.message || 'Failed to close day', true);
      }
    });
  }

  private showMessage(msg: string, isErr: boolean): void {
    this.message = msg;
    this.isError = isErr;
    setTimeout(() => this.message = '', 4000);
  } 

onDateChange(): void {
  if (!this.selectedDate) {
    this.dateCheckMessage = '';
    this.dateCheckIsBlocked = false;
    return;
  }
  this.dayService.checkDate(this.selectedDate).subscribe({
    next: (res: any) => {
      if (res.isHoliday) {
        this.dateCheckIsBlocked = true;
        this.dateCheckMessage = `Cannot open on ${this.selectedDate}: ${res.reason}`;
      } else {
        this.dateCheckIsBlocked = false;
        this.dateCheckMessage = '';
      }
    },
    error: () => {
      this.dateCheckIsBlocked = false;
      this.dateCheckMessage = '';
    }
  });
}

}