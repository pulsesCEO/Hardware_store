import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-day-management',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './day-management.html',
  styleUrl: './day-management.css'
})
export class DayManagement {}