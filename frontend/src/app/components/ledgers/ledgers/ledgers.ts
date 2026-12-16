import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { Router } from '@angular/router';
import { AuthService } from '../../../services/auth';

@Component({
  selector: 'app-ledgers',
  standalone: true,
  imports: [FormsModule, CommonModule, HttpClientModule],
  templateUrl: './ledgers.html',
  styleUrl: './ledgers.css'
})
export class Ledgers implements OnInit {
  debtors: any[] = [];
  creditors: any[] = [];
  daybook: any[] = [];

  // Filters for General Ledger
  filterFromDate: string = '';
  filterToDate: string = '';
  filterSearch: string = '';

  // Modal State (Payment)
  isModalOpen = false;
  modalType: 'collect' | 'pay' = 'collect';
  selectedEntity: any = null;
  paymentAmount: number = 0;
  paymentNote: string = ''; // 👈 NEW: Variable to hold the purpose/note
  message = '';
  isError = false;

  // Modal State (View All)
  isViewAllDebtorsOpen = false;
  isViewAllCreditorsOpen = false;

  constructor(private http: HttpClient, private router: Router, private authService: AuthService) {}

  ngOnInit() {
    this.loadData();
  }

  loadData() {
    const user = this.authService.getUser();
    
    let url = 'http://localhost:5000/api/ledgers?';
    if (this.filterFromDate) url += `from=${this.filterFromDate}&`;
    if (this.filterToDate) url += `to=${this.filterToDate}&`;
    if (this.filterSearch) url += `search=${this.filterSearch}&`;
    
    if (user) {
      url += `user_id=${user.id}&role=${user.role}`;
    }

    this.http.get<any>(url).subscribe({
      next: (data) => {
        this.debtors = data.debtors.sort((a: any, b: any) => b.id - a.id);
        this.creditors = data.creditors.sort((a: any, b: any) => b.id - a.id);
        this.daybook = data.daybook;
      },
      error: (err) => this.showMessage('Failed to load ledger data', true)
    });
  }

  clearFilters() {
    this.filterFromDate = '';
    this.filterToDate = '';
    this.filterSearch = '';
    this.loadData();
  }

  viewStatement(id: number, type: 'debtors' | 'creditors') {
    this.router.navigate(['/statements'], { queryParams: { type: type, id: id } });
  }

  openModal(type: 'collect' | 'pay', entity: any) {
    this.modalType = type;
    this.selectedEntity = entity;
    this.paymentAmount = type === 'collect' ? entity.outstanding_balance : entity.outstanding_balance;
    this.paymentNote = ''; // 👈 Reset note when opening
    this.isModalOpen = true;
  }

  closeModal() {
    this.isModalOpen = false;
    this.selectedEntity = null;
    this.paymentNote = ''; // 👈 Reset note when closing
  } 

  
submitPayment() {
  if (this.paymentAmount <= 0) return;

  const user = this.authService.getUser(); 
  const url = this.modalType === 'collect' 
    ? 'http://localhost:5000/api/ledgers/collect-payment'
    : 'http://localhost:5000/api/ledgers/pay-supplier';

  const payload = this.modalType === 'collect'
    ? { customer_id: this.selectedEntity.id, amount: this.paymentAmount, user_id: user?.id, note: this.paymentNote }
    : { supplier_id: this.selectedEntity.id, amount: this.paymentAmount, user_id: user?.id, note: this.paymentNote };

  this.http.post(url, payload).subscribe({
    next: (res: any) => {
      this.closeModal();
      this.showMessage(res.message, false);
      this.loadData();
    },
    error: (err) => {
      // 👇 Now shows the day-closed message from backend
      const backendMsg = err?.error?.message || err?.error?.error || 'Transaction failed';
      this.showMessage(backendMsg, true);
    }
  });
}

  openViewAll(type: 'debtors' | 'creditors') {
    if (type === 'debtors') this.isViewAllDebtorsOpen = true;
    else this.isViewAllCreditorsOpen = true;
  }

  closeViewAll() {
    this.isViewAllDebtorsOpen = false;
    this.isViewAllCreditorsOpen = false;
  }

  getTotalDebtors() {
    return this.debtors.reduce((sum, c) => sum + Number(c.outstanding_balance), 0);
  }

  getTotalCreditors() {
    return this.creditors.reduce((sum, c) => sum + Number(c.outstanding_balance), 0);
  }

  showMessage(msg: string, isErr: boolean) {
    this.message = msg;
    this.isError = isErr;
    setTimeout(() => this.message = '', 4000);
  } 
}