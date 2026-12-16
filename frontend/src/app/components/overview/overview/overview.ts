import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../../services/auth';

@Component({
  selector: 'app-overview',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './overview.html',
  styleUrl: './overview.css'
})
export class Overview implements OnInit {
  // KPI numbers
  salesToday = 0;
  debtorsTotal = 0;
  creditorsTotal = 0;
  inventoryValue = 0;
  lowStockCount = 0;
  lowStockItems: any[] = [];

  // Daybook
  recentDaybook: any[] = [];

  // Chart
  last7Days: { date: string; label: string; total: number }[] = [];
  maxChartValue = 1;

  // Margin
  netProfit = 0;
  grossMargin = 0;

  // User
  userName = 'Admin';
  isLoading = true;
  today = new Date();

  constructor(private http: HttpClient, private authService: AuthService) {}

  ngOnInit(): void {
    const user = this.authService.getUser();
    if (user) this.userName = user.name || 'Admin';
    this.loadDashboard();
  }

  loadDashboard(): void {
    this.isLoading = true;

    const user = this.authService.getUser();
    const userId = user ? user.id : 0;
    const role = user ? user.role : 'admin';
    const ctx = `user_id=${userId}&role=${role}`;

    // Sales
    this.http.get<any[]>(`http://localhost:5000/api/sales?${ctx}`).subscribe({
      next: (sales) => {
        this.computeSales(sales || []);
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Sales error:', err);
        this.isLoading = false;
      }
    });

    // Ledgers
    this.http.get<any>(`http://localhost:5000/api/ledgers?${ctx}`).subscribe({
      next: (res) => {
        if (res) {
          this.debtorsTotal = (res.debtors || []).reduce(
            (s: number, c: any) => s + Number(c.outstanding_balance || 0),
            0
          );
          this.creditorsTotal = (res.creditors || []).reduce(
            (s: number, c: any) => s + Number(c.outstanding_balance || 0),
            0
          );
          this.recentDaybook = (res.daybook || []).slice(0, 5);
        }
      },
      error: (err) => console.error('Ledgers error:', err)
    });

    // Products
    this.http.get<any[]>(`http://localhost:5000/api/masters/products?${ctx}`).subscribe({
      next: (products) => {
        this.computeInventory(products || []);
      },
      error: (err) => console.error('Products error:', err)
    });
  }

  computeSales(sales: any[]): void {
    const todayIso = new Date().toISOString().slice(0, 10);

    const todaySales = sales.filter(s => (s.createdAt || '').startsWith(todayIso));
    this.salesToday = todaySales.reduce((sum, s) => sum + Number(s.total_amount || 0), 0);

    const map = new Map<string, number>();
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      map.set(d.toISOString().slice(0, 10), 0);
    }

    sales.forEach(s => {
      const iso = (s.createdAt || '').slice(0, 10);
      if (map.has(iso)) {
        map.set(iso, (map.get(iso) || 0) + Number(s.total_amount || 0));
      }
    });

    this.last7Days = Array.from(map.entries()).map(([iso, total]) => {
      const d = new Date(iso);
      return { date: iso, label: dayNames[d.getDay()], total };
    });

    this.maxChartValue = Math.max(1, ...this.last7Days.map(d => d.total));
  }

  computeInventory(products: any[]): void {
    this.inventoryValue = products.reduce((sum, p) => {
      const stock = Number(p.stock_level ?? 0);
      const cost = Number(p.cost_price ?? 0);
      return sum + stock * cost;
    }, 0);

    this.lowStockItems = products
      .filter(p => Number(p.stock_level ?? 0) < 20)
      .slice(0, 5);
    this.lowStockCount = this.lowStockItems.length;
  }

  barHeight(total: number): number {
    return Math.max(4, (total / this.maxChartValue) * 100);
  }

  formatDate(d: string): string {
    if (!d) return '';
    const date = new Date(d);
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
  }
}