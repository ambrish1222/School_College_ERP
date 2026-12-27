import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-communication',
  standalone: true,
  imports: [FormsModule, DatePipe],
  template: `
    <div class="page-header">
      <div>
        <h1>Communication &amp; Circulars</h1>
        <p>Publish announcements to students, parents, and staff, and review delivery logs.</p>
      </div>
      @if (auth.hasPermission('Communication.Send')) {
        <button class="btn btn-primary" (click)="showPublish.set(true)">+ Publish Circular</button>
      }
    </div>

    <div class="tabs">
      <button class="tab" [class.active]="activeTab() === 'circulars'" (click)="activeTab.set('circulars')">Circulars ({{ circulars().length }})</button>
      <button class="tab" [class.active]="activeTab() === 'logs'" (click)="activeTab.set('logs')">Message Logs ({{ logs().length }})</button>
    </div>

    @if (activeTab() === 'circulars') {
      <div style="display:grid; gap:12px;">
        @for (c of circulars(); track c.id) {
          <div class="card">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; margin-bottom:8px;">
              <div>
                <h3 class="card-title">{{ c.title }}</h3>
                <div style="font-size:12px; color:var(--muted); margin-top:2px;">Published {{ c.publishedAt | date:'medium' }}</div>
              </div>
              <span class="badge">{{ c.audience }}</span>
            </div>
            <p style="margin:0; font-size:13px; color:var(--text-secondary); white-space:pre-line;">{{ c.body }}</p>
          </div>
        } @empty {
          <div class="card empty-state"><strong>No circulars published yet</strong>Click "+ Publish Circular" to send your first notice.</div>
        }
      </div>
    } @else {
      <div class="card">
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Channel</th><th>Recipient</th><th>Status</th><th>Sent At</th></tr></thead>
            <tbody>
              @for (m of logs(); track m.id) {
                <tr>
                  <td><span class="badge">{{ m.channel }}</span></td>
                  <td>{{ m.recipient }}</td>
                  <td><span class="badge badge-success">{{ m.status }}</span></td>
                  <td>{{ m.sentAt | date:'medium' }}</td>
                </tr>
              } @empty {
                <tr><td colspan="4" class="empty-state"><strong>No message logs</strong>SMS/Email/WhatsApp dispatches appear here.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    }

    @if (showPublish()) {
      <div class="modal-backdrop" (click)="showPublish.set(false)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header"><h3>Publish Circular</h3><button class="btn btn-ghost btn-sm" (click)="showPublish.set(false)">✕</button></div>
          <form (ngSubmit)="publish()">
            <div style="display:grid; gap:12px;">
              <div class="field"><label class="field-label">Title *</label><input class="input" [(ngModel)]="form.title" name="cTitle" required /></div>
              <div class="field">
                <label class="field-label">Audience</label>
                <select class="select" [(ngModel)]="form.audience" name="cAudience">
                  <option value="All">All</option>
                  <option value="Students">Students</option>
                  <option value="Parents">Parents</option>
                  <option value="Staff">Staff</option>
                </select>
              </div>
              <div class="field"><label class="field-label">Message *</label><textarea class="textarea" rows="4" [(ngModel)]="form.body" name="cBody" required></textarea></div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" (click)="showPublish.set(false)">Cancel</button>
              <button type="submit" class="btn btn-primary">Publish Now</button>
            </div>
          </form>
        </div>
      </div>
    }
  `
})
export class CommunicationComponent {
  private readonly http = inject(HttpClient);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly activeTab = signal<'circulars' | 'logs'>('circulars');
  readonly circulars = signal<any[]>([]);
  readonly logs = signal<any[]>([]);
  readonly showPublish = signal(false);

  form = { title: '', body: '', audience: 'All' };

  constructor() { this.load(); }

  load() {
    this.http.get<any[]>(`${environment.apiBaseUrl}/communication/circulars`).subscribe(v => this.circulars.set(v));
    this.http.get<any[]>(`${environment.apiBaseUrl}/communication/logs`).subscribe(v => this.logs.set(v));
  }

  publish() {
    this.http.post(`${environment.apiBaseUrl}/communication/circulars`, this.form).subscribe({
      next: () => {
        this.toast.success('Circular published.');
        this.form = { title: '', body: '', audience: 'All' };
        this.showPublish.set(false);
        this.load();
      },
      error: () => this.toast.error('Failed to publish circular.')
    });
  }
}
