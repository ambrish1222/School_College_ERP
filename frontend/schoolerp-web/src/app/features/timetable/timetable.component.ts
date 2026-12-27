import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-timetable',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="page-header">
      <div>
        <h1>Timetable &amp; Bell Schedule</h1>
        <p>Clash-checked weekly timetable across sections, faculty, and classrooms.</p>
      </div>
      @if (auth.hasPermission('Timetable.Manage')) {
        <div class="header-actions">
          @if (activeTab() === 'schedule') {
            <button class="btn btn-primary" (click)="showEntryModal.set(true)">+ Add Class Slot</button>
          } @else {
            <button class="btn btn-primary" (click)="showPeriodModal.set(true)">+ Add Period</button>
          }
        </div>
      }
    </div>

    <div class="tabs">
      <button class="tab" [class.active]="activeTab() === 'schedule'" (click)="activeTab.set('schedule')">Weekly Schedule</button>
      <button class="tab" [class.active]="activeTab() === 'periods'" (click)="activeTab.set('periods')">Bell Periods ({{ periods().length }})</button>
    </div>

    @if (activeTab() === 'schedule') {
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Class Schedule</h3>
          <select class="select" style="width:220px;" [(ngModel)]="filterSectionId" (ngModelChange)="loadEntries()">
            <option [ngValue]="null">All Sections</option>
            @for (s of sections(); track s.id) { <option [ngValue]="s.id">Section {{ s.name }}</option> }
          </select>
        </div>

        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Day</th><th>Period</th><th>Section</th><th>Subject</th><th>Room</th></tr></thead>
            <tbody>
              @for (t of entries(); track t.id) {
                <tr>
                  <td><strong>{{ dayLabel(t.dayOfWeek) }}</strong></td>
                  <td>{{ periodLabel(t.periodId) }}</td>
                  <td>{{ sectionName(t.sectionId) }}</td>
                  <td><span class="badge">{{ subjectName(t.subjectId) }}</span></td>
                  <td>{{ t.roomNo || '—' }}</td>
                </tr>
              } @empty {
                <tr><td colspan="5" class="empty-state"><strong>No timetable slots yet</strong>Configure bell periods and add class slots.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    } @else {
      <div class="card">
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>No</th><th>Name</th><th>Start</th><th>End</th><th>Type</th></tr></thead>
            <tbody>
              @for (p of periods(); track p.id) {
                <tr>
                  <td><strong>#{{ p.periodNo }}</strong></td>
                  <td>{{ p.name }}</td>
                  <td>{{ p.startTime }}</td>
                  <td>{{ p.endTime }}</td>
                  <td><span class="badge" [class.badge-warning]="p.isBreak">{{ p.isBreak ? 'Break' : 'Class' }}</span></td>
                </tr>
              } @empty {
                <tr><td colspan="5" class="empty-state"><strong>No bell periods configured</strong>Add periods (e.g. Period 1, 09:00–09:45).</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    }

    @if (showPeriodModal()) {
      <div class="modal-backdrop" (click)="showPeriodModal.set(false)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header"><h3>Add Bell Period</h3><button class="btn btn-ghost btn-sm" (click)="showPeriodModal.set(false)">✕</button></div>
          <form (ngSubmit)="createPeriod()">
            <div style="display:grid; gap:12px;">
              <div class="grid-2" style="gap:10px;">
                <div class="field"><label class="field-label">Period No *</label><input class="input" type="number" [(ngModel)]="periodForm.periodNo" name="pNo" required /></div>
                <div class="field"><label class="field-label">Name *</label><input class="input" [(ngModel)]="periodForm.name" name="pName" placeholder="e.g. Period 1" required /></div>
              </div>
              <div class="grid-2" style="gap:10px;">
                <div class="field"><label class="field-label">Start Time *</label><input class="input" type="time" [(ngModel)]="periodForm.startTime" name="pStart" required /></div>
                <div class="field"><label class="field-label">End Time *</label><input class="input" type="time" [(ngModel)]="periodForm.endTime" name="pEnd" required /></div>
              </div>
              <label style="display:flex; align-items:center; gap:8px; font-size:13px;">
                <input type="checkbox" [(ngModel)]="periodForm.isBreak" name="pBreak" /> Break / Recess
              </label>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" (click)="showPeriodModal.set(false)">Cancel</button>
              <button type="submit" class="btn btn-primary">Save Period</button>
            </div>
          </form>
        </div>
      </div>
    }

    @if (showEntryModal()) {
      <div class="modal-backdrop" (click)="showEntryModal.set(false)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header"><h3>Add Timetable Slot</h3><button class="btn btn-ghost btn-sm" (click)="showEntryModal.set(false)">✕</button></div>
          <form (ngSubmit)="createEntry()">
            <div style="display:grid; gap:12px;">
              <div class="grid-2" style="gap:10px;">
                <div class="field">
                  <label class="field-label">Day *</label>
                  <select class="select" [(ngModel)]="entryForm.dayOfWeek" name="eDay">
                    <option [ngValue]="1">Monday</option>
                    <option [ngValue]="2">Tuesday</option>
                    <option [ngValue]="3">Wednesday</option>
                    <option [ngValue]="4">Thursday</option>
                    <option [ngValue]="5">Friday</option>
                    <option [ngValue]="6">Saturday</option>
                  </select>
                </div>
                <div class="field">
                  <label class="field-label">Period *</label>
                  <select class="select" [(ngModel)]="entryForm.periodId" name="ePer" required>
                    @for (p of periods(); track p.id) { <option [ngValue]="p.id">{{ p.name }} ({{ p.startTime }})</option> }
                  </select>
                </div>
              </div>
              <div class="grid-2" style="gap:10px;">
                <div class="field">
                  <label class="field-label">Section *</label>
                  <select class="select" [(ngModel)]="entryForm.sectionId" name="eSec" required>
                    @for (s of sections(); track s.id) { <option [ngValue]="s.id">{{ s.name }}</option> }
                  </select>
                </div>
                <div class="field">
                  <label class="field-label">Subject *</label>
                  <select class="select" [(ngModel)]="entryForm.subjectId" name="eSub" required>
                    @for (sub of subjects(); track sub.id) { <option [ngValue]="sub.id">{{ sub.name }}</option> }
                  </select>
                </div>
              </div>
              <div class="field"><label class="field-label">Room No</label><input class="input" [(ngModel)]="entryForm.roomNo" name="eRoom" placeholder="e.g. 204" /></div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" (click)="showEntryModal.set(false)">Cancel</button>
              <button type="submit" class="btn btn-primary">Save Slot</button>
            </div>
          </form>
        </div>
      </div>
    }
  `
})
export class TimetableComponent {
  private readonly http = inject(HttpClient);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly activeTab = signal<'schedule' | 'periods'>('schedule');
  readonly entries = signal<any[]>([]);
  readonly periods = signal<any[]>([]);
  readonly sections = signal<any[]>([]);
  readonly subjects = signal<any[]>([]);

  readonly showPeriodModal = signal(false);
  readonly showEntryModal = signal(false);
  filterSectionId: number | null = null;

  periodForm: any = { campusId: 1, periodNo: 1, name: 'Period 1', startTime: '09:00', endTime: '09:45', isBreak: false };
  entryForm: any = { campusId: 1, academicYearId: 1, sectionId: 0, subjectId: 0, facultyUserId: null, dayOfWeek: 1, periodId: 0, roomNo: '' };

  constructor() {
    this.loadLookups();
    this.loadEntries();
  }

  loadLookups() {
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/campuses`).subscribe(v => {
      if (v.length) { this.periodForm.campusId = v[0].id; this.entryForm.campusId = v[0].id; }
    });
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/academic-years`).subscribe(v => {
      const curr = v.find(x => x.isCurrent) ?? v[0];
      if (curr) this.entryForm.academicYearId = curr.id;
    });
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/sections`).subscribe(v => {
      this.sections.set(v);
      if (v.length) this.entryForm.sectionId = v[0].id;
    });
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/subjects`).subscribe(v => {
      this.subjects.set(v);
      if (v.length) this.entryForm.subjectId = v[0].id;
    });
    this.http.get<any[]>(`${environment.apiBaseUrl}/timetable/periods`).subscribe(v => {
      this.periods.set(v);
      if (v.length) this.entryForm.periodId = v[0].id;
    });
  }

  loadEntries() {
    const q = this.filterSectionId ? `?sectionId=${this.filterSectionId}` : '';
    this.http.get<any[]>(`${environment.apiBaseUrl}/timetable${q}`).subscribe(v => this.entries.set(v));
  }

  dayLabel(d: number) { return ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][d] || `Day ${d}`; }
  periodLabel(id: number) { const p = this.periods().find(x => x.id === id); return p ? `${p.name} (${p.startTime})` : `#${id}`; }
  sectionName(id: number) { return this.sections().find(s => s.id === id)?.name || `#${id}`; }
  subjectName(id: number) { return this.subjects().find(s => s.id === id)?.name || `#${id}`; }

  createPeriod() {
    const payload = {
      ...this.periodForm,
      startTime: this.periodForm.startTime.length === 5 ? `${this.periodForm.startTime}:00` : this.periodForm.startTime,
      endTime: this.periodForm.endTime.length === 5 ? `${this.periodForm.endTime}:00` : this.periodForm.endTime
    };
    this.http.post(`${environment.apiBaseUrl}/timetable/periods`, payload).subscribe({
      next: () => {
        this.toast.success('Period added.');
        this.showPeriodModal.set(false);
        this.loadLookups();
      },
      error: err => this.toast.error(err?.error?.title || 'Could not add period.')
    });
  }

  createEntry() {
    this.http.post(`${environment.apiBaseUrl}/timetable`, this.entryForm).subscribe({
      next: () => {
        this.toast.success('Class slot scheduled.');
        this.showEntryModal.set(false);
        this.loadEntries();
      },
      error: err => this.toast.error(err?.error?.title || 'Schedule clash detected.')
    });
  }
}
