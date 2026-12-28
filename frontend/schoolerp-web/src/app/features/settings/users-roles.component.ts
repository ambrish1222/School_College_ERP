import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-users-roles',
  standalone: true,
  imports: [FormsModule, DatePipe],
  template: `
    <div class="page-header">
      <div>
        <h1>Users &amp; Role Permissions</h1>
        <p>Manage staff &amp; portal accounts and configure module-level RBAC permissions.</p>
      </div>
      @if (activeTab() === 'users' && auth.hasPermission('Core.Users.Manage')) {
        <button class="btn btn-primary" (click)="showCreateUser.set(true)">+ Add User</button>
      }
    </div>

    <div class="tabs">
      <button class="tab" [class.active]="activeTab() === 'users'" (click)="activeTab.set('users')">Users ({{ users().length }})</button>
      @if (auth.hasPermission('Core.Roles.Manage')) {
        <button class="tab" [class.active]="activeTab() === 'roles'" (click)="activeTab.set('roles')">Roles &amp; Permissions ({{ visibleRoles().length }})</button>
      }
    </div>

    @if (activeTab() === 'users') {
      <div class="card">
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th>Status</th><th>Last Login</th></tr></thead>
            <tbody>
              @for (u of users(); track u.id) {
                <tr>
                  <td><strong>{{ u.fullName }}</strong></td>
                  <td>{{ u.email }}</td>
                  <td>{{ u.phone || '—' }}</td>
                  <td><span class="badge">{{ u.roleName }}</span></td>
                  <td><span class="badge" [class.badge-success]="u.IsActive ?? u.isActive" [class.badge-danger]="!(u.IsActive ?? u.isActive)">{{ (u.IsActive ?? u.isActive) ? 'Active' : 'Disabled' }}</span></td>
                  <td>{{ u.lastLoginAt ? (u.lastLoginAt | date:'medium') : 'Never' }}</td>
                </tr>
              } @empty {
                <tr><td colspan="6" class="empty-state"><strong>No users found</strong>Add staff, faculty, or admin accounts.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    } @else {
      <div class="roles-layout">
        <div class="card" style="padding:12px;">
          <div style="font-size:11px; font-weight:700; text-transform:uppercase; color:var(--muted); padding:6px 8px;">Roles</div>
          @for (r of visibleRoles(); track r.id) {
            <button class="role-item" [class.active]="selectedRole()?.id === r.id" (click)="selectRole(r)">
              <div style="font-weight:600; font-size:13px;">{{ r.name }}</div>
              <div style="font-size:11px; color:var(--muted);">{{ r.permissionIds?.length ?? 0 }} permissions</div>
            </button>
          }
        </div>

        <div class="card">
          @if (selectedRole(); as role) {
            <div class="card-header">
              <div>
                <h3 class="card-title">{{ role.name }}</h3>
                <p class="card-subtitle">{{ role.description || 'Configure permissions for this role' }}</p>
              </div>
              <button class="btn btn-primary btn-sm" (click)="savePermissions()" [disabled]="savingPerms()">
                {{ savingPerms() ? 'Saving...' : 'Save Permissions' }}
              </button>
            </div>

            <div class="perm-groups">
              @for (grp of groupedPermissions(); track grp.module) {
                <div class="perm-group">
                  <div class="perm-module">{{ grp.module }}</div>
                  <div class="perm-list">
                    @for (p of grp.items; track p.id) {
                      <label class="perm-check">
                        <input type="checkbox" [checked]="selectedPermIds().has(p.id)" (change)="togglePerm(p.id)" />
                        <div>
                          <div style="font-weight:600; font-size:12px;">{{ p.code }}</div>
                          <div style="font-size:11px; color:var(--muted);">{{ p.description }}</div>
                        </div>
                      </label>
                    }
                  </div>
                </div>
              }
            </div>
          } @else {
            <div class="empty-state">Select a role on the left to manage its permissions.</div>
          }
        </div>
      </div>
    }

    @if (showCreateUser()) {
      <div class="modal-backdrop" (click)="showCreateUser.set(false)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>Create User Account</h3>
            <button class="btn btn-ghost btn-sm" (click)="showCreateUser.set(false)">✕</button>
          </div>
          <form (ngSubmit)="createUser()">
            <div style="display:grid; gap:12px;">
              <div class="field"><label class="field-label">Full Name *</label><input class="input" [(ngModel)]="userForm.fullName" name="uName" required /></div>
              <div class="field"><label class="field-label">Email *</label><input class="input" type="email" [(ngModel)]="userForm.email" name="uEmail" required /></div>
              <div class="field"><label class="field-label">Phone</label><input class="input" [(ngModel)]="userForm.phone" name="uPhone" /></div>
              <div class="field">
                <label class="field-label">Role *</label>
                <select class="select" [(ngModel)]="userForm.roleId" name="uRole" required>
                  @for (r of visibleRoles(); track r.id) { <option [ngValue]="r.id">{{ r.name }}</option> }
                </select>
              </div>
              <div class="field"><label class="field-label">Password *</label><input class="input" type="password" [(ngModel)]="userForm.password" name="uPwd" required /></div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" (click)="showCreateUser.set(false)">Cancel</button>
              <button type="submit" class="btn btn-primary">Create User</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styles: [`
    .roles-layout { display: grid; grid-template-columns: 260px 1fr; gap: 18px; align-items: start; }
    .role-item {
      width: 100%; text-align: left; border: 1px solid transparent; background: transparent; padding: 11px 12px;
      border-radius: 10px; cursor: pointer; display: block; margin-bottom: 4px;
      transition: all 0.15s ease;
    }
    .role-item:hover { background: var(--surface-alt); border-color: var(--border); }
    .role-item.active {
      background: var(--primary-soft); color: var(--primary);
      border-color: rgba(37, 99, 235, 0.22);
    }
    .perm-groups { display: grid; gap: 14px; }
    .perm-group {
      border: 1px solid var(--border); border-radius: 12px; padding: 14px 16px;
      background: var(--surface-alt);
    }
    .perm-module {
      font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em;
      color: var(--primary); margin-bottom: 12px;
    }
    .perm-list { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 10px; }
    .perm-check {
      display: flex; align-items: flex-start; gap: 9px; cursor: pointer;
      padding: 8px 10px; border-radius: 8px; background: #fff; border: 1px solid var(--border);
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .perm-check:hover { border-color: var(--border-strong); box-shadow: var(--shadow-sm); }
    .perm-check input[type="checkbox"] { margin-top: 2px; accent-color: var(--primary); }
    @media (max-width: 760px) { .roles-layout { grid-template-columns: 1fr; } }
  `]
})
export class UsersRolesComponent {
  private readonly http = inject(HttpClient);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly activeTab = signal<'users' | 'roles'>('users');
  readonly users = signal<any[]>([]);
  readonly roles = signal<any[]>([]);
  readonly visibleRoles = computed(() =>
    this.auth.isSuperAdmin()
      ? this.roles()
      : this.roles().filter(r => r.name?.toLowerCase() !== 'superadmin')
  );
  readonly permissions = signal<any[]>([]);
  readonly selectedRole = signal<any | null>(null);
  readonly selectedPermIds = signal<Set<number>>(new Set());
  readonly showCreateUser = signal(false);
  readonly savingPerms = signal(false);

  userForm = { fullName: '', email: '', phone: '', password: '', roleId: 0 };

  readonly groupedPermissions = computed(() => {
    const isTargetSuperAdmin = this.selectedRole()?.name?.toLowerCase() === 'superadmin';
    const allowSuperAdminPerms = this.auth.isSuperAdmin() && isTargetSuperAdmin;
    const map = new Map<string, any[]>();
    for (const p of this.permissions()) {
      if (!allowSuperAdminPerms && (p.code === 'SuperAdmin.Tenants.Manage' || p.module?.toLowerCase() === 'superadmin')) {
        continue;
      }
      const list = map.get(p.module) ?? [];
      list.push(p);
      map.set(p.module, list);
    }
    return Array.from(map.entries()).map(([module, items]) => ({ module, items }));
  });

  constructor() { this.loadAll(); }

  loadAll() {
    this.http.get<any[]>(`${environment.apiBaseUrl}/core/users`).subscribe(v => this.users.set(v));
    this.http.get<any[]>(`${environment.apiBaseUrl}/core/roles`).subscribe(v => {
      this.roles.set(v);
      const visible = this.visibleRoles();
      if (visible.length && !visible.some(r => r.id === this.userForm.roleId)) {
        this.userForm.roleId = visible[0].id;
      }
      if (visible.length && !this.selectedRole()) {
        this.selectRole(visible[0]);
      }
    });
    if (this.auth.hasPermission('Core.Roles.Manage')) {
      this.http.get<any[]>(`${environment.apiBaseUrl}/core/permissions`).subscribe(v => this.permissions.set(v));
    }
  }

  selectRole(role: any) {
    this.selectedRole.set(role);
    this.selectedPermIds.set(new Set(role.permissionIds ?? []));
  }

  togglePerm(id: number) {
    const next = new Set(this.selectedPermIds());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.selectedPermIds.set(next);
  }

  savePermissions() {
    const role = this.selectedRole();
    if (!role) return;
    this.savingPerms.set(true);
    this.http.put(`${environment.apiBaseUrl}/core/roles/${role.id}/permissions`, {
      permissionIds: Array.from(this.selectedPermIds())
    }).subscribe({
      next: () => {
        this.savingPerms.set(false);
        this.toast.success(`Permissions updated for ${role.name}.`);
        this.loadAll();
      },
      error: () => {
        this.savingPerms.set(false);
        this.toast.error('Failed to update role permissions.');
      }
    });
  }

  createUser() {
    this.http.post(`${environment.apiBaseUrl}/core/users`, this.userForm).subscribe({
      next: () => {
        this.toast.success('User created.');
        this.userForm = { ...this.userForm, fullName: '', email: '', phone: '', password: '' };
        this.showCreateUser.set(false);
        this.loadAll();
      },
      error: err => this.toast.error(err?.error?.title || 'Could not create user.')
    });
  }
}
