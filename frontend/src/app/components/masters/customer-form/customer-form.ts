import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';
import { MasterService } from '../../../services/master';
import { PigmyService } from '../../../services/pigmy'; // 👈 Import added

@Component({
  selector: 'app-customer-form',
  standalone: true,
  imports: [FormsModule, CommonModule, RouterModule],
  templateUrl: './customer-form.html',
  styleUrl: './customer-form.css'
})
export class CustomerForm implements OnInit {
  // 👇 Added agent_id: null here
  customer = { name: '', mobile: '', email: '', gstin: '', address: '', credit_limit: 0, agent_id: null };
  
  agents: any[] = []; // 👈 Array for the dropdown
  endpoint = 'customers';
  editingId: number | null = null;
  
  isSaving = false;
  message = '';
  isError = false;

  constructor(
    private masterService: MasterService,
    private pigmyService: PigmyService, // 👈 Inject added
    private router: Router,
    private route: ActivatedRoute
  ) {}

  ngOnInit() {
    // 👇 Fetch agents when the form loads
    this.pigmyService.getAgents(0).subscribe(res => {
      if (res.success) this.agents = res.data;
    });

    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.editingId = Number(idParam);
      this.loadCustomer(this.editingId);
    }
  }

  loadCustomer(id: number) {
    this.masterService.getAll<any>(this.endpoint).subscribe(data => {
      const found = data.find(c => c.id === id);
      if (found) {
        this.customer = { 
          name: found.name, mobile: found.mobile, email: found.email || '', 
          gstin: found.gstin || '', address: found.address || '', 
          credit_limit: Number(found.credit_limit),
          agent_id: found.agent_id || null // 👈 Load assigned agent
        };
      }
    });
  }

  saveCustomer() {
    if (!this.customer.name || !this.customer.mobile) {
      this.showMessage('Name and Mobile are required', true);
      return;
    }

    this.isSaving = true;
    const request = this.editingId 
      ? this.masterService.update<any>(this.endpoint, this.editingId, this.customer)
      : this.masterService.create<any>(this.endpoint, this.customer);

    request.subscribe({
      next: () => {
        this.isSaving = false;
        this.router.navigate(['/masters/customers']);
      },
      error: (err) => {
        this.isSaving = false;
        this.showMessage(err.error?.error || 'Failed to save customer', true);
      }
    });
  }

  cancel() {
    this.router.navigate(['/masters/customers']);
  }

  showMessage(msg: string, isErr: boolean) {
    this.message = msg;
    this.isError = isErr;
  }
}