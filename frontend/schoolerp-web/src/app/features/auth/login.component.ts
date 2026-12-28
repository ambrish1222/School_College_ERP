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
      background:
        radial-gradient(circle at 18% 20%, rgba(59, 130, 246, 0.25) 0%, transparent 45%),
        radial-gradient(circle at 82% 80%, rgba(99, 102, 241, 0.22) 0%, transparent 45%),
        linear-gradient(135deg, #090f1e 0%, #0f172a 48%, #172554 100%);
      padding: 20px;
    }
    .login-card {
      width: 100%; max-width: 430px; padding: 36px;
      border-radius: 18px;
      box-shadow: 0 24px 60px rgba(2, 6, 23, 0.45);
      border: 1px solid rgba(255, 255, 255, 0.14);
    }
    .brand-row { display: flex; align-items: center; gap: 14px; margin-bottom: 26px; }
    .logo {
      width: 46px; height: 46px; border-radius: 12px;
      background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%);
      color: #fff; font-weight: 800; display: grid; place-items: center; font-size: 18px;
      box-shadow: 0 8px 18px rgba(37, 99, 235, 0.35);
    }
    h1 { margin: 0; font-size: 23px; letter-spacing: -0.02em; }
    p { margin: 3px 0 0; color: var(--muted); font-size: 13px; }
    label { display: block; font-size: 12px; font-weight: 600; color: var(--text-secondary); margin: 14px 0 6px; }
    .submit-btn { width: 100%; justify-content: center; margin-top: 22px; padding: 11px; font-size: 14px; }
    .error-box { background: var(--danger-soft); color: #991b1b; padding: 10px 12px; border-radius: 9px; font-size: 13px; border: 1px solid rgba(220,38,38,0.2); }
    .hint {
      margin-top: 22px; padding: 12px 14px; border-radius: 10px;
      background: var(--surface-alt); border: 1px solid var(--border);
      font-size: 11.5px; color: var(--muted); display: grid; gap: 5px;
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
      this.router.navigateByUrl('/dashboard');
    } catch (err: any) {
      this.error.set(err?.error?.title || 'Invalid credentials or API unavailable.');
    } finally {
      this.loading.set(false);
    }
  }
}
