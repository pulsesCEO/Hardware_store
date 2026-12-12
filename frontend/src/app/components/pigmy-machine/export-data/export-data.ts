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

  // Pagination Variables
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
    // Handled by form valueChanges
  }

  getAgentFullName(agent: Agent): string {
    return `${agent.first_name} ${agent.last_name}`.trim();
  }

  generatePreview(): void {
    if (!this.datForm.valid || this.accounts.length === 0) return;
    
    this.isGenerating = true;
    
    const sortedAccounts = [...this.accounts].sort((a, b) => parseInt(a.account_no, 10) - parseInt(b.account_no, 10));

    // 1. Build Header Line
    const branchCode = this.selectedAgent?.branch_code?.padStart(4, '0') || '0000';
    const agentCode = this.selectedAgent?.agent_code?.padStart(3, '0') || '000';
    const lastAccountNo = sortedAccounts.length > 0 ? sortedAccounts[sortedAccounts.length - 1].account_no.padStart(6, '0') : '000000';
    
    const startDateStr = this.datForm.get('startDate')?.value;
    const dateObj = new Date(startDateStr);
    const day = dateObj.getDate().toString().padStart(2, '0');
    const month = (dateObj.getMonth() + 1).toString().padStart(2, '0');
    const year = dateObj.getFullYear().toString().slice(-2);
    const formattedStartDate = `${day}/${month}/${year}`;

    const password = '12345678'; 
    const noOfEntries = sortedAccounts.length.toString().padStart(3, '0');
    const noOfDays = this.datForm.get('passwordValidity')?.value.padStart(1, '0') || '1';

    // 👇 FIX 1: Pad Header to exactly 89 characters (as per Loan System)
    let headerLine = `${branchCode},${agentCode},${lastAccountNo},${formattedStartDate},0000,00000000,${password},${noOfEntries},${noOfDays},`;
    const targetHeaderLength = 89; 
    const zerosNeeded = targetHeaderLength - headerLine.length;
    headerLine += '0'.repeat(zerosNeeded > 0 ? zerosNeeded : 0);

    // 2. Build Account Lines
    const accountLines = sortedAccounts.map(a => {
      const accNo = a.account_no.padStart(6, '0');
      
      // 👇 FIX 2: Format Name
      let upperName = a.customer_name.toUpperCase().replace(/[^A-Z\s]/g, '');
      
      // We need exactly 16 characters: The name, padded with spaces, truncated to 15, then the product code '1'
      let formattedName = upperName.padEnd(15, ' ').substring(0, 15) + '1'; 
      
      const bal = Math.floor(Number(a.opening_balance)).toString().padStart(7, '0');
      
      const openDateObj = new Date(a.opening_date);
      const oDay = openDateObj.getDate().toString().padStart(2, '0');
      const oMonth = (openDateObj.getMonth() + 1).toString().padStart(2, '0');
      const oYear = openDateObj.getFullYear().toString().slice(-2);
      const openDate = `${oDay}/${oMonth}/${oYear}`;

      return `${accNo},000000,000000,000000,000000,000000,000000,000000,${formattedName},${bal},${openDate}`;
    });

    this.previewContent = headerLine + '\r\n' + accountLines.join('\r\n') + '\r\n';
    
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
    link.download = `PC_2_PIG_${agentCode}.DAT`; 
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