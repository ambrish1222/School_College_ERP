import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-communication',
  standalone: true,
  imports: [FormsModule, DatePipe],
  template: `
    <div class="page-header">
      <div>
        <h1>Communication &amp; Circulars</h1>
        <p>Publish notices to students, parents, and staff.</p>
      </div>
    </div>

    <div class="card" style="margin-bottom: 18px;">
      <h3 style="margin-top:0">Publish Circular</h3>
      <form style="display:grid; gap:10px;" (ngSubmit)="publish()">
        <div class="grid-2">
          <input class="input" [(ngModel)]="form.title" name="title" placeholder="Circular Title" required />
          <select class="select" [(ngModel)]="form.audience" name="audience">
            <option value="All">All</option>
            <option value="Students">Students</option>
            <option value="Parents">Parents</option>
            <option value="Staff">Staff</option>
          </select>
        </div>
        <textarea class="textarea" rows="3" [(ngModel)]="form.body" name="body" placeholder="Message body..." required></textarea>
        <div><button class="btn btn-primary" type="submit">Publish</button></div>
      </form>
    </div>

    <div class="card">
      <table class="table">
        <thead><tr><th>Title</th><th>Audience</th><th>Published</th></tr></thead>
        <tbody>
          @for (c of circulars(); track c.id) {
            <tr><td><strong>{{ c.title }}</strong></td><td><span class="badge">{{ c.audience }}</span></td><td>{{ c.publishedAt | date:'medium' }}</td></tr>
          } @empty {
            <tr><td colspan="3" style="color:var(--muted)">No circulars published yet.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `
})
export class CommunicationComponent {
  private readonly http = inject(HttpClient);
  readonly circulars = signal<any[]>([]);
  form = { title: '', body: '', audience: 'All' };

  constructor() { this.load(); }

  load() {
    this.http.get<any[]>(`${environment.apiBaseUrl}/communication/circulars`).subscribe({ next: v => this.circulars.set(v) });
  }

  publish() {
    this.http.post(`${environment.apiBaseUrl}/communication/circulars`, this.form).subscribe(() => {
      this.form = { title: '', body: '', audience: 'All' };
      this.load();
    });
  }
}
