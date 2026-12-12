import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PigmyService, Agent } from '../../../services/pigmy';
import { AuthService } from '../../../services/auth';

@Component({
  selector: 'app-manual-import',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './manual-import.html'
})
export class ManualImportComponent implements OnInit {
  agents: Agent[] = [];
  selectedAgentObject: Agent | null = null;
  selectedAgentCode = '';
  
  accounts: any[] = []; 
  isLoading = false;
  isSubmitting = false;
  
  currentEmployee = { id: '1', name: 'Admin' };
  errorMessage = '';
  successMessage = '';

  constructor(private pigmyService: PigmyService, private authService: AuthService) {}

  ngOnInit(): void {
    const user = this.authService.getUser();
    if (user) {
      this.currentEmployee = { id: user.id.toString(), name: user.name || 'Admin' };
    }
    
    // Load agents for the dropdown
    this.pigmyService.getAgents(Number(this.currentEmployee.id)).subscribe(res => {
      if (res.success) this.agents = res.data;
    });
  }

  onAgentChange(): void {
    this.selectedAgentObject = this.agents.find(a => a.agent_code === this.selectedAgentCode) || null;
    this.accounts = [];
    this.errorMessage = '';
    this.successMessage = '';
    
    if (this.selectedAgentObject) {
      this.loadAccountsForManualEntry(this.selectedAgentObject.id);
    }
  }

  // Fetch the customers directly from the backend
  loadAccountsForManualEntry(agentId: number): void {
    this.isLoading = true;
    this.pigmyService.getAccountsForExport(agentId, Number(this.currentEmployee.id)).subscribe({
      next: (res) => {
        if (res.success) {
          // Map the accounts and add an initial 'amount' of 0
          this.accounts = res.data.map(a => ({
            account_no: a.account_no,
            holder_name: a.customer_name,
            outstanding_balance: a.balance, // 👈 Displaying the balance
            amount: 0 
          }));
        }
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
        this.errorMessage = 'Failed to load customers for this agent.';
      }
    });
  }

  getGrandTotal(): number {
    return this.accounts.reduce((sum, acc) => sum + Number(acc.amount), 0);
  }

  submitManualEntry(): void {
    const totalAmount = this.getGrandTotal();
    if (totalAmount <= 0) {
      this.errorMessage = 'Please enter at least one collection amount.';
      return;
    }

    this.isSubmitting = true;
    this.errorMessage = '';
    this.successMessage = '';

    // 1. Upload the temp data first (we use the same API as the DAT import)
    const tempPayload = this.accounts
      .filter(a => a.amount > 0) // Only send rows where money was collected
      .map(a => ({
        account_no: a.account_no,
        holder_name: a.holder_name,
        collected_total_amount: a.amount
      }));

    this.pigmyService.uploadTemp(tempPayload, Number(this.currentEmployee.id)).subscribe({
      next: (res) => {
        if (!res.success) {
          this.isSubmitting = false;
          this.errorMessage = 'Failed to stage manual data.';
          return;
        }

        // 2. Submit the voucher
        this.pigmyService.submitVoucher({
          session_id: res.sessionId,
          agent_id: Number(this.selectedAgentObject!.id),
          agent_code: this.selectedAgentObject!.agent_code,
          // Add the timestamp so the backend doesn't block repeated manual entries
          file_imported_date: `${new Date().toLocaleDateString('en-GB')} ${new Date().toLocaleTimeString('en-GB')}`, 
          amount: totalAmount,
          created_by: Number(this.currentEmployee.id)
        }).subscribe({
          next: (voucherRes) => {
            
            if (voucherRes.success) {
              // 👇 NEW: Automatically deposit the cash to the Owner's account 👇
              this.pigmyService.depositAgentCash({
                agent_id: Number(this.selectedAgentObject!.id),
                amount: totalAmount,
                user_id: Number(this.currentEmployee.id),
                agent_name: `${this.selectedAgentObject!.first_name} ${this.selectedAgentObject!.last_name}`
              }).subscribe({
                next: () => {
                  this.isSubmitting = false;
                  this.successMessage = 'Manual Collection posted and cash automatically deposited to store!';
                  this.accounts = [];
                  this.selectedAgentCode = '';
                  this.selectedAgentObject = null;
                },
                error: () => {
                  this.isSubmitting = false;
                  this.successMessage = 'Collection posted, but auto-deposit failed. Please check Agent Ledger.';
                  this.accounts = [];
                  this.selectedAgentCode = '';
                  this.selectedAgentObject = null;
                }
              });
              // 👆 END OF NEW DEPOSIT LOGIC 👆
              
            } else {
              this.isSubmitting = false;
              this.errorMessage = voucherRes.message || 'Failed to post voucher.';
            }
          },
          error: (err) => {
            this.isSubmitting = false;
            this.errorMessage = err?.error?.message || 'Failed to post voucher.';
          }
        });
      },
      error: () => {
        this.isSubmitting = false;
        this.errorMessage = 'Failed to stage manual data.';
      }
    });
  }
}