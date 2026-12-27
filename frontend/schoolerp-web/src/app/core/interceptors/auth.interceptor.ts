import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.getAccessToken();
  const tenantId = auth.activeTenantId();

  let headers = req.headers;
  if (token) {
    headers = headers.set('Authorization', `Bearer ${token}`);
  }
  if (auth.isSuperAdmin() && tenantId) {
    headers = headers.set('X-Tenant-Id', String(tenantId));
  }

  return next(req.clone({ headers }));
};
