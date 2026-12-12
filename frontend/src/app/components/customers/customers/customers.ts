import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { MasterService } from '../../../services/master';

@Component({
  selector: 'app-customers',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './customers.html',
  styleUrl: './customers.css'
})
export class Customers implements OnInit {
  customers: any[] = [];
  searchTerm: string = '';
  
  // Pagination variables
  currentPage: number = 1;
  pageSize: number = 10;
  Math = Math; // Needed for the template pagination math

  constructor(
    private masterService: MasterService, 
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadCustomers();
  }

  loadCustomers(): void {
    // Fetches from the same API endpoint used by Customer Master
    this.masterService.getAll<any>('customers').subscribe({
      next: (data) => {
        this.customers = data;
        this.currentPage = 1;
      },
      error: (err) => console.error('Error loading customers', err)
    });
  }

  // --- SEARCH FILTER ---
  get filteredCustomers() {
    if (!this.searchTerm) return this.customers;
    const term = this.searchTerm.toLowerCase();
    return this.customers.filter(c => 
      c.name.toLowerCase().includes(term) || 
      (c.mobile && c.mobile.includes(term)) ||
      (c.gstin && c.gstin.toLowerCase().includes(term))
    );
  }

  onSearch() {
    this.currentPage = 1;
  }

  // --- SUMMARY METRICS ---
  get totalCustomers() { return this.customers.length; }
  get totalCreditLimit() { return this.customers.reduce((sum, c) => sum + Number(c.credit_limit || 0), 0); }
  get totalOutstanding() { return this.customers.reduce((sum, c) => sum + Number(c.outstanding_balance || 0), 0); }

  // --- PAGINATION ---
  get paginatedCustomers() {
    const startIndex = (this.currentPage - 1) * this.pageSize;
    return this.filteredCustomers.slice(startIndex, startIndex + this.pageSize);
  }

  get totalPages() {
    return Math.ceil(this.filteredCustomers.length / this.pageSize);
  }

  get pages() {
    return Array(this.totalPages).fill(0).map((x, i) => i + 1);
  }

  nextPage() {
    if (this.currentPage < this.totalPages) this.currentPage++;
  }

  prevPage() {
    if (this.currentPage > 1) this.currentPage--;
  }

  setPage(page: number) {
    this.currentPage = page;
  }

  // --- NAVIGATION ---
  // Only navigation to view statement, no Add/Edit buttons
  viewStatement(id: number) {
    this.router.navigate(['/statements'], { queryParams: { type: 'debtors', id: id } });
  }
}