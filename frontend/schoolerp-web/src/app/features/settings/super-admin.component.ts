import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-super-admin',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="page-header">
      <div>
        <h1>Super Admin — Tenants &amp; Subscriptions</h1>
        <p>Manage schools, colleges, and universities (inspired by LedgerStock HQ controls).</p>
      </div>
    </div>

    <div class="card" style="margin-bottom: 18px;">
      <h3 style="margin-top:0">Provision New Institution</h3>
      <form class="grid-4" (ngSubmit)="createTenant()">
        <input class="input" [(ngModel)]="form.name" name="name" placeholder="Institution Name" required />
        <input class="input" [(ngModel)]="form.code" name="code" placeholder="Code (e.g. DPSBLR)" required />
        <select class="select" [(ngModel)]="form.institutionType" name="institutionType">
          <option [ngValue]="1">School</option>
          <option [ngValue]="2">College</option>
          <option [ngValue]="3">University</option>
        </select>
        <select class="select" [(ngModel)]="form.subscriptionPlan" name="plan">
          <option value="Basic">Basic (₹10/student/mo)</option>
          <option value="Professional">Professional (₹20/student/mo)</option>
          <option value="Enterprise">Enterprise (₹30+/student/mo)</option>
        </select>
        <input class="input" [(ngModel)]="form.adminFullName" name="adminName" placeholder="Admin Full Name" required />
        <input class="input" [(ngModel)]="form.adminEmail" name="adminEmail" placeholder="Admin Email" required />
        <input class="input" type="password" [(ngModel)]="form.adminPassword" name="adminPwd" placeholder="Admin Password" required />
        <button class="btn btn-primary" type="submit">Create Tenant</button>
      </form>
    </div>

    <div class="card">
      <table class="table">
        <thead><tr><th>Code</th><th>Name</th><th>Type</th><th>Plan</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>
          @for (t of tenants(); track t.id) {
            <tr>
              <td><strong>{{ t.code }}</strong></td>
              <td>{{ t.name }}</td>
              <td>{{ t.institutionType }}</td>
              <td><span class="badge">{{ t.subscriptionPlan }}</span></td>
              <td><span class="badge" [class.badge-success]="t.isActive" [class.badge-danger]="!t.isActive">{{ t.isActive ? 'Active' : 'Suspended' }}</span></td>
              <td>
                <button class="btn btn-outline" (click)="switchTenant(t.id)">Switch</button>
              </td>
            </tr>
          } @empty {
            <tr><td colspan="6" style="color:var(--muted)">No tenants loaded.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `
})
export class SuperAdminComponent {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  readonly tenants = signal<any[]>([]);
  form = { name: '', code: '', institutionType: 1, subscriptionPlan: 'Basic', adminFullName: '', adminEmail: '', adminPassword: '' };

  constructor() { this.load(); }

  load() {
    this.http.get<any[]>(`${environment.apiBaseUrl}/super-admin/tenants`).subscribe({
      next: res => this.tenants.set(res),
      error: () => this.tenants.set([])
    });
  }

  createTenant() {
    this.http.post(`${environment.apiBaseUrl}/super-admin/tenants`, this.form).subscribe(() => {
      this.form = { name: '', code: '', institutionType: 1, subscriptionPlan: 'Basic', adminFullName: '', adminEmail: '', adminPassword: '' };
      this.load();
    });
  }

  switchTenant(id: number) {
    this.auth.setActiveTenant(id);
  }
}
