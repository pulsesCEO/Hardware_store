import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MasterService } from '../../../services/master';
import { AuthService } from '../../../services/auth';
import { Router } from '@angular/router';

@Component({
  selector: 'app-suppliers',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './suppliers.html',
  styleUrl: './suppliers.css'
})
export class Suppliers implements OnInit {
  suppliers: any[] = [];
  searchTerm: string = '';

  currentPage: number = 1;
  pageSize: number = 10;
  Math = Math;

  constructor(
    private masterService: MasterService,
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadSuppliers();
  }

  loadSuppliers(): void {
    this.masterService.getAll<any>('suppliers').subscribe({
      next: (data) => {
        this.suppliers = data || [];
        this.currentPage = 1;
      },
      error: (err) => console.error('Error loading suppliers', err)
    });
  }

  // --- SEARCH FILTER ---
  get filteredSuppliers() {
    if (!this.searchTerm) return this.suppliers;
    const term = this.searchTerm.toLowerCase();
    return this.suppliers.filter(s =>
      (s.company_name || '').toLowerCase().includes(term) ||
      (s.contact_person || '').toLowerCase().includes(term) ||
      (s.mobile || '').includes(term) ||
      (s.gstin || '').toLowerCase().includes(term)
    );
  }

  onSearch() {
    this.currentPage = 1;
  }

  // --- SUMMARY METRICS ---
  get totalSuppliers() {
    return this.suppliers.length;
  }

  get suppliersWithDues() {
    return this.suppliers.filter(s => Number(s.outstanding_balance || 0) > 0).length;
  }

  get totalOutstanding() {
    return this.suppliers.reduce((sum, s) => sum + Number(s.outstanding_balance || 0), 0);
  }

  // --- PAGINATION ---
  get paginatedSuppliers() {
    const startIndex = (this.currentPage - 1) * this.pageSize;
    return this.filteredSuppliers.slice(startIndex, startIndex + this.pageSize);
  }

  get totalPages() {
    return Math.ceil(this.filteredSuppliers.length / this.pageSize);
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
  viewStatement(id: number) {
    this.router.navigate(['/statements'], { queryParams: { type: 'creditors', id } });
  }
}