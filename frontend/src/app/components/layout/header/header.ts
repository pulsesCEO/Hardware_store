import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../../services/auth';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './header.html',
  styleUrl: './header.css'
})
export class Header implements OnInit {
  today = new Date();
  userName: string = '';

  // 👇 NEW: Day status variables
  isDayOpen = false;
  businessDate: string | null = null;
  isLoadingDayStatus = true;

  constructor(
    private authService: AuthService,
    private router: Router,
    private http: HttpClient // 👈 NEW
  ) {
    const user = this.authService.getUser();
    if (user) {
      this.userName = user.name;
    }
  }

  ngOnInit(): void {
    this.loadDayStatus();
  }

  // 👇 NEW: Fetch current day status for the badge
  loadDayStatus(): void {
    this.http.get<any>('http://localhost:5000/api/day/status').subscribe({
      next: (res) => {
        this.isDayOpen = res.is_open || false;
        this.businessDate = res.business_date || null;
        this.isLoadingDayStatus = false;
      },
      error: () => {
        this.isLoadingDayStatus = false;
      }
    });
  }

  logout() {
    if (confirm('Are you sure you want to log out?')) {
      this.authService.logout();
      this.router.navigate(['/login']);
    }
  }
}