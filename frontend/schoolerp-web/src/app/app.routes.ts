import { Routes } from '@angular/router';
import { adminMenuGuard, authGuard } from './core/guards/auth.guard';
import { ShellComponent } from './core/layout/shell.component';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login.component').then(m => m.LoginComponent)
  },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    canActivateChild: [adminMenuGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent)
      },
      {
        path: 'super-admin',
        loadComponent: () => import('./features/settings/super-admin.component').then(m => m.SuperAdminComponent)
      },
      {
        path: 'masters',
        loadComponent: () => import('./features/settings/masters.component').then(m => m.MastersComponent)
      },
      {
        path: 'users-roles',
        loadComponent: () => import('./features/settings/users-roles.component').then(m => m.UsersRolesComponent)
      },
      {
        path: 'admissions',
        loadComponent: () => import('./features/admission/admissions.component').then(m => m.AdmissionsComponent)
      },
      {
        path: 'students',
        loadComponent: () => import('./features/students/students.component').then(m => m.StudentsComponent)
      },
      {
        path: 'fees',
        loadComponent: () => import('./features/fees/fees.component').then(m => m.FeesComponent)
      },
      {
        path: 'attendance',
        loadComponent: () => import('./features/attendance/attendance.component').then(m => m.AttendanceComponent)
      },
      {
        path: 'timetable',
        loadComponent: () => import('./features/timetable/timetable.component').then(m => m.TimetableComponent)
      },
      {
        path: 'communication',
        loadComponent: () => import('./features/communication/communication.component').then(m => m.CommunicationComponent)
      }
    ]
  },
  { path: '**', redirectTo: '' }
];
