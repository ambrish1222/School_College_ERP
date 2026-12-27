import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-students',
  standalone: true,
  imports: [FormsModule, DatePipe],
  template: `
    <div class="page-header">
      <div>
        <h1>Student Information System (SIS)</h1>
        <p>Searchable student directory, enrollments, guardians, and direct admission.</p>
      </div>
      <div class="header-actions">
        <input class="input" style="width:240px;" [(ngModel)]="search" (ngModelChange)="load()" placeholder="Search name, admission no, phone..." />
        @if (auth.hasPermission('Students.Manage')) {
          <button class="btn btn-primary" (click)="showAdd.set(true)">+ Add Student</button>
        }
      </div>
    </div>

    <div class="card">
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Admission No</th><th>Name</th><th>Mobile</th><th>Email</th><th>DOB</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            @for (s of students(); track s.id) {
              <tr>
                <td><strong>{{ s.admissionNo }}</strong></td>
                <td><strong>{{ s.fullName }}</strong></td>
                <td>{{ s.mobile || '—' }}</td>
                <td>{{ s.email || '—' }}</td>
                <td>{{ s.dateOfBirth || '—' }}</td>
                <td><span class="badge badge-success">{{ s.status }}</span></td>
                <td>
                  <button class="btn btn-outline btn-sm" (click)="viewStudent(s.id)">View Profile</button>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7" class="empty-state"><strong>No students found</strong>Admit students via Admissions or click "+ Add Student".</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    @if (showAdd()) {
      <div class="modal-backdrop" (click)="showAdd.set(false)">
        <div class="modal modal-lg" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>Add Student</h3>
            <button class="btn btn-ghost btn-sm" (click)="showAdd.set(false)">✕</button>
          </div>
          <form (ngSubmit)="createStudent()">
            <div class="grid-2" style="gap:12px;">
              <div class="field">
                <label class="field-label">Campus *</label>
                <select class="select" [(ngModel)]="form.campusId" name="stCampus" required>
                  @for (c of campuses(); track c.id) { <option [ngValue]="c.id">{{ c.name }}</option> }
                </select>
              </div>
              <div class="field">
                <label class="field-label">Academic Year *</label>
                <select class="select" [(ngModel)]="form.academicYearId" name="stYear" required>
                  @for (y of academicYears(); track y.id) { <option [ngValue]="y.id">{{ y.name }}</option> }
                </select>
              </div>
              <div class="field">
                <label class="field-label">Program / Class *</label>
                <select class="select" [(ngModel)]="form.programId" name="stProg" required>
                  @for (p of programs(); track p.id) { <option [ngValue]="p.id">{{ p.name }}</option> }
                </select>
              </div>
              <div class="field">
                <label class="field-label">Section</label>
                <select class="select" [(ngModel)]="form.sectionId" name="stSec">
                  <option [ngValue]="null">Unassigned</option>
                  @for (sec of sections(); track sec.id) { <option [ngValue]="sec.id">{{ sec.name }}</option> }
                </select>
              </div>
              <div class="field"><label class="field-label">First Name *</label><input class="input" [(ngModel)]="form.firstName" name="stFirst" required /></div>
              <div class="field"><label class="field-label">Last Name</label><input class="input" [(ngModel)]="form.lastName" name="stLast" /></div>
              <div class="field"><label class="field-label">Date of Birth *</label><input class="input" type="date" [(ngModel)]="form.dateOfBirth" name="stDob" required /></div>
              <div class="field">
                <label class="field-label">Gender</label>
                <select class="select" [(ngModel)]="form.gender" name="stGender">
                  <option [ngValue]="1">Male</option>
                  <option [ngValue]="2">Female</option>
                  <option [ngValue]="3">Other</option>
                </select>
              </div>
              <div class="field"><label class="field-label">Mobile</label><input class="input" [(ngModel)]="form.mobile" name="stMobile" /></div>
              <div class="field"><label class="field-label">Email</label><input class="input" type="email" [(ngModel)]="form.email" name="stEmail" /></div>
              <div class="field"><label class="field-label">Guardian Name</label><input class="input" [(ngModel)]="form.guardianName" name="stGName" /></div>
              <div class="field"><label class="field-label">Guardian Phone</label><input class="input" [(ngModel)]="form.guardianPhone" name="stGPhone" /></div>
              <div class="field" style="grid-column: 1 / -1;"><label class="field-label">Address</label><input class="input" [(ngModel)]="form.address" name="stAddr" /></div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" (click)="showAdd.set(false)">Cancel</button>
              <button type="submit" class="btn btn-primary">Save Student</button>
            </div>
          </form>
        </div>
      </div>
    }

    @if (selectedStudent(); as st) {
      <div class="modal-backdrop" (click)="selectedStudent.set(null)">
        <div class="modal modal-lg" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>{{ st.firstName }} {{ st.lastName || '' }} ({{ st.admissionNo }})</h3>
            <button class="btn btn-ghost btn-sm" (click)="selectedStudent.set(null)">✕</button>
          </div>
          <div class="grid-2" style="gap:14px; margin-bottom:16px;">
            <div><strong>Date of Birth:</strong> {{ st.dateOfBirth }}</div>
            <div><strong>Admission Date:</strong> {{ st.admissionDate | date:'mediumDate' }}</div>
            <div><strong>Mobile:</strong> {{ st.mobile || '—' }}</div>
            <div><strong>Email:</strong> {{ st.email || '—' }}</div>
            <div style="grid-column: 1 / -1;"><strong>Address:</strong> {{ st.address || '—' }}</div>
          </div>

          <h4 style="margin: 12px 0 8px;">Guardians</h4>
          <div class="table-wrap" style="margin-bottom:14px;">
            <table class="table">
              <thead><tr><th>Name</th><th>Relation</th><th>Phone</th></tr></thead>
              <tbody>
                @for (sg of st.studentGuardians ?? []; track sg.id) {
                  <tr><td>{{ sg.guardian?.fullName }}</td><td>{{ sg.guardian?.relation }}</td><td>{{ sg.guardian?.phone }}</td></tr>
                } @empty {
                  <tr><td colspan="3" style="color:var(--muted);">No guardians linked.</td></tr>
                }
              </tbody>
            </table>
          </div>

          <div class="modal-footer">
            @if (auth.hasPermission('Students.Manage')) {
              <button class="btn btn-danger btn-sm" (click)="deleteStudent(st.id)">Archive Student</button>
            }
            <button class="btn btn-outline" (click)="selectedStudent.set(null)">Close</button>
          </div>
        </div>
      </div>
    }
  `
})
export class StudentsComponent {
  private readonly http = inject(HttpClient);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly students = signal<any[]>([]);
  readonly campuses = signal<any[]>([]);
  readonly academicYears = signal<any[]>([]);
  readonly programs = signal<any[]>([]);
  readonly sections = signal<any[]>([]);
  readonly showAdd = signal(false);
  readonly selectedStudent = signal<any | null>(null);

