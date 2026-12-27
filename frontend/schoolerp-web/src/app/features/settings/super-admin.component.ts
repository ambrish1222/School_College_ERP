import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-super-admin',
  standalone: true,
  imports: [FormsModule, DatePipe],
  template: `
    <div class="page-header">
      <div>
        <h1>Tenants &amp; Subscriptions</h1>
        <p>Provision schools, colleges, and universities, manage plans, and switch tenant context.</p>
      </div>
      <div class="header-actions">
        <input class="input" style="width:230px;" [(ngModel)]="search" placeholder="Search name or code..." />
        <button class="btn btn-primary" (click)="showCreate.set(true)">+ Provision Institution</button>
      </div>
    </div>

    <div class="card">
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Institution</th>
              <th>Type</th>
              <th>Plan</th>
              <th>Valid Until</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (t of filteredTenants(); track t.id) {
              <tr>
                <td><strong>{{ t.code }}</strong></td>
                <td>
                  <div><strong>{{ t.name }}</strong></div>
                  <div style="font-size:11px; color:var(--muted);">{{ t.city || '—' }} {{ t.email ? '• ' + t.email : '' }}</div>
                </td>
                <td>{{ t.institutionType }}</td>
                <td><span class="badge">{{ t.subscriptionPlan }}</span></td>
                <td>{{ t.subscriptionEndDate ? (t.subscriptionEndDate | date:'mediumDate') : '—' }}</td>
                <td>
                  <span class="badge" [class.badge-success]="t.isActive" [class.badge-danger]="!t.isActive">
                    {{ t.isActive ? 'Active' : 'Suspended' }}
                  </span>
                </td>
                <td>
                  <div class="row-actions">
                    <button class="btn btn-outline btn-sm" (click)="switchTenant(t)">Open Workspace</button>
                    <button class="btn btn-ghost btn-sm" (click)="toggleStatus(t)">
                      {{ t.isActive ? 'Suspend' : 'Activate' }}
                    </button>
                  </div>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7" class="empty-state">
                  <strong>No institutions found</strong>
                  Provision your first school, college, or university to get started.
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    @if (showCreate()) {
      <div class="modal-backdrop" (click)="showCreate.set(false)">
        <div class="modal modal-lg" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>Provision New Institution</h3>
            <button class="btn btn-ghost btn-sm" (click)="showCreate.set(false)">✕</button>
          </div>
          <form (ngSubmit)="createTenant()">
            <div class="grid-2" style="gap:12px;">
              <div class="field">
                <label class="field-label">Institution Name *</label>
                <input class="input" [(ngModel)]="form.name" name="name" placeholder="e.g. Delhi Public School" required />
              </div>
              <div class="field">
                <label class="field-label">Code *</label>
                <input class="input" [(ngModel)]="form.code" name="code" placeholder="e.g. DPSBLR" required />
              </div>
              <div class="field">
                <label class="field-label">Institution Type</label>
                <select class="select" [(ngModel)]="form.institutionType" name="institutionType">
                  <option [ngValue]="1">School</option>
                  <option [ngValue]="2">College</option>
                  <option [ngValue]="3">University</option>
                </select>
              </div>
              <div class="field">
                <label class="field-label">Subscription Plan</label>
                <select class="select" [(ngModel)]="form.subscriptionPlan" name="plan">
                  <option value="Basic">Basic (₹10/student/mo)</option>
                  <option value="Professional">Professional (₹20/student/mo)</option>
                  <option value="Enterprise">Enterprise (₹30+/student/mo)</option>
                </select>
              </div>
              <div class="field">
                <label class="field-label">City</label>
                <input class="input" [(ngModel)]="form.city" name="city" placeholder="City" />
              </div>
              <div class="field">
                <label class="field-label">Contact Email</label>
                <input class="input" type="email" [(ngModel)]="form.email" name="email" placeholder="info@school.edu" />
              </div>
              <div class="field">
                <label class="field-label">Admin Full Name *</label>
                <input class="input" [(ngModel)]="form.adminFullName" name="adminName" placeholder="Principal / Admin Name" required />
              </div>
              <div class="field">
                <label class="field-label">Admin Login Email *</label>
                <input class="input" type="email" [(ngModel)]="form.adminEmail" name="adminEmail" placeholder="admin@school.edu" required />
              </div>
              <div class="field" style="grid-column: 1 / -1;">
                <label class="field-label">Initial Admin Password *</label>
                <input class="input" type="password" [(ngModel)]="form.adminPassword" name="adminPwd" placeholder="Minimum 6 characters" required />
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" (click)="showCreate.set(false)">Cancel</button>
              <button type="submit" class="btn btn-primary" [disabled]="saving()">
                {{ saving() ? 'Creating...' : 'Create Institution' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `
})
export class SuperAdminComponent {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly tenants = signal<any[]>([]);
  readonly showCreate = signal(false);
  readonly saving = signal(false);
  search = '';

  readonly filteredTenants = computed(() => {
    const q = this.search.trim().toLowerCase();
    if (!q) return this.tenants();
    return this.tenants().filter(t =>
      t.name?.toLowerCase().includes(q) || t.code?.toLowerCase().includes(q)
    );
  });

  form = {
    name: '', code: '', institutionType: 1, subscriptionPlan: 'Basic',
    city: '', email: '', adminFullName: '', adminEmail: '', adminPassword: ''
  };

  constructor() { this.load(); }

  load() {
    this.http.get<any[]>(`${environment.apiBaseUrl}/super-admin/tenants`).subscribe({
      next: res => this.tenants.set(res),
      error: () => this.tenants.set([])
    });
  }

  createTenant() {
    this.saving.set(true);
    this.http.post(`${environment.apiBaseUrl}/super-admin/tenants`, this.form).subscribe({
      next: () => {
        this.toast.success(`Institution "${this.form.name}" provisioned.`);
        this.form = { name: '', code: '', institutionType: 1, subscriptionPlan: 'Basic', city: '', email: '', adminFullName: '', adminEmail: '', adminPassword: '' };
        this.saving.set(false);
        this.showCreate.set(false);
        this.load();
      },
      error: err => {
        this.saving.set(false);
        this.toast.error(err?.error?.title || 'Could not create institution.');
      }
    });
  }

  toggleStatus(t: any) {
    this.http.patch<any>(`${environment.apiBaseUrl}/super-admin/tenants/${t.id}/toggle-status`, {}).subscribe({
      next: res => {
        this.toast.info(`${t.name} is now ${res.isActive ? 'Active' : 'Suspended'}.`);
        this.load();
      },
      error: () => this.toast.error('Failed to update tenant status.')
    });
  }

  switchTenant(t: any) {
    this.auth.setActiveTenant(t.id);
    this.toast.info(`Switched workspace to ${t.name}`);
    this.router.navigateByUrl('/dashboard');
  }
}
