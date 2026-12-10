import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { PigmyService, Agent, ExportAccount } from '../../../services/pigmy'; 
import { AuthService } from '../../../services/auth';

@Component({
  selector: 'app-export-data',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule], 
  templateUrl: './export-data.html',
})
export class ExportDataComponent implements OnInit {
  agents: Agent[] = [];
  accounts: any[] = []; 
  
  datForm!: FormGroup;
  
  isLoadingAgents = false;
  isLoadingAccounts = false;
  isGenerating = false;
  businessDate: string | null = new Date().toISOString();
  
  selectedAgent: Agent | null = null;
  
  showValidationErrors = false;
  validationErrors: string[] = [];
  
  showPreview = false;
  previewContent = '';
  
  passwordValidityOptions = [
    { label: '1 Day', value: '1' },
    { label: '3 Days', value: '3' },
    { label: '7 Days', value: '7' }
  ];

  // 👇 NEW: Pagination Variables 👇
  currentPage: number = 1;
  pageSize: number = 5;
  Math = Math;

  constructor(
    private fb: FormBuilder, 
    private pigmyService: PigmyService, 
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.initForm();
    this.loadAgents();
  }

  initForm(): void {
    this.datForm = this.fb.group({
      agentId: ['', Validators.required],
      startDate: [new Date().toISOString().split('T')[0], Validators.required],
      passwordValidity: ['1', Validators.required]
    });

    // Automatically load accounts when agent is selected
    this.datForm.get('agentId')?.valueChanges.subscribe(val => {
      this.selectedAgent = this.agents.find(a => a.id === Number(val)) || null;
      this.accounts = []; 
      if (this.selectedAgent) {
        this.loadAccounts(this.selectedAgent.id);
      }
    });
  }

  loadAgents(): void {
    this.isLoadingAgents = true;
    const user = this.authService.getUser();
    const userId = user ? user.id : 0; 

    this.pigmyService.getAgents(userId).subscribe({
      next: (res) => {
        if (res.success) this.agents = res.data;
        this.isLoadingAgents = false;
      },
      error: () => {
        this.isLoadingAgents = false;
        this.showError('Failed to load agents');
      }
    });
  }

  loadAccounts(agentId: number): void {
    this.isLoadingAccounts = true;
    
    const user = this.authService.getUser();
    const userId = user ? user.id : 0;

    this.pigmyService.getAccountsForExport(agentId, userId).subscribe({
      next: (res) => {
        this.isLoadingAccounts = false;
        if (res.success) {
          this.accounts = res.data.map(a => ({
            account_no: a.account_no,
            customer_name: a.customer_name,
            opening_balance: a.balance,
            opening_date: this.datForm.get('startDate')?.value
          }));
          
          // 👇 NEW: Reset to page 1 when accounts load 👇
          this.currentPage = 1; 
        }
      },
      error: () => {
        this.isLoadingAccounts = false;
        this.showError('Failed to load accounts');
      }
    });
  }

  onAgentChange(): void {
    // Handled by form valueChanges, but kept here because your HTML calls it
  }

  getAgentFullName(agent: Agent): string {
    return `${agent.first_name} ${agent.last_name}`.trim();
  }

  generatePreview(): void {
    if (!this.datForm.valid || this.accounts.length === 0) return;
    
    this.isGenerating = true;
    
    // Generate the .DAT string (uses ALL accounts, not just current page)
    const lines = this.accounts.map(a => 
      `${a.account_no},${a.customer_name},${Number(a.opening_balance).toFixed(2)}`
    );
    this.previewContent = lines.join('\r\n');
    
    setTimeout(() => {
      this.isGenerating = false;
      this.showPreview = true;
    }, 500); 
  }

  closePreview(): void {
    this.showPreview = false;
  }

  downloadFile(): void {
    const agentCode = this.selectedAgent?.agent_code || '000';
    const blob = new Blob([this.previewContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `PIGMY_${agentCode}_${new Date().toISOString().slice(0, 10)}.DAT`;
    link.click();
    URL.revokeObjectURL(url);
    this.closePreview();
  }

  saveToServer(): void {
    this.downloadFile();
  }

  resetForm(): void {
    this.datForm.reset({
      agentId: '',
      startDate: new Date().toISOString().split('T')[0],
      passwordValidity: '1'
    });
    this.accounts = [];
    this.selectedAgent = null;
  }

  closeValidationErrors(): void {
    this.showValidationErrors = false;
  }

  private showError(msg: string): void {
    this.validationErrors = [msg];
    this.showValidationErrors = true;
  }

  // 👇 NEW: Pagination Functions 👇
  get paginatedAccounts() {
    const startIndex = (this.currentPage - 1) * this.pageSize;
    return this.accounts.slice(startIndex, startIndex + this.pageSize);
  }

  get totalPages() {
    return Math.ceil(this.accounts.length / this.pageSize);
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
}