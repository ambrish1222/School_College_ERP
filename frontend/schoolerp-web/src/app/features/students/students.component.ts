import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-students',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="page-header">
      <div>
        <h1>Student Information System (SIS)</h1>
        <p>Searchable directory of enrolled students.</p>
      </div>
      <div style="display:flex; gap:8px;">
        <input class="input" style="width:240px;" [(ngModel)]="search" (ngModelChange)="load()" placeholder="Search name, admission no..." />
      </div>
    </div>

    <div class="card">
      <table class="table">
        <thead><tr><th>Admission No</th><th>Name</th><th>Mobile</th><th>Email</th><th>Status</th></tr></thead>
        <tbody>
          @for (s of students(); track s.id) {
            <tr>
              <td><strong>{{ s.admissionNo }}</strong></td>
              <td>{{ s.fullName }}</td>
              <td>{{ s.mobile || '-' }}</td>
              <td>{{ s.email || '-' }}</td>
              <td><span class="badge badge-success">{{ s.status }}</span></td>
            </tr>
          } @empty {
            <tr><td colspan="5" style="color:var(--muted)">No students found.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `
})
export class StudentsComponent {
  private readonly http = inject(HttpClient);
  readonly students = signal<any[]>([]);
  search = '';

  constructor() { this.load(); }

  load() {
    const q = this.search ? `?search=${encodeURIComponent(this.search)}` : '';
    this.http.get<any>(`${environment.apiBaseUrl}/sis/students${q}`).subscribe({
      next: res => this.students.set(res.items ?? []),
      error: () => this.students.set([])
    });
  }
}
