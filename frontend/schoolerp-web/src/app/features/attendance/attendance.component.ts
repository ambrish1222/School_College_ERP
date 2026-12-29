import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-attendance',
  standalone: true,
  imports: [FormsModule, DatePipe],
  template: `
    <div class="page-header">
      <div>
        <h1>Student Attendance</h1>
        <p>Mark a full class in under 30 seconds · Daily &amp; period-wise roll call, audit history, and shortage reports.</p>
      </div>
      <div class="header-actions">
        @if (activeTab() === 'history' || activeTab() === 'shortage') {
          <button class="btn btn-outline" (click)="exportExcel()">📊 Export Excel</button>
          <button class="btn btn-outline" (click)="exportPdf()">📄 Export PDF</button>
        }
      </div>
    </div>

    <div class="tabs">
      @if (auth.hasPermission('Attendance.Mark')) {
        <button class="tab" [class.active]="activeTab() === 'mark'" (click)="activeTab.set('mark')">
          <span>✅ Mark Attendance</span>
        </button>
      }
      <button class="tab" [class.active]="activeTab() === 'history'" (click)="activeTab.set('history'); loadSessions()">
        <span>🕒 Session History</span>
        <span class="tab-count">{{ sessions().length }}</span>
      </button>
      <button class="tab" [class.active]="activeTab() === 'calendar'" (click)="activeTab.set('calendar'); loadStudentCalendar()">
        <span>📅 Student Calendar</span>
      </button>
      <button class="tab" [class.active]="activeTab() === 'holidays'" (click)="activeTab.set('holidays'); loadHolidays()">
        <span>🏖️ Holidays</span>
      </button>
      <button class="tab" [class.active]="activeTab() === 'shortage'" (click)="activeTab.set('shortage'); loadShortage()">
        <span>⚠️ Shortage Report</span>
      </button>
    </div>

    @switch (activeTab()) {
      @case ('mark') {
        <!-- Top Filter Bar -->
        <div class="card filter-card">
          <div class="att-filter-bar">
            <div class="field">
              <label class="field-label">Course / Class</label>
              <select class="select" [(ngModel)]="selectedProgramId" (ngModelChange)="onProgramChange()">
                @for (p of programs(); track p.id) { <option [ngValue]="p.id">{{ p.name }}</option> }
              </select>
            </div>
            <div class="field">
              <label class="field-label">Section</label>
              <select class="select" [(ngModel)]="markForm.sectionId" (ngModelChange)="loadRoster()">
                @for (s of filteredSections(); track s.id) { <option [ngValue]="s.id">{{ s.name }}</option> }
              </select>
            </div>
            <div class="field">
              <label class="field-label">Period</label>
              <select class="select" [(ngModel)]="markForm.periodNo" (ngModelChange)="loadRoster()">
                <option [ngValue]="0">Daily Attendance</option>
                @for (pr of periods(); track pr.id) { <option [ngValue]="pr.periodNo ?? pr.id">P{{ pr.periodNo ?? pr.id }} · {{ pr.name }}</option> }
              </select>
            </div>
            <div class="field">
              <label class="field-label">Subject (Optional)</label>
              <select class="select" [(ngModel)]="markForm.subjectId">
                <option [ngValue]="null">All / General</option>
                @for (sub of filteredSubjects(); track sub.id) { <option [ngValue]="sub.id">{{ sub.name }}</option> }
              </select>
            </div>
            <div class="field">
              <label class="field-label">Date</label>
              <div class="date-nav">
                <button type="button" class="btn btn-outline btn-sm" (click)="shiftDate(-1)" title="Previous day">‹</button>
                <input class="input" type="date" [max]="todayStr" [(ngModel)]="markForm.date" (ngModelChange)="loadRoster()" />
                <button type="button" class="btn btn-outline btn-sm" (click)="setToday()">Today</button>
                <button type="button" class="btn btn-outline btn-sm" [disabled]="markForm.date >= todayStr" (click)="shiftDate(1)" title="Next day">›</button>
              </div>
            </div>
          </div>
        </div>

        <!-- Status & Live Counts Bar -->
        <div class="card status-strip">
          <div class="live-counts">
            <span class="count-pill pill-p"><strong>P</strong> Present: {{ counts().present }}</span>
            <span class="count-pill pill-a"><strong>A</strong> Absent: {{ counts().absent }}</span>
            <span class="count-pill pill-l"><strong>L</strong> Late: {{ counts().late }}</span>
            <span class="count-pill pill-hd"><strong>HD</strong> Half Day: {{ counts().halfDay }}</span>
            <span class="count-pill pill-lv"><strong>Lv</strong> Leave: {{ counts().leave }}</span>
          </div>
          <div class="save-badges">
            @if (rosterMeta().isFuture) {
              <span class="badge badge-danger">Future dates cannot be marked</span>
            } @else if (rosterMeta().holiday) {
              <span class="badge badge-warning">🏖️ Holiday: {{ rosterMeta().holiday.name }}</span>
            } @else if (rosterMeta().isWeeklyOff) {
              <span class="badge badge-neutral">Sunday (Weekly Off)</span>
            }
            @if (dirty()) {
              <span class="badge badge-warning">● Unsaved changes</span>
            }
            @if (rosterMeta().isSaved) {
              <span class="badge badge-success">✓ Saved by {{ rosterMeta().markedByName || 'Staff' }} · {{ rosterMeta().markedOn | date:'dd MMM, HH:mm' }}</span>
            } @else {
              <span class="badge badge-neutral">● Not marked yet</span>
            }
          </div>
        </div>

        <div class="shortcut-hint">
          <span>💡 <strong>Keyboard shortcuts:</strong> Use <kbd>↑</kbd> <kbd>↓</kbd> to move row, <kbd>P</kbd> Present · <kbd>A</kbd> Absent · <kbd>L</kbd> Late · <kbd>H</kbd> Half Day · <kbd>E</kbd> Leave</span>
        </div>

        <!-- Roll Call Table -->
        <div class="card" style="margin-bottom:76px;">
          <div class="table-wrap desktop-only">
            <table class="table">
              <thead>
                <tr>
                  <th style="width:70px;">Roll</th>
                  <th>Student</th>
                  <th>Status</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                @for (e of entries(); track e.studentId; let idx = $index) {
                  <tr [class.focused-row]="focusedIdx() === idx" (click)="focusedIdx.set(idx)">
                    <td><span class="roll-badge">{{ e.rollNo || (idx + 1) }}</span></td>
                    <td>
                      <div class="stu-cell">
                        <div class="stu-avatar">{{ (e.fullName || 'S').charAt(0).toUpperCase() }}</div>
                        <div>
                          <div style="font-weight:600;">{{ e.fullName }}</div>
                          <div style="font-size:11px; color:var(--muted);">{{ e.admissionNo }}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div class="status-btn-group">
                        <button type="button" class="st-btn" [class.st-p]="e.status === 1" (click)="setStatus(e, 1)"><strong>P</strong> Present</button>
                        <button type="button" class="st-btn" [class.st-a]="e.status === 2" (click)="setStatus(e, 2)"><strong>A</strong> Absent</button>
                        <button type="button" class="st-btn" [class.st-l]="e.status === 3" (click)="setStatus(e, 3)"><strong>L</strong> Late</button>
                        <button type="button" class="st-btn" [class.st-hd]="e.status === 5" (click)="setStatus(e, 5)"><strong>HD</strong> Half</button>
                        <button type="button" class="st-btn" [class.st-lv]="e.status === 4" (click)="setStatus(e, 4)"><strong>Lv</strong> Leave</button>
                      </div>
                    </td>
                    <td><input class="input" style="max-width:220px;" [(ngModel)]="e.remarks" (ngModelChange)="dirty.set(true)" placeholder="Optional note" /></td>
                  </tr>
                } @empty {
                  <tr><td colspan="4" class="empty-state"><strong>No active students in this section</strong>Enroll students in SIS or select another Course/Section.</td></tr>
                }
              </tbody>
            </table>
          </div>

          <!-- Mobile Card View -->
          <div class="mobile-only" style="display:grid; gap:10px;">
            @for (e of entries(); track e.studentId; let idx = $index) {
              <div class="mobile-stu-card">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                  <div><strong>{{ e.rollNo || (idx + 1) }}. {{ e.fullName }}</strong><div style="font-size:11px; color:var(--muted);">{{ e.admissionNo }}</div></div>
                </div>
                <div class="status-btn-group" style="margin-bottom:8px;">
                  <button type="button" class="st-btn" [class.st-p]="e.status === 1" (click)="setStatus(e, 1)">P</button>
                  <button type="button" class="st-btn" [class.st-a]="e.status === 2" (click)="setStatus(e, 2)">A</button>
                  <button type="button" class="st-btn" [class.st-l]="e.status === 3" (click)="setStatus(e, 3)">L</button>
                  <button type="button" class="st-btn" [class.st-hd]="e.status === 5" (click)="setStatus(e, 5)">HD</button>
                  <button type="button" class="st-btn" [class.st-lv]="e.status === 4" (click)="setStatus(e, 4)">Lv</button>
                </div>
                <input class="input" [(ngModel)]="e.remarks" (ngModelChange)="dirty.set(true)" placeholder="Optional note" />
              </div>
            }
          </div>
        </div>

        <!-- Sticky Bottom Action Bar -->
        @if (entries().length > 0) {
          <div class="sticky-bar">
            <div style="font-size:13px; color:var(--text-secondary);">
              <strong>{{ entries().length }}</strong> students ·
              <span style="color:var(--success); font-weight:600;">P: {{ counts().present }}</span> ·
              <span style="color:var(--danger); font-weight:600;">A: {{ counts().absent }}</span> ·
              <span style="color:var(--warning); font-weight:600;">L: {{ counts().late }}</span>
            </div>
            <div class="row-actions">
              <button type="button" class="btn btn-outline" (click)="setAllPresent()">Mark All Present</button>
              <button type="button" class="btn btn-primary" [disabled]="saving() || rosterMeta().isFuture || rosterMeta().isLocked" (click)="onSaveClick()">
                {{ saving() ? 'Saving...' : (rosterMeta().isSaved ? 'Update Attendance' : '✓ Save Attendance') }}
              </button>
            </div>
          </div>
        }
      }

      @case ('history') {
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Session History</h3>
              <p class="card-subtitle">Click Edit on any session to update attendance with an audit reason</p>
            </div>
            <span class="badge badge-neutral">{{ sessions().length }} recent session(s)</span>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Section</th>
                  <th>Period</th>
                  <th>Summary</th>
                  <th>Marked By</th>
                  <th style="text-align:right;">Action</th>
                </tr>
              </thead>
              <tbody>
                @for (s of sessions(); track s.id) {
                  <tr>
                    <td><span class="enq-code">{{ s.date | date:'dd MMM yyyy' }}</span></td>
                    <td><strong>{{ sectionLabel(s.sectionId) }}</strong></td>
                    <td><span class="badge badge-neutral">{{ s.periodNo === 0 ? 'Daily' : 'Period ' + s.periodNo }}</span></td>
                    <td>
                      <div style="display:flex; gap:6px; flex-wrap:wrap;">
                        <span class="badge badge-success">P: {{ s.presentCount }}</span>
                        <span class="badge badge-danger">A: {{ s.absentCount }}</span>
                        @if (s.lateCount) { <span class="badge badge-warning">L: {{ s.lateCount }}</span> }
                        @if (s.halfDayCount) { <span class="badge badge-neutral">HD: {{ s.halfDayCount }}</span> }
                        @if (s.leaveCount) { <span class="badge">Lv: {{ s.leaveCount }}</span> }
                      </div>
                    </td>
                    <td>
                      <div style="font-weight:500;">{{ s.markedByName || '—' }}</div>
                      @if (s.markedOn) { <div style="font-size:11px; color:var(--muted);">{{ s.markedOn | date:'dd MMM, HH:mm' }}</div> }
                    </td>
                    <td style="text-align:right;">
                      @if (auth.hasPermission('Attendance.Mark')) {
                        <button class="btn btn-outline btn-sm" (click)="openSessionForEdit(s)">✏️ Edit</button>
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="6" class="empty-state"><strong>No attendance sessions yet</strong>Mark attendance in the first tab.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      @case ('calendar') {
        <div class="card filter-card">
          <div style="display:flex; justify-content:space-between; align-items:flex-end; flex-wrap:wrap; gap:12px;">
            <div class="form-grid-2" style="flex:1; max-width:580px;">
              <div class="field">
                <label class="field-label">Student</label>
                <select class="select" [(ngModel)]="calStudentId" (ngModelChange)="loadStudentCalendar()">
                  @for (s of allStudents(); track s.id) { <option [ngValue]="s.id">{{ s.admissionNo }} · {{ s.fullName }}</option> }
                </select>
              </div>
              <div class="field">
                <label class="field-label">Month</label>
                <input class="input" type="month" [(ngModel)]="calMonth" (ngModelChange)="loadStudentCalendar()" />
              </div>
            </div>
            <div class="live-counts">
              <span class="count-pill pill-p"><strong>P</strong> Present</span>
              <span class="count-pill pill-a"><strong>A</strong> Absent</span>
              <span class="count-pill pill-l"><strong>L</strong> Late</span>
              <span class="count-pill pill-hd"><strong>HD</strong> Half Day</span>
              <span class="count-pill pill-lv"><strong>Lv</strong> Leave</span>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card-header">
            <div><h3 class="card-title">Monthly Attendance Calendar</h3><p class="card-subtitle">Daily &amp; period-wise attendance records for {{ calMonth }}</p></div>
            <span class="badge badge-neutral">{{ calendarItems().length }} record(s)</span>
          </div>
          <div class="cal-grid">
            @for (item of calendarItems(); track $index) {
              <div class="cal-cell" [class]="'cal-' + item.statusCode">
                <div style="font-weight:700; font-size:12.5px;">{{ item.date | date:'dd MMM' }}</div>
                <div style="font-size:11px; margin-top:2px;">{{ item.status }} {{ item.periodNo > 0 ? '(P' + item.periodNo + ')' : '' }}</div>
              </div>
            } @empty {
              <div class="empty-state" style="grid-column:1 / -1;"><strong>No records for {{ calMonth }}</strong>Select another student or month.</div>
            }
          </div>
        </div>
      }

      @case ('holidays') {
        <div class="card">
          <div class="card-header">
            <div><h3 class="card-title">Holiday Calendar</h3><p class="card-subtitle">Institution holidays (Sundays are marked as weekly off automatically)</p></div>
            <div class="header-actions">
              <span class="badge badge-neutral">{{ holidays().length }} holiday(s)</span>
              @if (auth.hasPermission('Attendance.Mark')) {
                <button class="btn btn-primary btn-sm" (click)="showHolidayModal.set(true)">+ Add Holiday</button>
              }
            </div>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Date</th><th>Holiday Name</th><th>Description</th><th style="text-align:right;">Action</th></tr></thead>
              <tbody>
                @for (h of holidays(); track h.id) {
                  <tr>
                    <td><span class="enq-code">{{ h.date | date:'dd MMM yyyy' }}</span></td>
                    <td><strong>🏖️ {{ h.name }}</strong></td>
                    <td>{{ h.description || '—' }}</td>
                    <td style="text-align:right;">
                      @if (auth.hasPermission('Attendance.Mark')) {
                        <button class="btn btn-ghost btn-sm" style="color:var(--danger);" (click)="deleteHoliday(h.id)">Remove</button>
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="4" class="empty-state"><strong>No holidays configured</strong>Click "+ Add Holiday" to add public or institution holidays.</td></tr>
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
              <p class="card-subtitle">Students below {{ threshold }}% attendance threshold</p>
            </div>
            <div class="header-actions">
              <select class="select" style="width:160px;" [(ngModel)]="shortageProgramId" (ngModelChange)="loadShortage()">
                <option [ngValue]="null">All Courses</option>
                @for (p of programs(); track p.id) { <option [ngValue]="p.id">{{ p.name }}</option> }
              </select>
              <label style="display:flex; align-items:center; gap:6px; font-size:12px;">
                <input type="checkbox" [(ngModel)]="countLeaveAsPresent" (ngModelChange)="loadShortage()" />
                Count Leave as Present
              </label>
              <div style="display:flex; align-items:center; gap:6px;">
                <span style="font-size:12px; color:var(--muted);">Min %:</span>
                <input class="input" type="number" style="width:72px;" [(ngModel)]="threshold" (ngModelChange)="loadShortage()" />
              </div>
            </div>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Adm No</th><th>Student</th><th>Course · Section</th><th>Present</th><th>Absent</th><th>Late</th><th>Total</th><th>%</th></tr></thead>
              <tbody>
                @for (r of shortage(); track r.studentId) {
                  <tr>
                    <td><span class="enq-code">{{ r.admissionNo }}</span></td>
                    <td><strong>{{ r.fullName }}</strong></td>
                    <td>{{ programName(r.programId) }} {{ r.sectionId ? '· ' + sectionName(r.sectionId) : '' }}</td>
                    <td>{{ r.present }}</td>
                    <td>{{ r.absent }}</td>
                    <td>{{ r.late }}</td>
                    <td>{{ r.total }}</td>
                    <td><span class="badge badge-danger">{{ r.percentage }}%</span></td>
                  </tr>
                } @empty {
                  <tr><td colspan="8" class="empty-state"><strong>No shortages found</strong>All students meet the {{ threshold }}% requirement.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
    }

    <!-- Edit Reason Confirmation Modal -->
    @if (showEditReason()) {
      <div class="modal-backdrop" (click)="showEditReason.set(false)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header"><h3>Confirm Attendance Update</h3><button class="btn btn-ghost btn-sm" (click)="showEditReason.set(false)">✕</button></div>
          <form (ngSubmit)="confirmUpdateAttendance()">
            <div style="display:grid; gap:12px;">
              <div style="font-size:13px; color:var(--text-secondary);">
                Summary: <strong>Present {{ counts().present }}</strong> · <strong>Absent {{ counts().absent }}</strong> · <strong>Late {{ counts().late }}</strong> · <strong>Half Day {{ counts().halfDay }}</strong> · <strong>Leave {{ counts().leave }}</strong>
              </div>
              <div class="field">
                <label class="field-label">Reason for Edit *</label>
                <textarea class="textarea" rows="3" [(ngModel)]="editReason" name="edRsn" placeholder="e.g. Student arrived late with medical note" required></textarea>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" (click)="showEditReason.set(false)">Cancel</button>
              <button type="submit" class="btn btn-primary">✓ Confirm &amp; Save</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Add Holiday Modal -->
    @if (showHolidayModal()) {
      <div class="modal-backdrop" (click)="showHolidayModal.set(false)">
        <div class="modal modal-att" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div class="modal-title-group">
              <div class="modal-icon">🏖️</div>
              <div>
                <h3>Add Holiday</h3>
                <p class="modal-subtitle">Block an institution holiday date in the attendance calendar</p>
              </div>
            </div>
            <button class="btn btn-ghost btn-sm" (click)="showHolidayModal.set(false)" aria-label="Close">✕</button>
          </div>
          <form (ngSubmit)="saveHoliday()">
            <div class="form-sections">
              <div class="form-section">
                <div class="form-section-title">Holiday Details</div>
                <div style="display:grid; gap:12px;">
                  <div class="form-grid-2">
                    <div class="field"><label class="field-label">Date *</label><input class="input" type="date" [(ngModel)]="holidayForm.date" name="hDate" required /></div>
                    <div class="field"><label class="field-label">Holiday Name *</label><input class="input" [(ngModel)]="holidayForm.name" name="hName" placeholder="e.g. Republic Day" required /></div>
                  </div>
                  <div class="preset-row">
                    <button type="button" class="preset-chip" (click)="holidayForm.name = 'Republic Day'">Republic Day</button>
                    <button type="button" class="preset-chip" (click)="holidayForm.name = 'Independence Day'">Independence Day</button>
                    <button type="button" class="preset-chip" (click)="holidayForm.name = 'Gandhi Jayanti'">Gandhi Jayanti</button>
                    <button type="button" class="preset-chip" (click)="holidayForm.name = 'Diwali'">Diwali</button>
                    <button type="button" class="preset-chip" (click)="holidayForm.name = 'Annual Day'">Annual Day</button>
                  </div>
                  <div class="field"><label class="field-label">Description</label><input class="input" [(ngModel)]="holidayForm.description" name="hDesc" placeholder="Optional note for staff and students" /></div>
                </div>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" (click)="showHolidayModal.set(false)">Cancel</button>
              <button type="submit" class="btn btn-primary">✓ Save Holiday</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styles: [`
    .filter-card { margin-bottom: 14px; padding: 14px; }
    .att-filter-bar { display: grid; grid-template-columns: repeat(4, 1fr) 1.6fr; gap: 10px; align-items: end; }
    @media (max-width: 1020px) { .att-filter-bar { grid-template-columns: 1fr 1fr; } }
    .date-nav { display: flex; gap: 4px; align-items: center; }

    .status-strip {
      display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;
      padding: 12px 16px; margin-bottom: 10px;
    }
    .live-counts { display: flex; gap: 8px; flex-wrap: wrap; }
    .count-pill {
      display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px;
      border-radius: 999px; font-size: 12px; font-weight: 600; background: var(--surface-alt); border: 1px solid var(--border);
    }
    .pill-p strong { color: var(--success); }
    .pill-a strong { color: var(--danger); }
    .pill-l strong { color: var(--warning); }
    .pill-hd strong { color: var(--primary); }
    .pill-lv strong { color: #7c3aed; }
    .save-badges { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }

    .shortcut-hint { font-size: 11.5px; color: var(--muted); margin-bottom: 10px; }
    kbd {
      background: #fff; border: 1px solid var(--border-strong); border-radius: 4px;
      padding: 1px 5px; font-size: 10.5px; font-family: inherit; font-weight: 700;
    }

    .focused-row { background: var(--primary-soft) !important; }
    .roll-badge {
      display: inline-grid; place-items: center; min-width: 28px; height: 26px; padding: 0 6px;
      border-radius: 6px; background: var(--surface-alt); border: 1px solid var(--border);
      font-size: 12px; font-weight: 700;
    }
    .stu-cell { display: flex; align-items: center; gap: 10px; }
    .stu-avatar {
      width: 32px; height: 32px; border-radius: 999px; flex-shrink: 0;
      background: linear-gradient(135deg, #eff6ff, #dbeafe); color: var(--primary);
      display: grid; place-items: center; font-size: 12px; font-weight: 700;
    }

    .status-btn-group { display: inline-flex; gap: 5px; flex-wrap: wrap; }
    .st-btn {
      border: 1px solid var(--border); background: #fff; color: var(--text-secondary);
      border-radius: 7px; padding: 5px 10px; font-size: 12px; font-weight: 600;
      cursor: pointer; transition: all 0.12s ease; display: inline-flex; align-items: center; gap: 4px;
    }
    .st-btn:hover { border-color: var(--border-strong); background: var(--surface-alt); }
    .st-p { background: var(--success); border-color: var(--success); color: #fff; }
    .st-a { background: var(--danger); border-color: var(--danger); color: #fff; }
    .st-l { background: var(--warning); border-color: var(--warning); color: #fff; }
    .st-hd { background: var(--primary); border-color: var(--primary); color: #fff; }
    .st-lv { background: #7c3aed; border-color: #7c3aed; color: #fff; }

    .sticky-bar {
      position: fixed; bottom: 16px; left: 280px; right: 24px;
      background: rgba(255, 255, 255, 0.94); backdrop-filter: blur(10px);
      border: 1px solid var(--border-strong); border-radius: 14px;
      padding: 12px 18px; box-shadow: var(--shadow-lg);
      display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;
      z-index: 45;
    }
    @media (max-width: 900px) { .sticky-bar { left: 16px; right: 16px; } }

    .desktop-only { display: block; }
    .mobile-only { display: none !important; }
    @media (max-width: 680px) { .desktop-only { display: none; } .mobile-only { display: grid !important; } }
    .mobile-stu-card { padding: 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface-alt); }

    .tab-count {
      display: inline-flex; align-items: center; justify-content: center;
      min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px;
      font-size: 11px; font-weight: 700; background: rgba(15, 23, 42, 0.08);
    }
    .tab.active .tab-count { background: var(--primary-soft); color: var(--primary); }
    .enq-code {
      display: inline-block; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12px; font-weight: 700; color: var(--primary);
      background: var(--primary-soft); padding: 3px 8px; border-radius: 6px;
    }
    .form-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    @media (max-width: 560px) { .form-grid-2 { grid-template-columns: 1fr; } }
    .modal-att { max-width: 580px; }
    .modal-title-group { display: flex; align-items: center; gap: 12px; }
    .modal-icon { width: 38px; height: 38px; border-radius: 10px; background: var(--primary-soft); display: grid; place-items: center; font-size: 17px; }
    .modal-subtitle { margin: 2px 0 0; font-size: 12px; color: var(--muted); }
    .form-sections { display: grid; gap: 14px; }
    .form-section { padding: 14px; border-radius: 12px; background: var(--surface-alt); border: 1px solid var(--border); }
    .form-section-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--primary); margin-bottom: 10px; }
    .preset-row { display: flex; gap: 6px; flex-wrap: wrap; }
    .preset-chip {
      border: 1px solid var(--border); background: #fff; color: var(--text-secondary);
      border-radius: 999px; padding: 3px 9px; font-size: 11px; font-weight: 600;
      cursor: pointer; transition: all 0.15s ease;
    }
    .preset-chip:hover { border-color: var(--primary); color: var(--primary); background: var(--primary-soft); }
    .cal-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(115px, 1fr)); gap: 8px; }
    .cal-cell { padding: 10px; border-radius: 9px; border: 1px solid var(--border); background: var(--surface-alt); }
    .cal-1 { background: var(--success-soft); border-color: rgba(5, 150, 105, 0.25); color: #065f46; }
    .cal-2 { background: var(--danger-soft); border-color: rgba(220, 38, 38, 0.25); color: #991b1b; }
    .cal-3 { background: var(--warning-soft); border-color: rgba(217, 119, 6, 0.25); color: #92400e; }
    .cal-4 { background: rgba(124, 58, 237, 0.1); border-color: rgba(124, 58, 237, 0.25); color: #5b21b6; }
    .cal-5 { background: var(--primary-soft); border-color: rgba(37, 99, 235, 0.25); color: var(--primary); }
  `]
})
export class AttendanceComponent {
  private readonly http = inject(HttpClient);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly todayStr = new Date().toISOString().slice(0, 10);
  readonly activeTab = signal<'mark' | 'history' | 'calendar' | 'holidays' | 'shortage'>(
    this.auth.hasPermission('Attendance.Mark') ? 'mark' : 'history'
  );

  readonly campuses = signal<any[]>([]);
  readonly academicYears = signal<any[]>([]);
  readonly programs = signal<any[]>([]);
  readonly sections = signal<any[]>([]);
  readonly subjects = signal<any[]>([]);
  readonly periods = signal<any[]>([]);
  readonly allStudents = signal<any[]>([]);

  readonly entries = signal<any[]>([]);
  readonly rosterMeta = signal<any>({ isSaved: false });
  readonly dirty = signal(false);
  readonly saving = signal(false);
  readonly focusedIdx = signal(0);
  readonly showEditReason = signal(false);
  editReason = '';

  readonly sessions = signal<any[]>([]);
  readonly holidays = signal<any[]>([]);
  readonly showHolidayModal = signal(false);
  holidayForm = { campusId: 1, date: this.todayStr, name: '', description: '' };

  readonly shortage = signal<any[]>([]);
  threshold = 75;
  shortageProgramId: number | null = null;
  countLeaveAsPresent = false;

  calStudentId: number | null = null;
  calMonth = new Date().toISOString().slice(0, 7);
  readonly calendarItems = signal<any[]>([]);

  selectedProgramId: number | null = null;
  markForm: any = {
    campusId: 1,
    academicYearId: 1,
    sectionId: 0,
    periodNo: 0,
    subjectId: null,
    date: this.todayStr
  };

  readonly filteredSections = computed(() =>
    this.selectedProgramId ? this.sections().filter(s => s.programId === this.selectedProgramId) : this.sections()
  );
  readonly filteredSubjects = computed(() =>
    this.selectedProgramId ? this.subjects().filter(s => s.programId === this.selectedProgramId) : this.subjects()
  );

  readonly counts = computed(() => {
    const list = this.entries();
    return {
      present: list.filter(e => e.status === 1).length,
      absent: list.filter(e => e.status === 2).length,
      late: list.filter(e => e.status === 3).length,
      leave: list.filter(e => e.status === 4).length,
      halfDay: list.filter(e => e.status === 5).length
    };
  });

  constructor() {
    this.loadLookups();
    this.loadSessions();
  }

  @HostListener('window:keydown', ['$event'])
  handleKey(ev: KeyboardEvent) {
    if (this.activeTab() !== 'mark' || this.showEditReason() || this.showHolidayModal()) return;
    const tag = (ev.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const list = this.entries();
    if (list.length === 0) return;

    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      this.focusedIdx.set(Math.min(list.length - 1, this.focusedIdx() + 1));
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      this.focusedIdx.set(Math.max(0, this.focusedIdx() - 1));
    } else {
      const k = ev.key.toLowerCase();
      const map: Record<string, number> = { p: 1, a: 2, l: 3, e: 4, h: 5 };
      if (map[k]) {
        const row = list[this.focusedIdx()];
        if (row) this.setStatus(row, map[k]);
      }
    }
  }

  loadLookups() {
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/campuses`).subscribe(v => {
      this.campuses.set(v);
      if (v.length) { this.markForm.campusId = v[0].id; this.holidayForm.campusId = v[0].id; }
    });
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/academic-years`).subscribe(v => {
      this.academicYears.set(v);
      const curr = v.find(x => x.isCurrent) ?? v[0];
      if (curr) this.markForm.academicYearId = curr.id;
    });
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/programs`).subscribe(v => {
      this.programs.set(v);
      if (v.length && !this.selectedProgramId) this.selectedProgramId = v[0].id;
      this.http.get<any[]>(`${environment.apiBaseUrl}/masters/sections`).subscribe(secs => {
        this.sections.set(secs);
        const firstSec = this.filteredSections()[0] ?? secs[0];
        if (firstSec) {
          this.markForm.sectionId = firstSec.id;
          this.loadRoster();
        }
      });
    });
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/subjects`).subscribe(v => this.subjects.set(v));
    this.http.get<any[]>(`${environment.apiBaseUrl}/timetable/periods`).subscribe({ next: v => this.periods.set(v), error: () => {} });
    this.http.get<any>(`${environment.apiBaseUrl}/sis/students?pageSize=200`).subscribe(res => {
      const items = res.items ?? [];
      this.allStudents.set(items);
      if (items.length && !this.calStudentId) this.calStudentId = items[0].id;
    });
  }

  onProgramChange() {
    const first = this.filteredSections()[0];
    this.markForm.sectionId = first ? first.id : 0;
    this.markForm.subjectId = null;
    if (this.markForm.sectionId) this.loadRoster();
    else this.entries.set([]);
  }

  shiftDate(delta: number) {
    const dt = new Date(this.markForm.date + 'T00:00:00');
    dt.setDate(dt.getDate() + delta);
    const next = dt.toISOString().slice(0, 10);
    if (next <= this.todayStr) {
      this.markForm.date = next;
      this.loadRoster();
    }
  }

  setToday() {
    this.markForm.date = this.todayStr;
    this.loadRoster();
  }

  loadRoster() {
    if (!this.markForm.sectionId) return;
    const qs = new URLSearchParams({
      sectionId: String(this.markForm.sectionId),
      date: this.markForm.date,
      periodNo: String(this.markForm.periodNo ?? 0),
      academicYearId: String(this.markForm.academicYearId ?? 0)
    });
    this.http.get<any>(`${environment.apiBaseUrl}/attendance/roster?${qs.toString()}`).subscribe({
      next: res => {
        this.rosterMeta.set(res);
        this.entries.set((res.roster ?? []).map((r: any) => ({ ...r })));
        this.dirty.set(false);
        this.focusedIdx.set(0);
      },
      error: () => this.entries.set([])
    });
  }

  setStatus(entry: any, status: number) {
    entry.status = status;
    this.entries.set([...this.entries()]);
    this.dirty.set(true);
  }

  setAllPresent() {
    this.entries.set(this.entries().map(e => ({ ...e, status: 1 })));
    this.dirty.set(true);
  }

  onSaveClick() {
    if (this.rosterMeta().isSaved) {
      this.editReason = '';
      this.showEditReason.set(true);
      return;
    }
    this.saveAttendance(null);
  }

  confirmUpdateAttendance() {
    this.showEditReason.set(false);
    this.saveAttendance(this.editReason);
  }

  private saveAttendance(reason: string | null) {
    this.saving.set(true);
    this.http.put<any>(`${environment.apiBaseUrl}/attendance/sessions`, {
      ...this.markForm,
      editReason: reason,
      entries: this.entries().map(e => ({ studentId: e.studentId, status: e.status, remarks: e.remarks }))
    }).subscribe({
      next: res => {
        this.saving.set(false);
        this.dirty.set(false);
        this.toast.success(`Attendance saved (${res.total} students).`);
        this.loadRoster();
        this.loadSessions();
      },
      error: err => {
        this.saving.set(false);
        this.toast.error(err?.error?.title || 'Could not save attendance.');
      }
    });
  }

  loadSessions() {
    this.http.get<any[]>(`${environment.apiBaseUrl}/attendance/sessions`).subscribe(v => this.sessions.set(v));
  }

  openSessionForEdit(s: any) {
    const sec = this.sections().find(x => x.id === s.sectionId);
    if (sec) this.selectedProgramId = sec.programId;
    this.markForm.sectionId = s.sectionId;
    this.markForm.date = s.date;
    this.markForm.periodNo = s.periodNo ?? 0;
    this.markForm.subjectId = s.subjectId ?? null;
    this.activeTab.set('mark');
    this.loadRoster();
  }

  loadStudentCalendar() {
    if (!this.calStudentId || !this.calMonth) return;
    const [year, month] = this.calMonth.split('-').map(Number);
    this.http.get<any[]>(`${environment.apiBaseUrl}/attendance/students/${this.calStudentId}/calendar?year=${year}&month=${month}`)
      .subscribe(v => this.calendarItems.set(v));
  }

  loadHolidays() {
    this.http.get<any[]>(`${environment.apiBaseUrl}/attendance/holidays`).subscribe(v => this.holidays.set(v));
  }

  saveHoliday() {
    this.http.post(`${environment.apiBaseUrl}/attendance/holidays`, this.holidayForm).subscribe({
      next: () => {
        this.toast.success('Holiday added.');
        this.showHolidayModal.set(false);
        this.holidayForm = { ...this.holidayForm, name: '', description: '' };
        this.loadHolidays();
      }
    });
  }

  deleteHoliday(id: number) {
    this.http.delete(`${environment.apiBaseUrl}/attendance/holidays/${id}`).subscribe(() => {
      this.toast.info('Holiday removed.');
      this.loadHolidays();
    });
  }

  loadShortage() {
    const qs = new URLSearchParams({
      thresholdPercent: String(this.threshold),
      countLeaveAsPresent: String(this.countLeaveAsPresent)
    });
    if (this.shortageProgramId) qs.set('programId', String(this.shortageProgramId));
    this.http.get<any[]>(`${environment.apiBaseUrl}/attendance/reports/shortage?${qs.toString()}`).subscribe(v => this.shortage.set(v));
  }

  programName(id: number) { return this.programs().find(p => p.id === id)?.name || `Course #${id}`; }
  sectionName(id: number) { return this.sections().find(s => s.id === id)?.name || `Section #${id}`; }
  sectionLabel(id: number) {
    const sec = this.sections().find(s => s.id === id);
    return sec ? `${this.programName(sec.programId)} · Sec ${sec.name}` : `Section #${id}`;
  }

  exportExcel() {
    const isShortage = this.activeTab() === 'shortage';
    const rows = isShortage
      ? this.shortage().map(r => ({
          'Adm No': r.admissionNo, 'Student': r.fullName, 'Course': this.programName(r.programId),
          'Present': r.present, 'Absent': r.absent, 'Late': r.late, 'Total': r.total, 'Attendance %': r.percentage
        }))
      : this.sessions().map(s => ({
          'Date': s.date, 'Section': this.sectionLabel(s.sectionId),
          'Period': s.periodNo === 0 ? 'Daily' : `P${s.periodNo}`,
          'Present': s.presentCount, 'Absent': s.absentCount, 'Late': s.lateCount,
          'Half Day': s.halfDayCount, 'Leave': s.leaveCount, 'Marked By': s.markedByName || ''
        }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, isShortage ? 'Shortage' : 'Sessions');
    XLSX.writeFile(wb, `attendance_${isShortage ? 'shortage' : 'sessions'}_${this.todayStr}.xlsx`);
  }

  exportPdf() {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    const isShortage = this.activeTab() === 'shortage';
    doc.setFontSize(15);
    doc.text(`${this.auth.currentUser()?.tenantName || 'SchoolERP'} — Attendance ${isShortage ? 'Shortage Report' : 'Session History'}`, 40, 38);
    autoTable(doc, {
      startY: 56,
      head: [isShortage
        ? ['Adm No', 'Student', 'Course', 'Present', 'Absent', 'Late', 'Total', '%']
        : ['Date', 'Section', 'Period', 'Present', 'Absent', 'Late', 'Half Day', 'Leave', 'Marked By']],
      body: isShortage
        ? this.shortage().map(r => [r.admissionNo, r.fullName, this.programName(r.programId), r.present, r.absent, r.late, r.total, `${r.percentage}%`])
        : this.sessions().map(s => [s.date, this.sectionLabel(s.sectionId), s.periodNo === 0 ? 'Daily' : `P${s.periodNo}`, s.presentCount, s.absentCount, s.lateCount, s.halfDayCount, s.leaveCount, s.markedByName || '—']),
      styles: { fontSize: 8.5, cellPadding: 5 },
      headStyles: { fillColor: [37, 99, 235] }
    });
    doc.save(`attendance_${isShortage ? 'shortage' : 'sessions'}_${this.todayStr}.pdf`);
  }
}
