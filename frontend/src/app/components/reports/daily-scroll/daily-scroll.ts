import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';

interface AgentSummary {
  agent_name: string;
  agent_code: string;
  totalAmount: number;
  count: number;
}

interface CustomerSummary {
  customer_name: string; 
  agent_name: string; 
  agent_code: string;
  totalAmount: number;
  count: number;
}

@Component({
  selector: 'app-daily-scroll',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './daily-scroll.html'
})
export class DailyScrollComponent implements OnInit {
  reportData: any[] = [];
  agents: any[] = [];
  
  fromDate: string = new Date().toISOString().split('T')[0];
  toDate: string = new Date().toISOString().split('T')[0];
  selectedAgentId: string = 'all';

  isLoading = false;
  viewMode: 'detailed' | 'agent' | 'customer' = 'detailed';

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.loadAgents();
    this.loadReport();
  }

  loadAgents(): void {
    this.http.get<any>('http://localhost:5000/api/pigmy/agents').subscribe(res => {
      if (res.success) this.agents = res.data;
    });
  }

  loadReport(): void {
    this.isLoading = true;
    const url = `http://localhost:5000/api/pigmy/reports/daily?from=${this.fromDate}&to=${this.toDate}&agent_id=${this.selectedAgentId}`;
    
    this.http.get<any>(url).subscribe({
      next: (res) => {
        if (res.success) this.reportData = res.data;
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
      }
    });
  }

  getTotalCollection(): number {
    return this.reportData.reduce((sum, item) => sum + Number(item.amount), 0);
  }

  get agentSummary(): AgentSummary[] {
    const summary: { [key: string]: AgentSummary } = {}; 
    this.reportData.forEach(item => {
      const key = item.agent_name;
      if (!summary[key]) {
        summary[key] = { agent_name: item.agent_name, agent_code: item.agent_code, totalAmount: 0, count: 0 };
      }
      summary[key].totalAmount += Number(item.amount);
      summary[key].count += 1;
    });
    return Object.values(summary);
  }

  get customerSummary(): CustomerSummary[] {
    const summary: { [key: string]: CustomerSummary } = {};
    this.reportData.forEach(item => {
      const key = `${item.customer_name}-${item.agent_name}`; 
      if (!summary[key]) {
        summary[key] = { customer_name: item.customer_name, agent_name: item.agent_name, agent_code: item.agent_code, totalAmount: 0, count: 0 };
      }
      summary[key].totalAmount += Number(item.amount);
      summary[key].count += 1;
    });
    return Object.values(summary);
  }

  // 👇 THIS IS THE NEW PRINT FUNCTION 👇
  printReport(): void {
    // 1. Find the table container based on the current view
    let tableId = '';
    if (this.viewMode === 'detailed') tableId = 'detailedTable';
    if (this.viewMode === 'agent') tableId = 'agentTable';
    if (this.viewMode === 'customer') tableId = 'customerTable';

    const table = document.getElementById(tableId);
    if (!table) return;

    // 2. Create a hidden iframe
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const iframeDoc = iframe.contentWindow?.document || iframe.contentDocument;
    if (!iframeDoc) return;

    // 3. Build the HTML for the iframe
    iframeDoc.open();
    iframeDoc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <base href="${document.baseURI}">
          <meta charset="UTF-8">
          <title>Daily Scroll Report</title>
          <style>
            /* Use basic inline CSS so we don't need external stylesheets */
            body {
              font-family: Arial, Helvetica, sans-serif;
              margin: 20px;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .header {
              text-align: center;
              margin-bottom: 20px;
            }
            .header h1 {
              margin: 0;
              font-size: 24px;
              text-transform: uppercase;
            }
            .header p {
              margin: 5px 0 0;
              font-size: 14px;
              color: #555;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 10px;
            }
            th, td {
              border: 1px solid #000;
              padding: 8px;
              text-align: left;
              font-size: 12px;
            }
            th {
              background-color: #f3f4f6;
              font-weight: bold;
            }
            .text-right { text-align: right; }
            .text-center { text-align: center; }
            .total-row {
              font-weight: bold;
              background-color: #e5e7eb;
              border-top: 2px solid #000;
            }
            @page {
              size: A4 portrait;
              margin: 10mm;
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>Daily Scroll Report</h1>
            <p>Period: ${this.fromDate} to ${this.toDate}</p>
          </div>
          ${table.outerHTML}
        </body>
      </html>
    `);
    iframeDoc.close();

    // 4. Trigger print and cleanup
    iframe.onload = () => {
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();

        // Remove the iframe after printing
        setTimeout(() => {
          if (document.body.contains(iframe)) {
            document.body.removeChild(iframe);
          }
        }, 1000);
      }, 100);
    };
  }

  // 👇 EXPORT TO EXCEL (Kept your existing logic) 👇
  exportToExcel(): void {
    let tableId = '';
    if (this.viewMode === 'detailed') tableId = 'detailedTable';
    if (this.viewMode === 'agent') tableId = 'agentTable';
    if (this.viewMode === 'customer') tableId = 'customerTable';

    const table = document.getElementById(tableId);
    if (!table) return;

    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <!--[if gte mso 9]>
        <xml>
          <x:ExcelWorkbook>
            <x:ExcelWorksheets>
              <x:ExcelWorksheet>
                <x:Name>Daily Scroll Report</x:Name>
                <x:WorksheetOptions>
                  <x:DisplayGridlines/>
                </x:WorksheetOptions>
              </x:ExcelWorksheet>
            </x:ExcelWorksheets>
          </x:ExcelWorkbook>
        </xml>
        <![endif]-->
      </head>
      <body>
        <h2>Daily Scroll Report (${this.fromDate} to ${this.toDate})</h2>
        ${table.outerHTML}
      </body>
      </html>
    `;

    const blob = new Blob([html], { type: 'application/vnd.ms-excel' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Daily_Scroll_${this.fromDate}_to_${this.toDate}.xls`;
    link.click();
    URL.revokeObjectURL(url);
  }
}