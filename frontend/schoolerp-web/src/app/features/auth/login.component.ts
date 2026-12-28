import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="login-page">
      <div class="login-card card">
        <div class="brand-row">
          <div class="logo">SE</div>
          <div>
            <h1>SchoolERP</h1>
            <p>Unified School &amp; College Management</p>
          </div>
        </div>

        @if (error()) {
          <div class="error-box">{{ error() }}</div>
        }

        <form (ngSubmit)="submit()">
          <label>Email</label>
          <input class="input" type="email" [(ngModel)]="email" name="email" placeholder="admin@greenfieldschool.edu" required />

          <label>Password</label>
          <input class="input" type="password" [(ngModel)]="password" name="password" placeholder="••••••••" required />

          <button class="btn btn-primary submit-btn" type="submit" [disabled]="loading()">
            {{ loading() ? 'Signing in...' : 'Sign In' }}
          </button>
        </form>

        <div class="hint">
          <div><strong>Demo School Admin:</strong> admin&#64;greenfieldschool.edu / Admin&#64;123</div>
          <div><strong>Platform Super Admin:</strong> superadmin&#64;schoolerp.local / Admin&#64;123</div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .login-page {
      min-height: 100vh; display: grid; place-items: center;
      background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%);
      padding: 20px;
    }
    .login-card { width: 100%; max-width: 420px; padding: 32px; }
    .brand-row { display: flex; align-items: center; gap: 12px; margin-bottom: 24px; }
    .logo {
      width: 44px; height: 44px; border-radius: 10px; background: #1e3a8a;
      color: #fff; font-weight: 800; display: grid; place-items: center; font-size: 18px;
    }
    h1 { margin: 0; font-size: 22px; }
    p { margin: 2px 0 0; color: var(--muted); font-size: 13px; }
    label { display: block; font-size: 12px; font-weight: 600; margin: 14px 0 6px; }
    .submit-btn { width: 100%; justify-content: center; margin-top: 20px; padding: 10px; font-size: 14px; }
    .error-box { background: #fee2e2; color: #991b1b; padding: 10px 12px; border-radius: 8px; font-size: 13px; }
    .hint {
      margin-top: 20px; padding-top: 14px; border-top: 1px solid var(--border);
      font-size: 11px; color: var(--muted); display: grid; gap: 4px;
    }
  `]
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  email = '';
  password = '';
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  async submit() {
    this.error.set(null);
    this.loading.set(true);
    try {
      await this.auth.login(this.email, this.password);
      this.router.navigateByUrl(this.auth.isInstitutionAdmin() ? '/users-roles' : '/dashboard');
    } catch (err: any) {
      this.error.set(err?.error?.title || 'Invalid credentials or API unavailable.');
    } finally {
      this.loading.set(false);
    }
  }
}
