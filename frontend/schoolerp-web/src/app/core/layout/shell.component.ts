import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../services/auth.service';

interface NavItem {
  label: string;
  route: string;
  permission?: string;
  superAdminOnly?: boolean;
}

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="shell">
      <aside class="sidebar">
        <div class="brand">
          <div class="logo">SE</div>
          <div>
            <div class="brand-name">SchoolERP</div>
            <div class="brand-sub">{{ auth.currentUser()?.tenantName || 'Platform HQ' }}</div>
          </div>
        </div>
        <nav>
          @for (item of visibleNav(); track item.route) {
            <a [routerLink]="item.route" routerLinkActive="active" class="nav-link">
              {{ item.label }}
            </a>
          }
        </nav>
        <div class="sidebar-footer">
          <div class="user-info">
            <div class="user-name">{{ auth.currentUser()?.fullName }}</div>
            <div class="user-role">{{ auth.currentUser()?.role }}</div>
          </div>
          <button class="btn btn-outline logout-btn" (click)="logout()">Sign Out</button>
        </div>
      </aside>
      <main class="content">
        <router-outlet />
      </main>
    </div>
  `,
  styles: [`
    .shell { display: flex; min-height: 100vh; }
    .sidebar {
      width: 240px;
      background: #0f172a;
      color: #e2e8f0;
      display: flex;
      flex-direction: column;
      padding: 16px 12px;
      position: sticky;
      top: 0;
      height: 100vh;
    }
    .brand { display: flex; align-items: center; gap: 10px; padding: 8px 8px 20px; border-bottom: 1px solid #1e293b; }
    .logo {
      width: 34px; height: 34px; border-radius: 8px;
      background: #2563eb; color: #fff; font-weight: 800;
      display: grid; place-items: center; font-size: 14px;
    }
    .brand-name { font-weight: 700; font-size: 15px; color: #fff; }
    .brand-sub { font-size: 11px; color: #94a3b8; }
    nav { display: flex; flex-direction: column; gap: 4px; margin-top: 16px; flex: 1; }
    .nav-link {
      padding: 9px 12px; border-radius: 8px; color: #cbd5e1;
      text-decoration: none; font-size: 13px; font-weight: 500;
    }
    .nav-link:hover { background: #1e293b; color: #fff; }
    .nav-link.active { background: #2563eb; color: #fff; }
    .sidebar-footer { border-top: 1px solid #1e293b; padding-top: 12px; }
    .user-info { padding: 0 8px 10px; }
    .user-name { font-size: 13px; font-weight: 600; color: #fff; }
    .user-role { font-size: 11px; color: #94a3b8; }
    .logout-btn { width: 100%; justify-content: center; background: #1e293b; color: #e2e8f0; border-color: #334155; }
    .content { flex: 1; padding: 24px; max-width: 1400px; }
  `]
})
export class ShellComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  private readonly navItems: NavItem[] = [
    { label: 'Dashboard', route: '/dashboard', permission: 'Dashboard.View' },
    { label: 'Super Admin Tenants', route: '/super-admin', superAdminOnly: true },
    { label: 'Institution Masters', route: '/masters', permission: 'Core.Masters.View' },
    { label: 'Admissions & CRM', route: '/admissions', permission: 'Admission.View' },
    { label: 'Students (SIS)', route: '/students', permission: 'Students.View' },
    { label: 'Fee Management', route: '/fees', permission: 'Fees.View' },
    { label: 'Attendance', route: '/attendance', permission: 'Attendance.View' },
    { label: 'Timetable', route: '/timetable', permission: 'Timetable.View' },
    { label: 'Communication', route: '/communication', permission: 'Communication.View' }
  ];

  visibleNav() {
    return this.navItems.filter(item => {
      if (item.superAdminOnly) return this.auth.isSuperAdmin();
      if (!item.permission) return true;
      return this.auth.hasPermission(item.permission);
    });
  }

  async logout() {
    await this.auth.logout();
    this.router.navigateByUrl('/login');
  }
}
