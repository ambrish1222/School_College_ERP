import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

type MasterTab = 'campuses' | 'years' | 'programs' | 'sections' | 'subjects';

@Component({
  selector: 'app-masters',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="page-header">
      <div>
        <h1>Institution Masters</h1>
        <p>Configure campuses, academic years, classes/programs, sections, and subjects.</p>
      </div>
      @if (canManage()) {
        <button class="btn btn-primary" (click)="openAddModal()">+ Add {{ tabLabel() }}</button>
      }
    </div>

    <div class="tabs">
      <button class="tab" [class.active]="activeTab() === 'campuses'" (click)="activeTab.set('campuses')">Campuses ({{ campuses().length }})</button>
      <button class="tab" [class.active]="activeTab() === 'years'" (click)="activeTab.set('years')">Academic Years ({{ academicYears().length }})</button>
      <button class="tab" [class.active]="activeTab() === 'programs'" (click)="activeTab.set('programs')">Programs / Classes ({{ programs().length }})</button>
      <button class="tab" [class.active]="activeTab() === 'sections'" (click)="activeTab.set('sections')">Sections ({{ sections().length }})</button>
      <button class="tab" [class.active]="activeTab() === 'subjects'" (click)="activeTab.set('subjects')">Subjects ({{ subjects().length }})</button>
    </div>

    @switch (activeTab()) {
      @case ('campuses') {
        <div class="card">
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Code</th><th>Name</th><th>Phone</th><th>Address</th></tr></thead>
              <tbody>
                @for (c of campuses(); track c.id) {
                  <tr>
                    <td><strong>{{ c.code }}</strong></td>
                    <td>{{ c.name }}</td>
                    <td>{{ c.phone || '—' }}</td>
                    <td>{{ c.address || '—' }}</td>
                  </tr>
                } @empty {
                  <tr><td colspan="4" class="empty-state"><strong>No campuses configured</strong>Add your main or branch campus.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      @case ('years') {
        <div class="card">
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Academic Year</th><th>Start Date</th><th>End Date</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                @for (ay of academicYears(); track ay.id) {
                  <tr>
                    <td><strong>{{ ay.name }}</strong></td>
                    <td>{{ ay.startDate }}</td>
                    <td>{{ ay.endDate }}</td>
                    <td>
                      @if (ay.isCurrent) { <span class="badge badge-success">Current</span> }
                      @else { <span class="badge badge-neutral">Inactive</span> }
                    </td>
                    <td>
                      @if (!ay.isCurrent && canManage()) {
                        <button class="btn btn-outline btn-sm" (click)="setCurrentYear(ay.id)">Set as Current</button>
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="5" class="empty-state"><strong>No academic years</strong>Create an academic year to begin admissions and enrollments.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      @case ('programs') {
        <div class="card">
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Code</th><th>Name</th><th>Campus</th><th>Order</th></tr></thead>
              <tbody>
                @for (p of programs(); track p.id) {
                  <tr>
                    <td><strong>{{ p.code }}</strong></td>
                    <td>{{ p.name }}</td>
                    <td>{{ campusName(p.campusId) }}</td>
                    <td>{{ p.sortOrder }}</td>
                  </tr>
                } @empty {
                  <tr><td colspan="4" class="empty-state"><strong>No programs or classes</strong>Add grades/classes or degree programs.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      @case ('sections') {
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Sections</h3>
            <select class="select" style="width:220px;" [(ngModel)]="filterProgramId">
              <option [ngValue]="null">All Programs</option>
              @for (p of programs(); track p.id) {
                <option [ngValue]="p.id">{{ p.name }}</option>
              }
            </select>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Section</th><th>Program</th><th>Capacity</th><th>Room</th></tr></thead>
              <tbody>
                @for (s of filteredSections(); track s.id) {
                  <tr>
                    <td><strong>{{ s.name }}</strong></td>
                    <td>{{ programName(s.programId) }}</td>
                    <td>{{ s.capacity }}</td>
                    <td>{{ s.roomNo || '—' }}</td>
                  </tr>
                } @empty {
                  <tr><td colspan="4" class="empty-state"><strong>No sections found</strong>Create sections (e.g. A, B) under each program.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      @case ('subjects') {
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Subjects</h3>
            <select class="select" style="width:220px;" [(ngModel)]="filterProgramId">
              <option [ngValue]="null">All Programs</option>
              @for (p of programs(); track p.id) {
                <option [ngValue]="p.id">{{ p.name }}</option>
              }
            </select>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Code</th><th>Subject Name</th><th>Program</th><th>Type</th></tr></thead>
              <tbody>
                @for (s of filteredSubjects(); track s.id) {
                  <tr>
                    <td><strong>{{ s.code }}</strong></td>
                    <td>{{ s.name }}</td>
                    <td>{{ s.programId ? programName(s.programId) : 'Common' }}</td>
                    <td><span class="badge" [class.badge-warning]="s.isElective">{{ s.isElective ? 'Elective' : 'Core' }}</span></td>
                  </tr>
                } @empty {
                  <tr><td colspan="4" class="empty-state"><strong>No subjects found</strong>Add subjects for your classes or departments.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
    }

    @if (showModal()) {
      <div class="modal-backdrop" (click)="showModal.set(false)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>Add {{ tabLabel() }}</h3>
            <button class="btn btn-ghost btn-sm" (click)="showModal.set(false)">✕</button>
          </div>

          @switch (activeTab()) {
            @case ('campuses') {
              <form (ngSubmit)="saveCampus()">
                <div style="display:grid; gap:12px;">
                  <div class="field"><label class="field-label">Campus Name *</label><input class="input" [(ngModel)]="campusForm.name" name="cName" required /></div>
                  <div class="field"><label class="field-label">Code *</label><input class="input" [(ngModel)]="campusForm.code" name="cCode" placeholder="e.g. MAIN" required /></div>
                  <div class="field"><label class="field-label">Phone</label><input class="input" [(ngModel)]="campusForm.phone" name="cPhone" /></div>
                  <div class="field"><label class="field-label">Address</label><input class="input" [(ngModel)]="campusForm.address" name="cAddr" /></div>
                </div>
                <div class="modal-footer">
                  <button type="button" class="btn btn-outline" (click)="showModal.set(false)">Cancel</button>
                  <button type="submit" class="btn btn-primary">Save Campus</button>
                </div>
              </form>
            }
            @case ('years') {
              <form (ngSubmit)="saveYear()">
                <div style="display:grid; gap:12px;">
                  <div class="field"><label class="field-label">Name *</label><input class="input" [(ngModel)]="yearForm.name" name="yName" placeholder="e.g. 2026-27" required /></div>
                  <div class="grid-2" style="gap:10px;">
                    <div class="field"><label class="field-label">Start Date *</label><input class="input" type="date" [(ngModel)]="yearForm.startDate" name="yStart" required /></div>
                    <div class="field"><label class="field-label">End Date *</label><input class="input" type="date" [(ngModel)]="yearForm.endDate" name="yEnd" required /></div>
                  </div>
                  <label style="display:flex; align-items:center; gap:8px; font-size:13px;">
                    <input type="checkbox" [(ngModel)]="yearForm.isCurrent" name="yCurr" /> Set as current academic year
                  </label>
                </div>
                <div class="modal-footer">
                  <button type="button" class="btn btn-outline" (click)="showModal.set(false)">Cancel</button>
                  <button type="submit" class="btn btn-primary">Save Academic Year</button>
                </div>
              </form>
            }
            @case ('programs') {
              <form (ngSubmit)="saveProgram()">
                <div style="display:grid; gap:12px;">
                  <div class="field">
                    <label class="field-label">Campus *</label>
                    <select class="select" [(ngModel)]="programForm.campusId" name="pCampus" required>
                      @for (c of campuses(); track c.id) { <option [ngValue]="c.id">{{ c.name }}</option> }
                    </select>
                  </div>
                  <div class="field"><label class="field-label">Program / Class Name *</label><input class="input" [(ngModel)]="programForm.name" name="pName" placeholder="e.g. Grade 10 / B.Tech CSE" required /></div>
                  <div class="grid-2" style="gap:10px;">
                    <div class="field"><label class="field-label">Code *</label><input class="input" [(ngModel)]="programForm.code" name="pCode" placeholder="e.g. G10" required /></div>
                    <div class="field"><label class="field-label">Sort Order</label><input class="input" type="number" [(ngModel)]="programForm.sortOrder" name="pOrder" /></div>
                  </div>
                </div>
                <div class="modal-footer">
                  <button type="button" class="btn btn-outline" (click)="showModal.set(false)">Cancel</button>
                  <button type="submit" class="btn btn-primary">Save Program</button>
                </div>
              </form>
            }
            @case ('sections') {
              <form (ngSubmit)="saveSection()">
                <div style="display:grid; gap:12px;">
                  <div class="field">
                    <label class="field-label">Campus *</label>
                    <select class="select" [(ngModel)]="sectionForm.campusId" name="sCampus" required>
                      @for (c of campuses(); track c.id) { <option [ngValue]="c.id">{{ c.name }}</option> }
                    </select>
                  </div>
                  <div class="field">
                    <label class="field-label">Program / Class *</label>
                    <select class="select" [(ngModel)]="sectionForm.programId" name="sProg" required>
                      @for (p of programs(); track p.id) { <option [ngValue]="p.id">{{ p.name }}</option> }
                    </select>
                  </div>
                  <div class="grid-2" style="gap:10px;">
                    <div class="field"><label class="field-label">Section Name *</label><input class="input" [(ngModel)]="sectionForm.name" name="sName" placeholder="e.g. A" required /></div>
                    <div class="field"><label class="field-label">Capacity</label><input class="input" type="number" [(ngModel)]="sectionForm.capacity" name="sCap" /></div>
                  </div>
                  <div class="field"><label class="field-label">Room No</label><input class="input" [(ngModel)]="sectionForm.roomNo" name="sRoom" placeholder="e.g. 101" /></div>
                </div>
                <div class="modal-footer">
                  <button type="button" class="btn btn-outline" (click)="showModal.set(false)">Cancel</button>
                  <button type="submit" class="btn btn-primary">Save Section</button>
                </div>
              </form>
            }
            @case ('subjects') {
              <form (ngSubmit)="saveSubject()">
                <div style="display:grid; gap:12px;">
                  <div class="field">
                    <label class="field-label">Program / Class (optional)</label>
                    <select class="select" [(ngModel)]="subjectForm.programId" name="subProg">
                      <option [ngValue]="null">Common / All Programs</option>
                      @for (p of programs(); track p.id) { <option [ngValue]="p.id">{{ p.name }}</option> }
                    </select>
                  </div>
                  <div class="field"><label class="field-label">Subject Name *</label><input class="input" [(ngModel)]="subjectForm.name" name="subName" placeholder="e.g. Mathematics" required /></div>
                  <div class="field"><label class="field-label">Subject Code *</label><input class="input" [(ngModel)]="subjectForm.code" name="subCode" placeholder="e.g. MATH101" required /></div>
                  <label style="display:flex; align-items:center; gap:8px; font-size:13px;">
                    <input type="checkbox" [(ngModel)]="subjectForm.isElective" name="subElec" /> Elective subject
                  </label>
                </div>
                <div class="modal-footer">
                  <button type="button" class="btn btn-outline" (click)="showModal.set(false)">Cancel</button>
                  <button type="submit" class="btn btn-primary">Save Subject</button>
                </div>
              </form>
            }
          }
        </div>
      </div>
    }
  `
})
export class MastersComponent {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly activeTab = signal<MasterTab>('campuses');
  readonly showModal = signal(false);

  readonly campuses = signal<any[]>([]);
  readonly academicYears = signal<any[]>([]);
  readonly programs = signal<any[]>([]);
  readonly sections = signal<any[]>([]);
  readonly subjects = signal<any[]>([]);

  filterProgramId: number | null = null;

  campusForm = { name: '', code: '', phone: '', address: '' };
  yearForm = { name: '', startDate: '', endDate: '', isCurrent: false };
  programForm = { campusId: 0, name: '', code: '', sortOrder: 1 };
  sectionForm = { campusId: 0, programId: 0, name: '', capacity: 40, roomNo: '' };
  subjectForm: { programId: number | null; name: string; code: string; isElective: boolean } = { programId: null, name: '', code: '', isElective: false };

  readonly canManage = computed(() => this.auth.hasPermission('Core.Masters.Manage'));

  readonly tabLabel = computed(() => ({
    campuses: 'Campus',
    years: 'Academic Year',
    programs: 'Program / Class',
    sections: 'Section',
    subjects: 'Subject'
  }[this.activeTab()]));

  readonly filteredSections = computed(() =>
    this.filterProgramId ? this.sections().filter(s => s.programId === this.filterProgramId) : this.sections()
  );

  readonly filteredSubjects = computed(() =>
    this.filterProgramId ? this.subjects().filter(s => s.programId === this.filterProgramId) : this.subjects()
  );

  constructor() { this.loadAll(); }

  loadAll() {
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/campuses`).subscribe(v => {
      this.campuses.set(v);
      if (v.length && !this.programForm.campusId) {
        this.programForm.campusId = v[0].id;
        this.sectionForm.campusId = v[0].id;
      }
    });
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/academic-years`).subscribe(v => this.academicYears.set(v));
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/programs`).subscribe(v => {
      this.programs.set(v);
      if (v.length && !this.sectionForm.programId) this.sectionForm.programId = v[0].id;
    });
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/sections`).subscribe(v => this.sections.set(v));
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/subjects`).subscribe(v => this.subjects.set(v));
  }

  campusName(id: number) { return this.campuses().find(c => c.id === id)?.name || `#${id}`; }
  programName(id: number) { return this.programs().find(p => p.id === id)?.name || `#${id}`; }

  openAddModal() {
    if (this.campuses().length) {
      this.programForm.campusId ||= this.campuses()[0].id;
      this.sectionForm.campusId ||= this.campuses()[0].id;
    }
    if (this.programs().length) {
      this.sectionForm.programId ||= this.programs()[0].id;
    }
    this.showModal.set(true);
  }

  saveCampus() {
    this.http.post(`${environment.apiBaseUrl}/masters/campuses`, this.campusForm).subscribe({
      next: () => {
        this.toast.success('Campus created.');
        this.campusForm = { name: '', code: '', phone: '', address: '' };
        this.showModal.set(false);
        this.loadAll();
      },
      error: err => this.toast.error(err?.error?.title || 'Failed to create campus.')
    });
  }

  saveYear() {
    this.http.post(`${environment.apiBaseUrl}/masters/academic-years`, this.yearForm).subscribe({
      next: () => {
        this.toast.success('Academic year created.');
        this.yearForm = { name: '', startDate: '', endDate: '', isCurrent: false };
        this.showModal.set(false);
        this.loadAll();
      },
      error: err => this.toast.error(err?.error?.title || 'Failed to create academic year.')
    });
  }

  setCurrentYear(id: number) {
    this.http.post(`${environment.apiBaseUrl}/masters/academic-years/${id}/set-current`, {}).subscribe({
      next: () => { this.toast.success('Current academic year updated.'); this.loadAll(); },
      error: () => this.toast.error('Failed to update current year.')
    });
  }

  saveProgram() {
    this.http.post(`${environment.apiBaseUrl}/masters/programs`, this.programForm).subscribe({
      next: () => {
        this.toast.success('Program created.');
        this.programForm = { ...this.programForm, name: '', code: '' };
        this.showModal.set(false);
        this.loadAll();
      },
      error: err => this.toast.error(err?.error?.title || 'Failed to create program.')
    });
  }

  saveSection() {
    this.http.post(`${environment.apiBaseUrl}/masters/sections`, this.sectionForm).subscribe({
      next: () => {
        this.toast.success('Section created.');
        this.sectionForm = { ...this.sectionForm, name: '', roomNo: '' };
        this.showModal.set(false);
        this.loadAll();
      },
      error: err => this.toast.error(err?.error?.title || 'Failed to create section.')
    });
  }

  saveSubject() {
    this.http.post(`${environment.apiBaseUrl}/masters/subjects`, this.subjectForm).subscribe({
      next: () => {
        this.toast.success('Subject created.');
        this.subjectForm = { programId: null, name: '', code: '', isElective: false };
        this.showModal.set(false);
        this.loadAll();
      },
      error: err => this.toast.error(err?.error?.title || 'Failed to create subject.')
    });
  }
}
