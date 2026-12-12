import { Component, OnInit, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PigmyService, Agent } from '../../../services/pigmy'; 
import { AuthService } from '../../../services/auth';

interface AccountRow {
  id: number;
  accountNumber: string;
  accountHolderName: string;
  totalAmount: number;
}

@Component({
  selector: 'app-import-data',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './import-data.html'
})
export class ImportDataComponent implements OnInit, OnDestroy {
  @ViewChild('fileInput') fileInput!: ElementRef;

  currentEmployee = { id: '1', first_name: 'Admin' };
  Math = Math;

  private uploadSessionId = '';
  private hasUnsavedData = false;

  agents: Agent[] = [];
  selectedAgent = '';
  selectedAgentObject: Agent | null = null;

  selectedFile: File | null = null;
  selectedFileName = '';
  fileImportedDateFromFile = '';
  totalCollectionAmount = 0;

  accounts: AccountRow[] = [];
  editingRowId: number | null = null;
  showResultModal = false;
  isProcessingFile = false;

  errorMessage = '';
  successMessage = '';

  constructor(private pigmyService: PigmyService, private authService: AuthService) {}

  ngOnInit(): void {
    window.addEventListener('beforeunload', this.handleBeforeUnload);

    // 👇 GET THE REAL LOGGED-IN USER HERE 👇
    const user = this.authService.getUser();
    if (user) {
      this.currentEmployee = { 
        id: user.id.toString(), 
        first_name: user.name || user.first_name || 'Admin' 
      };
    }

    // 👇 PASS THE USER ID TO GET AGENTS SO THEY SEE ONLY THEIR OWN 👇
    const userId = user ? Number(user.id) : 0;
    this.pigmyService.getAgents(userId).subscribe({
      next: (res) => { if (res.success) this.agents = res.data; },
      error: (err) => this.showToast(err?.error?.message || 'Failed to load agents', 'error')
    });
  }

