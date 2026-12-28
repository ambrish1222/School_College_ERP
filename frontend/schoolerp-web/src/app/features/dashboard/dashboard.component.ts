import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DecimalPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [DecimalPipe, DatePipe, RouterLink],
  template: `
    <div class="page-header">
      <div>
        <h1>Welcome back, {{ auth.currentUser()?.fullName }}</h1>
        <p>Live overview of students, admissions, fee collections, attendance, and circulars.</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-outline" (click)="load()" [disabled]="loading()">
          {{ loading() ? 'Refreshing...' : '↻ Refresh' }}
        </button>
      </div>
    </div>

    <div class="quick-actions card" style="margin-bottom: 18px;">
      <div class="qa-label">Quick Actions</div>
      <div class="qa-buttons">
        @if (auth.hasPermission('Admission.Manage')) {
          <a routerLink="/admissions" class="btn btn-outline btn-sm">+ New Enquiry</a>
        }
        @if (auth.hasPermission('Students.Manage')) {
          <a routerLink="/students" class="btn btn-outline btn-sm">+ Admit Student</a>
        }
        @if (auth.hasPermission('Fees.Receipt.Create')) {
          <a routerLink="/fees" class="btn btn-outline btn-sm">₹ Collect Fee</a>
        }
        @if (auth.hasPermission('Attendance.Mark')) {
          <a routerLink="/attendance" class="btn btn-outline btn-sm">✓ Mark Attendance</a>
        }
        @if (auth.hasPermission('Communication.Send')) {
          <a routerLink="/communication" class="btn btn-outline btn-sm">📣 Publish Circular</a>
        }
      </div>
    </div>

    <div class="grid-4" style="margin-bottom: 18px;">
      <div class="card kpi kpi-blue">
        <div class="kpi-label">Active Students</div>
        <div class="kpi-value">{{ data()?.kpis?.activeStudents ?? 0 }}</div>
        <div class="kpi-foot">Enrolled across active campuses</div>
      </div>
      <div class="card kpi kpi-indigo">
        <div class="kpi-label">Open Enquiries</div>
        <div class="kpi-value">{{ data()?.kpis?.openEnquiries ?? 0 }}</div>
        <div class="kpi-foot">{{ data()?.kpis?.pendingApplications ?? 0 }} pending applications</div>
      </div>
      <div class="card kpi kpi-green">
        <div class="kpi-label">Fee Collected</div>
        <div class="kpi-value success">₹{{ (data()?.kpis?.totalFeeCollected ?? 0) | number:'1.2-2' }}</div>
        <div class="kpi-foot">Verified non-cancelled receipts</div>
      </div>
      <div class="card kpi kpi-amber">
        <div class="kpi-label">Outstanding Dues</div>
        <div class="kpi-value warning">₹{{ (data()?.kpis?.totalFeeDue ?? 0) | number:'1.2-2' }}</div>
        <div class="kpi-foot">Pending &amp; partial demands</div>
      </div>
    </div>

    @if ((data()?.todayAttendance?.length ?? 0) > 0) {
      <div class="card" style="margin-bottom: 18px;">
        <div class="card-header">
          <div>
            <h3 class="card-title">Today's Attendance Snapshot</h3>
            <p class="card-subtitle">Summary across all marked sections today</p>
          </div>
        </div>
        <div style="display:flex; gap:12px; flex-wrap:wrap;">
          @for (a of data()?.todayAttendance ?? []; track a.status) {
            <span class="badge"
              [class.badge-success]="a.status === 'Present'"
              [class.badge-danger]="a.status === 'Absent'"
              [class.badge-warning]="a.status === 'Late'">
              {{ a.status }}: <strong>{{ a.count }}</strong>
            </span>
          }
        </div>
      </div>
    }

    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Recent Fee Receipts</h3>
            <p class="card-subtitle">Latest 5 fee collections</p>
          </div>
          <a routerLink="/fees" class="btn btn-ghost btn-sm">View all →</a>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Receipt No</th><th>Mode</th><th>Amount</th><th>Date</th></tr></thead>
            <tbody>
              @for (r of data()?.recentReceipts ?? []; track r.id) {
                <tr>
                  <td><strong>{{ r.receiptNo }}</strong></td>
                  <td><span class="badge">{{ r.paymentMode }}</span></td>
                  <td><strong>₹{{ r.totalAmount | number:'1.2-2' }}</strong></td>
                  <td>{{ r.receiptDate | date:'mediumDate' }}</td>
                </tr>
              } @empty {
                <tr><td colspan="4" class="empty-state">No receipts recorded yet.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Recent Circulars</h3>
            <p class="card-subtitle">Latest announcements</p>
          </div>
          <a routerLink="/communication" class="btn btn-ghost btn-sm">View all →</a>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Title</th><th>Audience</th><th>Published</th></tr></thead>
            <tbody>
              @for (c of data()?.recentCirculars ?? []; track c.id) {
                <tr>
                  <td><strong>{{ c.title }}</strong></td>
                  <td><span class="badge">{{ c.audience }}</span></td>
                  <td>{{ c.publishedAt | date:'mediumDate' }}</td>
                </tr>
              } @empty {
                <tr><td colspan="3" class="empty-state">No circulars published yet.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .quick-actions { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 14px 20px; }
    .qa-label { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.07em; color: var(--muted); }
    .qa-buttons { display: flex; gap: 8px; flex-wrap: wrap; }
    .kpi { border-top: 3px solid var(--primary); transition: transform 0.16s ease, box-shadow 0.16s ease; }
    .kpi:hover { transform: translateY(-2px); box-shadow: var(--shadow-md); }
    .kpi-blue { border-top-color: #2563eb; }
    .kpi-indigo { border-top-color: #6366f1; }
    .kpi-green { border-top-color: #059669; }
    .kpi-amber { border-top-color: #d97706; }
    .kpi-label { font-size: 12px; color: var(--muted); font-weight: 600; }
    .kpi-value { font-size: 28px; font-weight: 800; margin-top: 6px; letter-spacing: -0.02em; }
    .kpi-value.success { color: var(--success); }
    .kpi-value.warning { color: var(--warning); }
    .kpi-foot { font-size: 11px; color: var(--muted); margin-top: 6px; }
  `]
})
export class DashboardComponent {
  private readonly http = inject(HttpClient);
  readonly auth = inject(AuthService);
  readonly data = signal<any>(null);
  readonly loading = signal(false);

  constructor() { this.load(); }

  load() {
    this.loading.set(true);
    this.http.get(`${environment.apiBaseUrl}/dashboard/admin`).subscribe({
      next: res => { this.data.set(res); this.loading.set(false); },
      error: () => { this.data.set(null); this.loading.set(false); }
    });
  }
}
