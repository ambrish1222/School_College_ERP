import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DecimalPipe, DatePipe } from '@angular/common';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [DecimalPipe, DatePipe],
  template: `
    <div class="page-header">
      <div>
        <h1>Institution Dashboard</h1>
        <p>Live overview of students, admissions, fee collections, and circulars.</p>
      </div>
      <button class="btn btn-outline" (click)="load()">Refresh</button>
    </div>

    <div class="grid-4" style="margin-bottom: 18px;">
      <div class="card kpi">
        <div class="kpi-label">Active Students</div>
        <div class="kpi-value">{{ data()?.kpis?.activeStudents ?? 0 }}</div>
      </div>
      <div class="card kpi">
        <div class="kpi-label">Open Enquiries</div>
        <div class="kpi-value">{{ data()?.kpis?.openEnquiries ?? 0 }}</div>
      </div>
      <div class="card kpi">
        <div class="kpi-label">Fee Collected</div>
        <div class="kpi-value success">₹{{ (data()?.kpis?.totalFeeCollected ?? 0) | number:'1.2-2' }}</div>
      </div>
      <div class="card kpi">
        <div class="kpi-label">Fee Dues</div>
        <div class="kpi-value warning">₹{{ (data()?.kpis?.totalFeeDue ?? 0) | number:'1.2-2' }}</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <h3 style="margin-top:0">Recent Fee Receipts</h3>
        <table class="table">
          <thead><tr><th>Receipt No</th><th>Mode</th><th>Amount</th><th>Date</th></tr></thead>
          <tbody>
            @for (r of data()?.recentReceipts ?? []; track r.id) {
              <tr>
                <td><strong>{{ r.receiptNo }}</strong></td>
                <td><span class="badge">{{ r.paymentMode }}</span></td>
                <td>₹{{ r.totalAmount | number:'1.2-2' }}</td>
                <td>{{ r.receiptDate | date:'mediumDate' }}</td>
              </tr>
            } @empty {
              <tr><td colspan="4" style="color:var(--muted)">No receipts recorded yet.</td></tr>
            }
          </tbody>
        </table>
      </div>
      <div class="card">
        <h3 style="margin-top:0">Recent Circulars</h3>
        <table class="table">
          <thead><tr><th>Title</th><th>Audience</th><th>Published</th></tr></thead>
          <tbody>
            @for (c of data()?.recentCirculars ?? []; track c.id) {
              <tr>
                <td>{{ c.title }}</td>
                <td><span class="badge">{{ c.audience }}</span></td>
                <td>{{ c.publishedAt | date:'mediumDate' }}</td>
              </tr>
            } @empty {
              <tr><td colspan="3" style="color:var(--muted)">No circulars published yet.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: [`
    .kpi-label { font-size: 12px; color: var(--muted); font-weight: 600; }
    .kpi-value { font-size: 28px; font-weight: 800; margin-top: 6px; }
    .kpi-value.success { color: var(--success); }
    .kpi-value.warning { color: var(--warning); }
  `]
})
export class DashboardComponent {
  private readonly http = inject(HttpClient);
  readonly data = signal<any>(null);

  constructor() { this.load(); }

  load() {
    this.http.get(`${environment.apiBaseUrl}/dashboard/admin`).subscribe({
      next: res => this.data.set(res),
      error: () => this.data.set(null)
    });
  }
}
