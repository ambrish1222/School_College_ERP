import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-attendance',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="page-header">
      <div>
        <h1>Student Attendance</h1>
        <p>Mark daily or period-wise attendance, review history, and monitor shortage alerts.</p>
      </div>
    </div>

    <div class="tabs">
      @if (auth.hasPermission('Attendance.Mark')) {
        <button class="tab" [class.active]="activeTab() === 'mark'" (click)="activeTab.set('mark')">Mark Attendance</button>
      }
      <button class="tab" [class.active]="activeTab() === 'history'" (click)="activeTab.set('history')">Session History ({{ sessions().length }})</button>
      <button class="tab" [class.active]="activeTab() === 'shortage'" (click)="activeTab.set('shortage'); loadShortage()">Shortage Report</button>
    </div>

    @switch (activeTab()) {
      @case ('mark') {
        <div class="card" style="margin-bottom:16px;">
          <div class="grid-4" style="gap:12px;">
            <div class="field">
              <label class="field-label">Campus</label>
              <select class="select" [(ngModel)]="markForm.campusId">
                @for (c of campuses(); track c.id) { <option [ngValue]="c.id">{{ c.name }}</option> }
              </select>
            </div>
            <div class="field">
              <label class="field-label">Academic Year</label>
              <select class="select" [(ngModel)]="markForm.academicYearId">
                @for (y of academicYears(); track y.id) { <option [ngValue]="y.id">{{ y.name }}</option> }
              </select>
            </div>
            <div class="field">
              <label class="field-label">Section</label>
              <select class="select" [(ngModel)]="markForm.sectionId">
                @for (s of sections(); track s.id) { <option [ngValue]="s.id">{{ s.name }}</option> }
              </select>
            </div>
            <div class="field">
              <label class="field-label">Date</label>
              <input class="input" type="date" [(ngModel)]="markForm.date" />
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Student Roll Call</h3>
              <p class="card-subtitle">Select status for each student and save</p>
            </div>
            <div class="row-actions">
              <button class="btn btn-outline btn-sm" (click)="setAll(1)">Mark All Present</button>
              <button class="btn btn-primary btn-sm" (click)="submitAttendance()" [disabled]="entries().length === 0">Save Attendance</button>
            </div>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Admission No</th><th>Student</th><th>Status</th><th>Remarks</th></tr></thead>
              <tbody>
                @for (e of entries(); track e.studentId) {
                  <tr>
                    <td><strong>{{ e.admissionNo }}</strong></td>
                    <td>{{ e.fullName }}</td>
                    <td>
                      <div class="row-actions">
                        <button type="button" class="btn btn-sm" [class.btn-success]="e.status === 1" [class.btn-outline]="e.status !== 1" (click)="e.status = 1">Present</button>
                        <button type="button" class="btn btn-sm" [class.btn-danger]="e.status === 2" [class.btn-outline]="e.status !== 2" (click)="e.status = 2">Absent</button>
                        <button type="button" class="btn btn-sm" [class.btn-primary]="e.status === 3" [class.btn-outline]="e.status !== 3" (click)="e.status = 3">Late</button>
                      </div>
                    </td>
                    <td><input class="input" style="max-width:220px;" [(ngModel)]="e.remarks" placeholder="Optional note" /></td>
                  </tr>
                } @empty {
                  <tr><td colspan="4" class="empty-state"><strong>No active students</strong>Admit students first to mark attendance.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      @case ('history') {
        <div class="card">
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Date</th><th>Section</th><th>Marked Entries</th></tr></thead>
              <tbody>
                @for (s of sessions(); track s.id) {
                  <tr>
                    <td><strong>{{ s.date }}</strong></td>
                    <td>{{ sectionName(s.sectionId) }}</td>
                    <td><span class="badge">{{ s.entries?.length ?? 0 }} students</span></td>
                  </tr>
                } @empty {
                  <tr><td colspan="3" class="empty-state"><strong>No attendance sessions yet</strong>Mark attendance in the first tab.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      @case ('shortage') {
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Attendance Shortage Report</h3>
              <p class="card-subtitle">Students below minimum attendance threshold</p>
            </div>
            <div style="display:flex; align-items:center; gap:8px;">
              <span style="font-size:12px; color:var(--muted);">Threshold %:</span>
              <input class="input" type="number" style="width:80px;" [(ngModel)]="threshold" (ngModelChange)="loadShortage()" />
            </div>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Student</th><th>Present</th><th>Total Sessions</th><th>Attendance %</th></tr></thead>
              <tbody>
                @for (r of shortage(); track r.studentId) {
                  <tr>
                    <td><strong>{{ studentName(r.studentId) }}</strong></td>
                    <td>{{ r.present }}</td>
                    <td>{{ r.total }}</td>
                    <td><span class="badge badge-danger">{{ r.percentage }}%</span></td>
                  </tr>
                } @empty {
                  <tr><td colspan="4" class="empty-state"><strong>No shortages found</strong>All students meet the {{ threshold }}% requirement.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
    }
  `
})
export class AttendanceComponent {
  private readonly http = inject(HttpClient);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly activeTab = signal<'mark' | 'history' | 'shortage'>(this.auth.hasPermission('Attendance.Mark') ? 'mark' : 'history');
  readonly sessions = signal<any[]>([]);
  readonly shortage = signal<any[]>([]);
  readonly campuses = signal<any[]>([]);
  readonly academicYears = signal<any[]>([]);
  readonly sections = signal<any[]>([]);
  readonly students = signal<any[]>([]);
  readonly entries = signal<any[]>([]);

  threshold = 75;
  markForm: any = {
    campusId: 1,
    academicYearId: 1,
    sectionId: 1,
    date: new Date().toISOString().slice(0, 10)
  };

  constructor() {
    this.loadLookups();
    this.loadSessions();
  }

  loadLookups() {
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/campuses`).subscribe(v => {
      this.campuses.set(v);
      if (v.length) this.markForm.campusId = v[0].id;
    });
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/academic-years`).subscribe(v => {
      this.academicYears.set(v);
      const curr = v.find(x => x.isCurrent) ?? v[0];
      if (curr) this.markForm.academicYearId = curr.id;
    });
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/sections`).subscribe(v => {
      this.sections.set(v);
      if (v.length) this.markForm.sectionId = v[0].id;
    });
    this.http.get<any>(`${environment.apiBaseUrl}/sis/students?pageSize=200`).subscribe(res => {
      const items = res.items ?? [];
      this.students.set(items);
      this.entries.set(items.map((s: any) => ({
        studentId: s.id,
        admissionNo: s.admissionNo,
        fullName: s.fullName,
        status: 1,
        remarks: ''
      })));
    });
  }

  loadSessions() {
    this.http.get<any[]>(`${environment.apiBaseUrl}/attendance/sessions`).subscribe(v => this.sessions.set(v));
  }

  loadShortage() {
    this.http.get<any[]>(`${environment.apiBaseUrl}/attendance/reports/shortage?thresholdPercent=${this.threshold}`)
      .subscribe(v => this.shortage.set(v));
  }

  sectionName(id: number) { return this.sections().find(s => s.id === id)?.name || `Section #${id}`; }
  studentName(id: number) { return this.students().find(s => s.id === id)?.fullName || `Student #${id}`; }

  setAll(status: number) {
    this.entries.update(list => list.map(e => ({ ...e, status })));
  }

  submitAttendance() {
    const payload = {
      ...this.markForm,
      entries: this.entries().map(e => ({ studentId: e.studentId, status: e.status, remarks: e.remarks || null }))
    };
    this.http.post(`${environment.apiBaseUrl}/attendance/sessions/mark`, payload).subscribe({
      next: () => {
        this.toast.success('Attendance saved.');
        this.loadSessions();
      },
      error: err => this.toast.error(err?.error?.title || 'Could not save attendance.')
    });
  }
}
