import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  role: string;
  tenantId?: number | null;
  tenantName?: string | null;
  institutionType?: string | null;
  subscriptionPlan?: string | null;
  permissions: string[];
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  user: AuthUser;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly TOKEN_KEY = 'schoolerp_access_token';
  private readonly REFRESH_KEY = 'schoolerp_refresh_token';
  private readonly USER_KEY = 'schoolerp_user';
  private readonly ACTIVE_TENANT_KEY = 'schoolerp_active_tenant_id';

  readonly currentUser = signal<AuthUser | null>(this.loadUser());
  readonly activeTenantId = signal<number | null>(this.loadActiveTenantId());
  readonly isAuthenticated = computed(() => !!this.currentUser() && !!this.getAccessToken());
  readonly isSuperAdmin = computed(() => this.currentUser()?.role?.toLowerCase() === 'superadmin');
  readonly isInstitutionAdmin = computed(() => {
    const role = this.currentUser()?.role?.toLowerCase();
    return role === 'institutionadmin' || role === 'admin';
  });

  private loadUser(): AuthUser | null {
    try {
      const raw = localStorage.getItem(this.USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  private loadActiveTenantId(): number | null {
    const raw = localStorage.getItem(this.ACTIVE_TENANT_KEY);
    return raw ? Number(raw) : null;
  }

  getAccessToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  getRefreshToken(): string | null {
    return localStorage.getItem(this.REFRESH_KEY);
  }

  hasPermission(permission: string): boolean {
    if (this.isSuperAdmin()) return true;
    const perms = this.currentUser()?.permissions ?? [];
    return perms.includes(permission);
  }

  setActiveTenant(tenantId: number | null) {
    this.activeTenantId.set(tenantId);
    if (tenantId) localStorage.setItem(this.ACTIVE_TENANT_KEY, String(tenantId));
    else localStorage.removeItem(this.ACTIVE_TENANT_KEY);
  }

  async login(email: string, password: string): Promise<AuthResponse> {
    const res = await firstValueFrom(
      this.http.post<AuthResponse>(`${environment.apiBaseUrl}/auth/login`, { email, password })
    );
    this.persistSession(res);
    return res;
  }

  async refresh(): Promise<AuthResponse | null> {
    const refreshToken = this.getRefreshToken();
    if (!refreshToken) return null;
    try {
      const res = await firstValueFrom(
        this.http.post<AuthResponse>(`${environment.apiBaseUrl}/auth/refresh`, { refreshToken })
      );
      this.persistSession(res);
      return res;
    } catch {
      this.clearSession();
      return null;
    }
  }

  async logout(): Promise<void> {
    const refreshToken = this.getRefreshToken();
    if (refreshToken) {
      try {
        await firstValueFrom(this.http.post(`${environment.apiBaseUrl}/auth/logout`, { refreshToken }));
      } catch {
        // Ignore network errors during logout
      }
    }
    this.clearSession();
  }

  private persistSession(res: AuthResponse) {
    localStorage.setItem(this.TOKEN_KEY, res.accessToken);
    localStorage.setItem(this.REFRESH_KEY, res.refreshToken);
    localStorage.setItem(this.USER_KEY, JSON.stringify(res.user));
    this.currentUser.set(res.user);
  }

  private clearSession() {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.REFRESH_KEY);
    localStorage.removeItem(this.USER_KEY);
    localStorage.removeItem(this.ACTIVE_TENANT_KEY);
    this.currentUser.set(null);
    this.activeTenantId.set(null);
  }
}