  onAgentChange(): void {
    this.selectedAgentObject = this.agents.find(a => a.agent_code === this.selectedAgent) || null;
    this.clearMessages();
  }

  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.dat')) {
      this.showToast('Please select a valid .DAT file', 'error');
      this.resetFileInput();
      return;
    }
    this.selectedFile = file;
    this.selectedFileName = file.name;
    this.clearMessages();
  }

  // ---- Parse .DAT and upload to backend ----
  processFile(): void {
    if (!this.selectedAgent || !this.selectedFile || !this.totalCollectionAmount) {
      this.showToast('Please fill all required fields', 'error');
      return;
    }

    this.isProcessingFile = true;
    this.clearMessages();

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = reader.result as string;
        const parsed = this.parseDatFile(text);

        if (!parsed.length) {
          this.isProcessingFile = false;
          this.showToast('File is empty or invalid', 'error');
          return;
        }

        this.fileImportedDateFromFile = new Date().toLocaleDateString('en-GB'); // DD/MM/YYYY

        this.pigmyService.uploadTemp(parsed, Number(this.currentEmployee.id)).subscribe({
          next: (res) => {
            this.isProcessingFile = false;
            if (!res.success) {
              this.showToast((res as any).message || 'Upload failed', 'error');
              return;
            }
            this.uploadSessionId = res.sessionId;
            this.accounts = res.data.map(d => ({
              id: d.id,
              accountNumber: d.account_no,
              accountHolderName: d.holder_name,
              totalAmount: Number(d.total_amount)
            }));
            this.showResultModal = true;
            this.hasUnsavedData = true;
            this.showToast('File processed successfully!', 'success');
          },
          error: (err) => {
            this.isProcessingFile = false;
            this.showToast(err?.error?.message || 'Upload failed', 'error');
          }
        });
      } catch (e: any) {
        this.isProcessingFile = false;
        this.showToast('Failed to parse file: ' + e.message, 'error');
      }
    };
    reader.readAsText(this.selectedFile);
  }

  /** .DAT format: ACCOUNT_NO,HOLDER_NAME,AMOUNT */ 
  
   /** .DAT format from machine: branch,agent,lastacc,date,pwd,entries,days, (header) 
   *  Data: account, zero, zero, zero, zero, zero, zero, zero, NAME, AMOUNT, DATE 
   */
  private parseDatFile(text: string): { account_no: string; holder_name: string; collected_total_amount: number }[] {
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
    
    const parsedData: any[] = [];

    // Start from index 1 to skip the Header line
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      const parts = line.split(',');

      // Ensure the line has enough columns (we need at least 11 based on the screenshot)
      if (parts.length >= 11) {
        const account_no = parts[0].trim();
        
        // The name is usually at index 8 (9th column), padding is handled with trim()
        const holder_name = parts[8].trim(); 
        
        // The collected amount is at index 9 (10th column)
        const amountStr = parts[9].trim();
        const amt = parseFloat(amountStr);

        // Only add if amount is a valid number
        if (!isNaN(amt)) {
          parsedData.push({
            account_no: account_no,
            holder_name: holder_name,
            collected_total_amount: amt
          });
        }
      }
    }

    if (parsedData.length === 0) {
       throw new Error("No valid account lines found in the file.");
    }

    return parsedData;
  }





  // ---- Inline edit → PUT ----
  saveAmount(account: AccountRow): void {
    this.pigmyService.updateTempAmount(account.id, account.totalAmount, this.uploadSessionId).subscribe({
      next: () => {
        this.editingRowId = null;
        this.showToast('Amount updated', 'success');
      },
      error: (err) => this.showToast(err?.error?.message || 'Update failed', 'error')
    });
  }

  // ---- Totals ----
  getGrandTotal(): number {
    return this.accounts.reduce((s, a) => s + Number(a.totalAmount), 0);
  }
  checkAmountsMatch(): boolean {
    return Math.abs(this.totalCollectionAmount - this.getGrandTotal()) < 0.01;
  }
  getAmountDifference(): number {
    return this.getGrandTotal() - this.totalCollectionAmount;
  }

  // ---- Submit → POST /import/submit ----
  submitData(): void {
    if (!this.selectedAgentObject) {
      this.showToast('Select an agent first', 'error');
      return;
    }
    if (!this.checkAmountsMatch()) {
      const d = this.getAmountDifference();
      const msg = d > 0
        ? `Grand Total exceeds Expected by ₹${Math.abs(d).toFixed(2)}`
        : `Grand Total is less than Expected by ₹${Math.abs(d).toFixed(2)}`;
      this.showToast(msg, 'error');
      return;
    }

    this.pigmyService.submitVoucher({
      session_id: this.uploadSessionId,
      agent_id: Number(this.selectedAgentObject.id),
      agent_code: this.selectedAgentObject.agent_code,
      file_imported_date: this.fileImportedDateFromFile,
      amount: this.totalCollectionAmount,
      created_by: Number(this.currentEmployee.id)
    }).subscribe({
      next: (res) => {
        if (res.success) {
          this.showToast('Voucher created successfully!', 'success');
          this.hasUnsavedData = false;
          this.showResultModal = false;
          this.resetForm();
        } else {
          this.showToast(res.message || 'Submit failed', 'error');
        }
      },
      error: (err) => {
        this.showToast(err?.error?.message || 'Submit failed', 'error');
      }
    });
  }

  // ---- Cancel → DELETE temp ----
  closeModal(): void {
    if (this.uploadSessionId) {
      this.pigmyService.deleteTemp(this.uploadSessionId).subscribe({
        next: () => {}, error: () => {}
      });
    }
    this.showResultModal = false;
    this.hasUnsavedData = false;
    this.uploadSessionId = '';
    this.accounts = [];
  }

  // ---- Utilities ----
  resetForm(): void {
    this.selectedAgent = '';
    this.selectedAgentObject = null;
    this.totalCollectionAmount = 0;
    this.accounts = [];
    this.uploadSessionId = '';
    this.resetFileInput();
    this.clearMessages();
  }

  private resetFileInput(): void {
    this.selectedFile = null;
    this.selectedFileName = '';
    if (this.fileInput) this.fileInput.nativeElement.value = '';
  }

  private clearMessages(): void {
    this.errorMessage = '';
    this.successMessage = '';
  }

  closeError(): void { this.errorMessage = ''; }
  closeSuccess(): void { this.successMessage = ''; }

  private showToast(message: string, type: 'success' | 'error') {
    if (type === 'error') {
      this.errorMessage = message;
      setTimeout(() => this.errorMessage = '', 4000);
    } else {
      this.successMessage = message;
      setTimeout(() => this.successMessage = '', 4000);
    }
  }

  handleBeforeUnload = (event: BeforeUnloadEvent): string | void => {
    if (this.hasUnsavedData && this.showResultModal) {
      event.preventDefault();
      event.returnValue = '';
      return '';
    }
  };

  ngOnDestroy(): void {
    window.removeEventListener('beforeunload', this.handleBeforeUnload);
  }
}