import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../../services/auth';

@Component({
  selector: 'app-agent-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './agent-management.html'
})
export class AgentManagementComponent implements OnInit {
  agents: any[] = [];
  isLoading = false;
  isSaving = false;
  
  // Modal state
  showModal = false;
  isEditing = false;
  
  message = '';
  isError = false;

  // Form Data
  formData: any = {
    id: null,
    first_name: '',
    last_name: '',
    agent_code: '',
    branch_code: '',
    agent_initial: '',
    appointment_date: new Date().toISOString().split('T')[0],
    address: '',
    guarantor: '',
    data_path: 'C:\\PigmyData\\',
    agent_password: '1234', // Default for now
    pigmy_machine_password: '5678' // Default for now
  };

  constructor(private http: HttpClient, private authService: AuthService) {}

  ngOnInit(): void {
    this.loadAgents();
  }

  loadAgents(): void {
    this.isLoading = true;
    const user = this.authService.getUser();
    const userId = user ? user.id : 0;

    this.http.get<any>(`http://localhost:5000/api/pigmy/agents?user_id=${userId}`).subscribe({
      next: (res) => {
        this.agents = res.data;
        this.isLoading = false;
      },
      error: () => {
        this.showMessage('Failed to load agents', true);
        this.isLoading = false;
      }
    });
  }

  openAddModal(): void {
    this.isEditing = false;
    this.formData = {
      first_name: '',
      last_name: '',
      agent_code: '',
      branch_code: '',
      agent_initial: '',
      appointment_date: new Date().toISOString().split('T')[0],
      address: '',
      guarantor: '',
      data_path: 'C:\\PigmyData\\',
      agent_password: '1234',
      pigmy_machine_password: '5678'
    };
    this.showModal = true;
    this.message = '';
  }

  openEditModal(agent: any): void {
    this.isEditing = true;
    this.formData = { ...agent }; // Copy the agent data
    this.showModal = true;
    this.message = '';
  }

  closeModal(): void {
    this.showModal = false;
  }

  saveAgent(): void {
    // Basic validation
    if (!this.formData.first_name || !this.formData.agent_code || !this.formData.agent_initial) {
      this.showMessage('Please fill all required fields', true);
      return;
    }

    this.isSaving = true;
    const user = this.authService.getUser();
    const userId = user ? user.id : 0;

    if (this.isEditing) {
      // Update existing agent
      this.http.put<any>(`http://localhost:5000/api/pigmy/agents/${this.formData.id}`, this.formData).subscribe({
        next: (res) => {
          this.isSaving = false;
          this.showMessage('Agent updated successfully', false);
          this.loadAgents();
          this.closeModal();
        },
        error: (err) => {
          this.isSaving = false;
          this.showMessage(err?.error?.message || 'Failed to update agent', true);
        }
      });
    } else {
      // Create new agent
      this.formData.created_by = userId;
      this.http.post<any>('http://localhost:5000/api/pigmy/agents', this.formData).subscribe({
        next: (res) => {
          this.isSaving = false;
          this.showMessage('Agent created successfully', false);
          this.loadAgents();
          this.closeModal();
        },
        error: (err) => {
          this.isSaving = false;
          this.showMessage(err?.error?.message || 'Failed to create agent', true);
        }
      });
    }
  }

  deleteAgent(id: number): void {
    if (!confirm('Are you sure you want to delete this agent?')) return;

    this.http.delete<any>(`http://localhost:5000/api/pigmy/agents/${id}`).subscribe({
      next: (res) => {
        this.showMessage('Agent deleted successfully', false);
        this.loadAgents();
      },
      error: (err) => {
        this.showMessage(err?.error?.message || 'Failed to delete agent', true);
      }
    });
  }

  showMessage(msg: string, isErr: boolean): void {
    this.message = msg;
    this.isError = isErr;
    setTimeout(() => this.message = '', 4000);
  }
}