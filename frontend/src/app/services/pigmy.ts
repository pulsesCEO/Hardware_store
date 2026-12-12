import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface Agent {
  id: number;
  agent_code: string;
  first_name: string;
  middle_name?: string;
  last_name: string;
  branch_code: string;
  data_path: string;
  status: string;
}

export interface ExportAccount {
  account_no: string;
  customer_name: string;
  balance: number;
}

export interface TempRow {
  id: number;
  account_no: string;
  holder_name: string;
  total_amount: number;
}

export interface AgentsResponse {
  success: boolean;
  data: Agent[];
}

export interface AccountsResponse {
  success: boolean;
  totalAccounts: number;
  data: ExportAccount[];
}

export interface UploadTempResponse {
  success: boolean;
  sessionId: string;
  data: TempRow[];
}

export interface SimpleResponse {
  success: boolean;
  message?: string;
}

@Injectable({ providedIn: 'root' })
export class PigmyService {
  private base = '/api/pigmy';

  constructor(private http: HttpClient) {}

    getAgents(userId: number): Observable<AgentsResponse> {
    // Send user_id in the URL
    return this.http.get<AgentsResponse>(`${this.base}/agents?user_id=${userId}`);
  }

  getAccountsForExport(agentId: number, userId: number): Observable<AccountsResponse> {
    return this.http.get<AccountsResponse>(`${this.base}/accounts/${agentId}?user_id=${userId}`);
  }

  uploadTemp(
    accountData: { account_no: string; holder_name: string; collected_total_amount: number }[],
    userId: number
  ): Observable<UploadTempResponse> {
    return this.http.post<UploadTempResponse>(`${this.base}/import/temp`, {
      accountData,
      user_id: userId
    });
  }

  updateTempAmount(id: number, amount: number, sessionId: string): Observable<TempRow[]> {
    return this.http.put<TempRow[]>(`${this.base}/import/temp/${id}`, {
      amount,
      session_id: sessionId
    });
  }

  deleteTemp(sessionId: string): Observable<SimpleResponse> {
    return this.http.delete<SimpleResponse>(`${this.base}/import/temp/${sessionId}`);
  }

  submitVoucher(payload: {
    session_id: string;
    agent_id: number;
    agent_code: string;
    file_imported_date: string;
    amount: number;
    created_by: number;
  }): Observable<SimpleResponse> {
    return this.http.post<SimpleResponse>(`${this.base}/import/submit`, payload);
  }   


    depositAgentCash(payload: { agent_id: number; amount: number; user_id: number; agent_name: string }): Observable<SimpleResponse> {
    return this.http.post<SimpleResponse>(`${this.base}/agents/deposit`, payload);
  }
}