  search = '';
  form: any = {
    campusId: 1, academicYearId: 1, programId: 0, sectionId: null,
    firstName: '', lastName: '', dateOfBirth: '2012-01-01', gender: 1,
    mobile: '', email: '', address: '', guardianName: '', guardianPhone: ''
  };

  constructor() {
    this.loadLookups();
    this.load();
  }

  loadLookups() {
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/campuses`).subscribe(v => {
      this.campuses.set(v);
      if (v.length) this.form.campusId = v[0].id;
    });
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/academic-years`).subscribe(v => {
      this.academicYears.set(v);
      const curr = v.find(x => x.isCurrent) ?? v[0];
      if (curr) this.form.academicYearId = curr.id;
    });
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/programs`).subscribe(v => {
      this.programs.set(v);
      if (v.length) this.form.programId = v[0].id;
    });
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/sections`).subscribe(v => this.sections.set(v));
  }

  load() {
    const q = this.search ? `?search=${encodeURIComponent(this.search)}` : '';
    this.http.get<any>(`${environment.apiBaseUrl}/sis/students${q}`).subscribe({
      next: res => this.students.set(res.items ?? []),
      error: () => this.students.set([])
    });
  }

  createStudent() {
    this.http.post(`${environment.apiBaseUrl}/sis/students`, this.form).subscribe({
      next: () => {
        this.toast.success('Student admitted.');
        this.form = { ...this.form, firstName: '', lastName: '', mobile: '', email: '', address: '', guardianName: '', guardianPhone: '' };
        this.showAdd.set(false);
        this.load();
      },
      error: err => this.toast.error(err?.error?.title || 'Could not create student.')
    });
  }

  viewStudent(id: number) {
    this.http.get<any>(`${environment.apiBaseUrl}/sis/students/${id}`).subscribe({
      next: st => this.selectedStudent.set(st),
      error: () => this.toast.error('Could not load student profile.')
    });
  }

  deleteStudent(id: number) {
    if (!confirm('Archive this student record?')) return;
    this.http.delete(`${environment.apiBaseUrl}/sis/students/${id}`).subscribe({
      next: () => {
        this.toast.info('Student archived.');
        this.selectedStudent.set(null);
        this.load();
      },
      error: () => this.toast.error('Failed to archive student.')
    });
  }
}
