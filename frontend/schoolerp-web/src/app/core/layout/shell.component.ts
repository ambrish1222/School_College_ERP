import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';

interface NavItem {
  label: string;
  route: string;
  group: string;
  icon: string;
  permission?: string;
  superAdminOnly?: boolean;
}

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="shell">
      @if (mobileOpen()) {
        <div class="sidebar-backdrop" (click)="mobileOpen.set(false)"></div>
      }

      <aside class="sidebar" [class.open]="mobileOpen()">
        <div class="brand">
          <div class="logo">SE</div>
          <div class="brand-text">
            <div class="brand-name">SchoolERP</div>
            <div class="brand-sub">{{ auth.currentUser()?.tenantName || 'Platform HQ' }}</div>
          </div>
        </div>

        <nav>
          @for (group of groupedNav(); track group.name) {
            <div class="nav-group">
              <div class="nav-group-label">{{ group.name }}</div>
              @for (item of group.items; track item.route) {
                <a [routerLink]="item.route"
                   routerLinkActive="active"
                   (click)="mobileOpen.set(false)"
                   class="nav-link">
                  <span class="nav-icon">{{ item.icon }}</span>
                  <span>{{ item.label }}</span>
                </a>
              }
            </div>
          }
        </nav>

        <div class="sidebar-footer">
          <div class="user-card">
            <div class="avatar">{{ initials() }}</div>
            <div class="user-meta">
              <div class="user-name">{{ auth.currentUser()?.fullName }}</div>
              <div class="user-role">{{ auth.currentUser()?.role }}</div>
            </div>
          </div>
          <button class="btn btn-outline logout-btn" (click)="logout()">Sign Out</button>
        </div>
      </aside>

      <div class="main-wrap">
        <header class="topbar">
          <button class="menu-toggle" (click)="mobileOpen.set(!mobileOpen())" aria-label="Toggle menu">☰</button>
          <div class="topbar-right">
            @if (auth.isSuperAdmin() && auth.activeTenantId()) {
              <div class="tenant-pill">
                <span>Viewing Tenant #{{ auth.activeTenantId() }}</span>
                <button class="clear-tenant" (click)="auth.setActiveTenant(null)" title="Return to Platform HQ">×</button>
              </div>
            }
            @if (auth.currentUser()?.subscriptionPlan) {
              <span class="badge">{{ auth.currentUser()?.subscriptionPlan }} Plan</span>
            }
          </div>
        </header>

        <main class="content">
          <router-outlet />
        </main>
      </div>
    </div>

    <div class="toast-stack">
      @for (t of toast.toasts(); track t.id) {
        <div class="toast" [class]="'toast toast-' + t.type" (click)="toast.dismiss(t.id)">
          {{ t.text }}
        </div>
      }
    </div>
  `,
  styles: [`
    .shell { display: flex; min-height: 100vh; }
    .sidebar {
      width: 256px;
      flex-shrink: 0;
      background: linear-gradient(180deg, #0f172a 0%, #111c33 100%);
      color: #e2e8f0;
      display: flex;
      flex-direction: column;
      padding: 16px 12px;
      position: sticky;
      top: 0;
      height: 100vh;
      overflow-y: auto;
      z-index: 50;
    }
    .brand { display: flex; align-items: center; gap: 11px; padding: 6px 8px 18px; border-bottom: 1px solid rgba(148,163,184,0.16); }
    .logo {
      width: 36px; height: 36px; border-radius: 10px;
      background: linear-gradient(135deg, #2563eb, #3b82f6); color: #fff; font-weight: 800;
      display: grid; place-items: center; font-size: 14px;
      box-shadow: 0 4px 10px rgba(37, 99, 235, 0.35);
    }
    .brand-name { font-weight: 700; font-size: 15px; color: #fff; }
    .brand-sub { font-size: 11px; color: #94a3b8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 170px; }
    nav { flex: 1; margin-top: 14px; display: flex; flex-direction: column; gap: 14px; }
    .nav-group-label {
      font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em;
      color: #64748b; padding: 0 10px 4px;
    }
    .nav-group { display: flex; flex-direction: column; gap: 2px; }
    .nav-link {
      display: flex; align-items: center; gap: 10px;
      padding: 9px 11px; border-radius: 8px; color: #cbd5e1;
      text-decoration: none; font-size: 13px; font-weight: 500;
      transition: all 0.15s ease;
    }
    .nav-icon { font-size: 15px; width: 18px; text-align: center; opacity: 0.85; }
    .nav-link:hover { background: rgba(255,255,255,0.08); color: #fff; }
    .nav-link.active { background: #2563eb; color: #fff; font-weight: 600; box-shadow: 0 2px 8px rgba(37,99,235,0.35); }
    .sidebar-footer { border-top: 1px solid rgba(148,163,184,0.16); padding-top: 12px; margin-top: 12px; }
    .user-card { display: flex; align-items: center; gap: 10px; padding: 0 6px 10px; }
    .avatar {
      width: 32px; height: 32px; border-radius: 999px; background: #1e293b; color: #93c5fd;
      display: grid; place-items: center; font-size: 12px; font-weight: 700; flex-shrink: 0;
    }
    .user-meta { min-width: 0; }
    .user-name { font-size: 13px; font-weight: 600; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .user-role { font-size: 11px; color: #94a3b8; }
    .logout-btn { width: 100%; background: rgba(255,255,255,0.06); color: #e2e8f0; border-color: rgba(148,163,184,0.22); }
    .logout-btn:hover { background: rgba(255,255,255,0.12); }

    .main-wrap { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .topbar {
      height: 54px; background: #fff; border-bottom: 1px solid var(--border);
      padding: 0 24px; display: flex; align-items: center; justify-content: space-between;
      position: sticky; top: 0; z-index: 30;
    }
    .menu-toggle {
      display: none; border: 1px solid var(--border); background: #fff; border-radius: 8px;
      padding: 6px 10px; font-size: 16px; cursor: pointer;
    }
    .topbar-right { display: flex; align-items: center; gap: 10px; margin-left: auto; }
    .tenant-pill {
      display: inline-flex; align-items: center; gap: 8px;
      background: #fef3c7; color: #92400e; padding: 4px 10px; border-radius: 999px;
      font-size: 12px; font-weight: 600;
    }
    .clear-tenant {
      border: none; background: transparent; color: #92400e; font-size: 15px; font-weight: 700; cursor: pointer; line-height: 1;
    }
    .content { flex: 1; padding: 24px; max-width: 1440px; width: 100%; margin: 0 auto; }

    .toast-stack {
      position: fixed; bottom: 20px; right: 20px; display: flex; flex-direction: column; gap: 8px; z-index: 2000;
    }
    .toast {
      padding: 11px 16px; border-radius: 10px; font-size: 13px; font-weight: 600;
      color: #fff; box-shadow: var(--shadow-lg); cursor: pointer; max-width: 360px;
    }
    .toast-success { background: #059669; }
    .toast-error { background: #dc2626; }
    .toast-info { background: #1e293b; }

    .sidebar-backdrop { display: none; }

    @media (max-width: 900px) {
      .menu-toggle { display: inline-flex; }
      .sidebar { position: fixed; left: -270px; transition: left 0.2s ease; }
      .sidebar.open { left: 0; }
      .sidebar-backdrop { display: block; position: fixed; inset: 0; background: rgba(15,23,42,0.45); z-index: 40; }
      .content { padding: 16px; }
    }
  `]
})
export class ShellComponent {
  readonly auth = inject(AuthService);
  readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  readonly mobileOpen = signal(false);

  private readonly navItems: NavItem[] = [
    { label: 'Dashboard', route: '/dashboard', group: 'Overview', icon: '📊', permission: 'Dashboard.View' },
    { label: 'Tenants & Billing', route: '/super-admin', group: 'Platform HQ', icon: '🏢', superAdminOnly: true },
    { label: 'Admissions & CRM', route: '/admissions', group: 'Academics & SIS', icon: '📝', permission: 'Admission.View' },
    { label: 'Students (SIS)', route: '/students', group: 'Academics & SIS', icon: '🎓', permission: 'Students.View' },
    { label: 'Attendance', route: '/attendance', group: 'Academics & SIS', icon: '✅', permission: 'Attendance.View' },
    { label: 'Timetable', route: '/timetable', group: 'Academics & SIS', icon: '📅', permission: 'Timetable.View' },
    { label: 'Fee Management', route: '/fees', group: 'Finance & Comms', icon: '💳', permission: 'Fees.View' },
    { label: 'Communication', route: '/communication', group: 'Finance & Comms', icon: '📣', permission: 'Communication.View' },
    { label: 'Institution Masters', route: '/masters', group: 'Administration', icon: '⚙️', permission: 'Core.Masters.View' },
    { label: 'Users & Roles', route: '/users-roles', group: 'Administration', icon: '🛡️', permission: 'Core.Users.View' }
  ];

  readonly initials = computed(() => {
    const name = this.auth.currentUser()?.fullName || 'U';
    return name.split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase();
  });

  groupedNav() {
    const visible = this.navItems.filter(item => {
      if (this.auth.isInstitutionAdmin()) {
        return item.route === '/users-roles' && (!item.permission || this.auth.hasPermission(item.permission));
      }
      if (item.superAdminOnly) return this.auth.isSuperAdmin();
      if (!item.permission) return true;
      return this.auth.hasPermission(item.permission);
    });
    const groups: { name: string; items: NavItem[] }[] = [];
    for (const item of visible) {
      let g = groups.find(x => x.name === item.group);
      if (!g) {
        g = { name: item.group, items: [] };
        groups.push(g);
      }
      g.items.push(item);
    }
    return groups;
  }

  async logout() {
    await this.auth.logout();
    this.router.navigateByUrl('/login');
  }
}
