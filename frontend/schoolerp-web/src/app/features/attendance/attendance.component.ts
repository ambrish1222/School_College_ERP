import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-attendance',
  standalone: true,
  template: `
    <div class="page-header">
      <div>
        <h1>Student Attendance</h1>
        <p>Recent attendance sessions and shortage monitoring.</p>
      </div>
    </div>
    <div class="card">
      <table class="table">
        <thead><tr><th>Date</th><th>Section ID</th><th>Entries</th></tr></thead>
        <tbody>
          @for (s of sessions(); track s.id) {
            <tr><td>{{ s.date }}</td><td>#{{ s.sectionId }}</td><td>{{ s.entries?.length ?? 0 }}</td></tr>
          } @empty {
            <tr><td colspan="3" style="color:var(--muted)">No attendance sessions recorded yet.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `
})
export class AttendanceComponent {
  private readonly http = inject(HttpClient);
  readonly sessions = signal<any[]>([]);
  constructor() {
    this.http.get<any[]>(`${environment.apiBaseUrl}/attendance/sessions`).subscribe({ next: v => this.sessions.set(v) });
  }
}
