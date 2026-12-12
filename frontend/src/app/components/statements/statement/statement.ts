import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { MasterService } from '../../../services/master';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-statement',
  standalone: true,
  imports: [FormsModule, CommonModule],
  templateUrl: './statement.html',
  styleUrl: './statement.css'
})
export class Statement implements OnInit {
  currentTab: string = 'debtors'; // 'debtors' or 'creditors'
  
  customers: any[] = [];
  suppliers: any[] = [];
  selectedId: number | null = null;
  selectedName: string = '';
  
  searchAccount: string = '';
  isDropdownOpen: boolean = false; // 👈 Controls the dropdown visibility
  
  fromDate: string = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
  toDate: string = new Date().toISOString().split('T')[0];

  statementData: any = { totalDebit: 0, totalCredit: 0, grandTotal: 0, transactions: [] };

  constructor(
    private http: HttpClient, 
    private masterService: MasterService,
    private route: ActivatedRoute
  ) {}

  ngOnInit() {
    this.masterService.getAll<any>('customers').subscribe(data => this.customers = data);
    this.masterService.getAll<any>('suppliers').subscribe(data => this.suppliers = data);

    this.route.queryParams.subscribe(params => {
      const type = params['type'];
      const id = params['id'];

      if (type && id) {
        this.currentTab = type;
        this.selectedId = Number(id);
        
        setTimeout(() => {
          this.loadStatement();
        }, 500); 
      }
    });
  }

  switchTab(tab: string) {
    this.currentTab = tab;
    this.selectedId = null;
    this.searchAccount = '';
    this.isDropdownOpen = false; // Close dropdown on tab switch
    this.statementData = { totalDebit: 0, totalCredit: 0, grandTotal: 0, transactions: [] };
  }

  // Filter Customers by Name or Account No (ID)
  get filteredCustomers() {
    if (!this.searchAccount) return this.customers;
    const term = this.searchAccount.toLowerCase();
    return this.customers.filter(c => 
      c.name.toLowerCase().includes(term) || 
      (c.id && c.id.toString().includes(term))
    );
  }

  // Filter Suppliers by Name or Account No (ID)
  get filteredSuppliers() {
    if (!this.searchAccount) return this.suppliers;
    const term = this.searchAccount.toLowerCase();
    return this.suppliers.filter(s => 
      s.company_name.toLowerCase().includes(term) || 
      (s.id && s.id.toString().includes(term))
    );
  }

  loadStatement() {
    if (!this.selectedId) return;

    const list = this.currentTab === 'debtors' ? this.customers : this.suppliers;
    const selected = list.find(c => c.id === this.selectedId);
    
    if (selected) {
      this.selectedName = this.currentTab === 'debtors' ? selected.name : selected.company_name;
      this.searchAccount = this.selectedName; 
    }

    const endpoint = this.currentTab === 'debtors' 
      ? `http://localhost:5000/api/statements/customer/${this.selectedId}`
      : `http://localhost:5000/api/statements/supplier/${this.selectedId}`;

    this.http.get<any>(`${endpoint}?from=${this.fromDate}&to=${this.toDate}`)
      .subscribe({
        next: (res) => this.statementData = res,
        error: (err) => console.error('Failed to load statement', err)
      });
  }

  printStatement() {
    window.print();
  }
}