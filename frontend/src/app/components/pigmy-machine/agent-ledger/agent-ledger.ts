import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../../services/auth';

@Component({
  selector: 'app-agent-ledger',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './agent-ledger.html'
})
export class AgentLedgerComponent implements OnInit {
  agents: any[] = [];
  selectedAgentId: number | null = null;
  
  ledgerEntries: any[] = []; // Combined Credits and Debits
  isLoading = false;

  // Deposit Modal State
  showDepositModal = false;
  depositAmount = 0;
  isSavingDeposit = false;

  constructor(private http: HttpClient, private authService: AuthService) {}

  ngOnInit(): void {
    this.loadAgents();
  }

  loadAgents(): void {
    const user = this.authService.getUser();
    const userId = user ? user.id : 0;
    this.http.get<any>(`http://localhost:5000/api/pigmy/agents?user_id=${userId}`).subscribe(res => {
      if (res.success) this.agents = res.data;
    });
  }

  loadLedger(): void {
    if (!this.selectedAgentId) return;
    this.isLoading = true;
    const user = this.authService.getUser();
    const userId = user ? user.id : 0;

    this.http.get<any>(`http://localhost:5000/api/pigmy/agents/${this.selectedAgentId}/ledger?user_id=${userId}`).subscribe({
      next: (res) => {
        if (res.success) {
          // Map collections as CREDIT
          const credits = res.data.collections.map((c: any) => ({
            date: c.createdAt,
            description: 'Pigmy Collection',
            type: 'CREDIT',
            amount: Number(c.amount)
          }));

          // Map deposits as DEBIT
          const debits = res.data.deposits.map((d: any) => ({
            date: d.createdAt,
            description: d.description,
            type: 'DEBIT',
            amount: Number(d.amount)
          }));

          // Combine and sort by date
          this.ledgerEntries = [...credits, ...debits].sort((a, b) => 
            new Date(b.date).getTime() - new Date(a.date).getTime()
          );
        }
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
      }
    });
  }

  openDepositModal(): void {
    this.depositAmount = this.currentBalance > 0 ? this.currentBalance : 0;
    this.showDepositModal = true;
  }

  closeDepositModal(): void {
    this.showDepositModal = false;
  }

  submitDeposit(): void {
    if (this.depositAmount <= 0 || this.depositAmount > this.currentBalance) {
      alert('Invalid deposit amount. You cannot deposit more than the current balance.');
      return;
    }

    this.isSavingDeposit = true;
    const user = this.authService.getUser();


     // 👇 Get the selected agent's name
    const selectedAgent = this.agents.find(a => a.id === this.selectedAgentId);
    const agentName = selectedAgent ? `${selectedAgent.first_name} ${selectedAgent.last_name}` : '';


    this.http.post<any>('http://localhost:5000/api/pigmy/agents/deposit', {
      agent_id: this.selectedAgentId,
      amount: this.depositAmount,
      user_id: user ? user.id : 0,
       agent_name: agentName // 👈 Send it to the backend
    }).subscribe({
      next: (res) => {
        this.isSavingDeposit = false;
        this.closeDepositModal();
        this.loadLedger(); // Reload to show the new debit entry
        alert('Cash deposited successfully!');
      },
      error: () => {
        this.isSavingDeposit = false;
        alert('Failed to deposit cash');
      }
    });
  }

  // Calculate total credits
  get totalCredits(): number {
    return this.ledgerEntries.filter(e => e.type === 'CREDIT').reduce((sum, item) => sum + item.amount, 0);
  }

  // Calculate total debits
  get totalDebits(): number {
    return this.ledgerEntries.filter(e => e.type === 'DEBIT').reduce((sum, item) => sum + item.amount, 0);
  }

  // Net balance (Money the agent currently holds)
  get currentBalance(): number {
    return this.totalCredits - this.totalDebits;
  }
}