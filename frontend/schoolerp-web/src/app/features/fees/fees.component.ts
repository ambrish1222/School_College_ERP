import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DecimalPipe, DatePipe } from '@angular/common';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-fees',
  standalone: true,
  imports: [DecimalPipe, DatePipe],
  template: `
    <div class="page-header">
      <div>
        <h1>Fee Management</h1>
        <p>Fee demands, dues tracking, and immutable sequential receipts.</p>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <h3 style="margin-top:0">Student Demands &amp; Dues</h3>
        <table class="table">
          <thead><tr><th>Student ID</th><th>Term</th><th>Amount</th><th>Paid</th><th>Balance</th><th>Status</th></tr></thead>
          <tbody>
            @for (d of demands(); track d.id) {
              <tr>
                <td>#{{ d.studentId }}</td>
                <td>{{ d.termLabel || '-' }}</td>
                <td>₹{{ d.amount | number:'1.2-2' }}</td>
                <td>₹{{ d.paidAmount | number:'1.2-2' }}</td>
                <td><strong>₹{{ d.balanceAmount | number:'1.2-2' }}</strong></td>
                <td><span class="badge" [class.badge-success]="d.status === 'Paid'" [class.badge-warning]="d.status !== 'Paid'">{{ d.status }}</span></td>
              </tr>
            } @empty {
              <tr><td colspan="6" style="color:var(--muted)">No fee demands found.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <div class="card">
        <h3 style="margin-top:0">Issued Receipts</h3>
        <table class="table">
          <thead><tr><th>Receipt No</th><th>Date</th><th>Total</th><th>Status</th></tr></thead>
          <tbody>
            @for (r of receipts(); track r.id) {
              <tr>
                <td><strong>{{ r.receiptNo }}</strong></td>
                <td>{{ r.receiptDate | date:'mediumDate' }}</td>
                <td>₹{{ r.totalAmount | number:'1.2-2' }}</td>
                <td><span class="badge" [class.badge-danger]="r.isCancelled" [class.badge-success]="!r.isCancelled">{{ r.isCancelled ? 'Cancelled' : 'Active' }}</span></td>
              </tr>
            } @empty {
              <tr><td colspan="4" style="color:var(--muted)">No receipts issued yet.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class FeesComponent {
  private readonly http = inject(HttpClient);
  readonly demands = signal<any[]>([]);
  readonly receipts = signal<any[]>([]);

  constructor() {
    this.http.get<any[]>(`${environment.apiBaseUrl}/fee/demands`).subscribe({ next: v => this.demands.set(v) });
    this.http.get<any[]>(`${environment.apiBaseUrl}/fee/receipts`).subscribe({ next: v => this.receipts.set(v) });
  }
}
