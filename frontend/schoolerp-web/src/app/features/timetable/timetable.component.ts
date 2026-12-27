import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-timetable',
  standalone: true,
  template: `
    <div class="page-header">
      <div>
        <h1>Timetable</h1>
        <p>Clash-checked weekly schedule across sections, faculty, and rooms.</p>
      </div>
    </div>
    <div class="card">
      <table class="table">
        <thead><tr><th>Day</th><th>Period ID</th><th>Section ID</th><th>Subject ID</th><th>Room</th></tr></thead>
        <tbody>
          @for (t of entries(); track t.id) {
            <tr><td>{{ t.dayOfWeek }}</td><td>#{{ t.periodId }}</td><td>#{{ t.sectionId }}</td><td>#{{ t.subjectId }}</td><td>{{ t.roomNo || '-' }}</td></tr>
          } @empty {
            <tr><td colspan="5" style="color:var(--muted)">No timetable entries configured yet.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `
})
export class TimetableComponent {
  private readonly http = inject(HttpClient);
  readonly entries = signal<any[]>([]);
  constructor() {
    this.http.get<any[]>(`${environment.apiBaseUrl}/timetable`).subscribe({ next: v => this.entries.set(v) });
  }
}
