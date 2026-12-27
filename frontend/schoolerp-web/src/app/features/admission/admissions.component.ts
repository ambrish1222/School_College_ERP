import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-admissions',
  standalone: true,
  imports: [FormsModule, DatePipe],
  template: `
    <div class="page-header">
      <div>
        <h1>Admissions &amp; Enquiry CRM</h1>
        <p>Enquiry → Follow-up → Application → Document Verification → Approval → Admit to SIS.</p>
      </div>
      <div class="header-actions">
        @if (auth.hasPermission('Admission.Manage')) {
          <button class="btn btn-primary" (click)="openNewEnquiry()">+ New Enquiry</button>
        }
      </div>
    </div>

    <!-- Clickable KPI Filter Chips -->
    <div class="kpi-chips">
      <button class="kpi-chip" [class.active]="activeChip() === 'new'" (click)="toggleChip('new')">
        <span class="chip-dot dot-blue"></span>
        <span>New: <strong>{{ stats().newCount }}</strong></span>
      </button>
      <button class="kpi-chip" [class.active]="activeChip() === 'today'" (click)="toggleChip('today')">
        <span class="chip-dot dot-amber"></span>
        <span>Due today: <strong>{{ stats().dueTodayCount }}</strong></span>
      </button>
      <button class="kpi-chip" [class.active]="activeChip() === 'overdue'" (click)="toggleChip('overdue')">
        <span class="chip-dot dot-red"></span>
        <span>Overdue: <strong>{{ stats().overdueCount }}</strong></span>
      </button>
      <button class="kpi-chip" [class.active]="activeChip() === 'admitted'" (click)="toggleChip('admitted')">
        <span class="chip-dot dot-green"></span>
        <span>Admitted: <strong>{{ stats().admittedCount }}</strong></span>
      </button>
      @if (activeChip()) {
        <button class="btn btn-ghost btn-sm" (click)="clearFilters()">Clear filter</button>
      }
    </div>

    <!-- Tabs -->
    <div class="tabs">
      <button class="tab" [class.active]="activeTab() === 'enquiries'" (click)="activeTab.set('enquiries')">
        Enquiries ({{ enquiriesTotal() }})
      </button>
      <button class="tab" [class.active]="activeTab() === 'applications'" (click)="activeTab.set('applications')">
        Applications ({{ applications().length }})
      </button>
      <button class="tab" [class.active]="activeTab() === 'followups'" (click)="activeTab.set('followups'); loadFollowUpQueues()">
        Follow-ups
      </button>
      <button class="tab" [class.active]="activeTab() === 'seats'" (click)="activeTab.set('seats'); loadSeatMatrix()">
        Seat Matrix
      </button>
    </div>

    @switch (activeTab()) {
      @case ('enquiries') {
        <div class="card" style="margin-bottom:14px; padding:14px;">
          <div class="filter-bar">
            <input class="input" [(ngModel)]="search" (ngModelChange)="page = 1; loadEnquiries()" placeholder="Search student, guardian, phone, ENQ no..." />
            <select class="select" [(ngModel)]="filterProgramId" (ngModelChange)="page = 1; loadEnquiries()">
              <option [ngValue]="null">All Courses</option>
              @for (p of programs(); track p.id) { <option [ngValue]="p.id">{{ p.name }}</option> }
            </select>
            <select class="select" [(ngModel)]="filterStatus" (ngModelChange)="activeChip.set(null); page = 1; loadEnquiries()">
              <option [ngValue]="null">All Statuses</option>
              <option [ngValue]="1">New</option>
              <option [ngValue]="2">Contacted</option>
              <option [ngValue]="3">Interested</option>
              <option [ngValue]="4">Visit Scheduled</option>
              <option [ngValue]="5">Converted</option>
              <option [ngValue]="6">Lost</option>
            </select>
            <select class="select" [(ngModel)]="filterSourceId" (ngModelChange)="page = 1; loadEnquiries()">
              <option [ngValue]="null">All Sources</option>
              @for (s of sources(); track s.id) { <option [ngValue]="s.id">{{ s.name }}</option> }
            </select>
            <select class="select" [(ngModel)]="filterCounsellorId" (ngModelChange)="page = 1; loadEnquiries()">
              <option [ngValue]="null">All Counsellors</option>
              @for (u of users(); track u.id) { <option [ngValue]="u.id">{{ u.fullName }}</option> }
            </select>
          </div>
        </div>

        <div class="card">
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Enquiry No</th>
                  <th>Student &amp; Course</th>
                  <th>Guardian &amp; Phone</th>
                  <th>Source</th>
                  <th>Next Follow-Up</th>
                  <th>Status</th>
                  <th style="text-align:right;">Action</th>
                </tr>
              </thead>
              <tbody>
                @for (e of enquiries(); track e.id) {
                  <tr class="clickable-row" (click)="openEnquiryDrawer(e)">
                    <td><strong>{{ e.enquiryNo }}</strong></td>
                    <td>
                      <div><strong>{{ e.studentName }}</strong></div>
                      <div style="font-size:11px; color:var(--muted);">{{ e.programId ? programName(e.programId) : 'Course not selected' }}</div>
                    </td>
                    <td>
                      <div>{{ e.guardianName }}</div>
                      <div style="font-size:11px; color:var(--muted);">{{ e.phone }}</div>
                    </td>
                    <td>{{ sourceName(e.leadSourceId) }}</td>
                    <td>
                      @if (!isEnquiryClosed(e.status) && e.nextFollowUpDate) {
                        <span [class.overdue-text]="isOverdue(e.nextFollowUpDate)" [class.today-text]="isToday(e.nextFollowUpDate)">
                          {{ formatFollowUpDate(e.nextFollowUpDate) }}
                        </span>
                      } @else {
                        <span style="color:var(--muted);">—</span>
                      }
                    </td>
                    <td><span class="badge" [class]="enquiryBadge(e.status)">{{ enquiryStatusLabel(e.status) }}</span></td>
                    <td style="text-align:right;" (click)="$event.stopPropagation()">
                      @if (auth.hasPermission('Admission.Manage') && !isEnquiryClosed(e.status)) {
                        <div class="row-actions" style="justify-content:flex-end;">
                          @if (e.status === 1 || e.status === 2) {
                            <button class="btn btn-outline btn-sm" (click)="openFollowUp(e)">Log Follow-up</button>
                          } @else {
                            <button class="btn btn-primary btn-sm" (click)="openConvert(e)">Convert</button>
                          }
                          <div class="menu-wrap">
                            <button class="btn btn-ghost btn-sm" (click)="toggleRowMenu(e.id)" aria-label="More actions">⋮</button>
                            @if (openMenuId() === e.id) {
                              <div class="dropdown-menu" (click)="openMenuId.set(null)">
                                <button (click)="openFollowUp(e)">Log Follow-up</button>
                                <button (click)="openConvert(e)">Convert to Application</button>
                                <button class="danger" (click)="openMarkLost(e)">Mark as Lost</button>
                              </div>
                            }
                          </div>
                        </div>
                      } @else {
                        <button class="btn btn-ghost btn-sm" (click)="openEnquiryDrawer(e)">View</button>
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="7" class="empty-state"><strong>No enquiries match your filters</strong>Click "+ New Enquiry" to add a lead or clear filters.</td></tr>
                }
              </tbody>
            </table>
          </div>

          @if (enquiriesTotal() > pageSize) {
            <div class="pager">
              <span>Showing {{ (page - 1) * pageSize + 1 }}–{{ Math.min(page * pageSize, enquiriesTotal()) }} of {{ enquiriesTotal() }}</span>
              <div class="row-actions">
                <button class="btn btn-outline btn-sm" [disabled]="page <= 1" (click)="page = page - 1; loadEnquiries()">Prev</button>
                <button class="btn btn-outline btn-sm" [disabled]="page * pageSize >= enquiriesTotal()" (click)="page = page + 1; loadEnquiries()">Next</button>
              </div>
            </div>
          }
        </div>
      }

      @case ('applications') {
        <div class="card">
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>App No</th><th>Applicant</th><th>Guardian &amp; Phone</th><th>Course</th><th>Status</th><th style="text-align:right;">Action</th></tr></thead>
              <tbody>
                @for (a of applications(); track a.id) {
                  <tr class="clickable-row" (click)="openAppDrawer(a)">
                    <td><strong>{{ a.applicationNo }}</strong></td>
                    <td><strong>{{ a.firstName }} {{ a.lastName || '' }}</strong></td>
                    <td>
                      <div>{{ a.guardianName }}</div>
                      <div style="font-size:11px; color:var(--muted);">{{ a.phone }}</div>
                    </td>
                    <td>{{ programName(a.programId) }}</td>
                    <td><span class="badge" [class]="appBadge(a.status)">{{ appStatusLabel(a.status) }}</span></td>
                    <td style="text-align:right;" (click)="$event.stopPropagation()">
                      <div class="row-actions" style="justify-content:flex-end;">
                        @if (a.status === 1 && auth.hasPermission('Admission.Manage')) {
                          <button class="btn btn-primary btn-sm" (click)="submitApp(a)">Submit</button>
                        } @else if (a.status === 2 && auth.hasPermission('Admission.Manage')) {
                          <button class="btn btn-outline btn-sm" (click)="verifyApp(a)">Verify Docs</button>
                        } @else if ((a.status === 3 || a.status === 4 || a.status === 6) && auth.hasPermission('Admission.Approve')) {
                          <button class="btn btn-primary btn-sm" (click)="approveApp(a)">Approve</button>
                        } @else if ((a.status === 5 || a.status === 8) && auth.hasPermission('Admission.Approve')) {
                          <button class="btn btn-success btn-sm" (click)="openAdmit(a)">Admit Student</button>
                        }
                        @if (a.status !== 9 && a.status !== 7 && auth.hasPermission('Admission.Approve')) {
                          <button class="btn btn-ghost btn-sm" (click)="openRejectApp(a)">Reject</button>
                        }
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="6" class="empty-state"><strong>No applications yet</strong>Convert an open enquiry to create an application.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      @case ('followups') {
        <div class="grid-2">
          <div class="card">
            <div class="card-header">
              <div><h3 class="card-title" style="color:var(--danger);">Overdue Follow-ups ({{ overdueQueue().length }})</h3><p class="card-subtitle">Needs immediate attention</p></div>
            </div>
            <div class="table-wrap">
              <table class="table">
                <thead><tr><th>Student</th><th>Phone</th><th>Due</th><th>Action</th></tr></thead>
                <tbody>
                  @for (e of overdueQueue(); track e.id) {
                    <tr>
                      <td><strong>{{ e.studentName }}</strong><div style="font-size:11px; color:var(--muted);">{{ e.enquiryNo }}</div></td>
                      <td>{{ e.phone }}</td>
                      <td><span class="overdue-text">{{ formatFollowUpDate(e.nextFollowUpDate) }}</span></td>
                      <td><button class="btn btn-outline btn-sm" (click)="openFollowUp(e)">Log Call</button></td>
                    </tr>
                  } @empty {
                    <tr><td colspan="4" class="empty-state">No overdue follow-ups.</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div><h3 class="card-title">Due Today ({{ todayQueue().length }})</h3><p class="card-subtitle">Scheduled for today</p></div>
            </div>
            <div class="table-wrap">
              <table class="table">
                <thead><tr><th>Student</th><th>Phone</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  @for (e of todayQueue(); track e.id) {
                    <tr>
                      <td><strong>{{ e.studentName }}</strong><div style="font-size:11px; color:var(--muted);">{{ e.enquiryNo }}</div></td>
                      <td>{{ e.phone }}</td>
                      <td><span class="badge">{{ enquiryStatusLabel(e.status) }}</span></td>
                      <td><button class="btn btn-primary btn-sm" (click)="openFollowUp(e)">Log Call</button></td>
                    </tr>
                  } @empty {
                    <tr><td colspan="4" class="empty-state">No follow-ups due today.</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      }

      @case ('seats') {
        <div class="card">
          <div class="card-header">
            <div><h3 class="card-title">Seat Matrix</h3><p class="card-subtitle">Track capacity and filled seats per course</p></div>
            @if (auth.hasPermission('Admission.Manage')) {
              <button class="btn btn-primary btn-sm" (click)="showSeatModal.set(true)">+ Set Course Seats</button>
            }
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Course</th><th>Category</th><th>Total Seats</th><th>Filled</th><th>Available</th></tr></thead>
              <tbody>
                @for (s of seatMatrix(); track s.id) {
                  <tr>
                    <td><strong>{{ programName(s.programId) }}</strong></td>
                    <td><span class="badge">{{ s.category }}</span></td>
                    <td>{{ s.totalSeats }}</td>
                    <td>{{ s.filledSeats }}</td>
                    <td><strong [style.color]="(s.totalSeats - s.filledSeats) <= 0 ? 'var(--danger)' : 'var(--success)'">{{ s.totalSeats - s.filledSeats }}</strong></td>
                  </tr>
                } @empty {
                  <tr><td colspan="5" class="empty-state"><strong>No seat limits configured</strong>Admissions are currently unrestricted until seat limits are added.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
    }

    <!-- Slide-over Drawer: Enquiry Details -->
    @if (drawerEnquiry(); as e) {
      <div class="drawer-backdrop" (click)="drawerEnquiry.set(null)">
        <div class="drawer" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <h3>{{ e.studentName }}</h3>
              <div style="font-size:12px; color:var(--muted);">{{ e.enquiryNo }} • {{ enquiryStatusLabel(e.status) }}</div>
            </div>
            <button class="btn btn-ghost btn-sm" (click)="drawerEnquiry.set(null)">✕</button>
          </div>

          <div class="stepper">
            @for (step of enquirySteps; track step.id) {
              <div class="step" [class.done]="e.status >= step.id && e.status !== 6">{{ step.label }}</div>
            }
          </div>

          <div class="drawer-info card" style="padding:14px; margin-bottom:14px;">
            <div class="grid-2" style="gap:10px; font-size:13px;">
              <div><span class="muted-lbl">Guardian</span><div><strong>{{ e.guardianName }}</strong></div></div>
              <div><span class="muted-lbl">Phone</span><div><strong>{{ e.phone }}</strong></div></div>
              <div><span class="muted-lbl">Course</span><div>{{ e.programId ? programName(e.programId) : '—' }}</div></div>
              <div><span class="muted-lbl">Source</span><div>{{ sourceName(e.leadSourceId) }}</div></div>
            </div>
            @if (e.lostReason) {
              <div style="margin-top:10px; font-size:12px; color:var(--danger);"><strong>Lost Reason:</strong> {{ e.lostReason }}</div>
            }
            <div class="row-actions" style="margin-top:12px;">
              <a class="btn btn-outline btn-sm" [href]="'tel:' + e.phone">Call</a>
              <a class="btn btn-outline btn-sm" [href]="'https://wa.me/' + cleanPhone(e.phone)" target="_blank" rel="noopener">WhatsApp</a>
              @if (auth.hasPermission('Admission.Manage') && !isEnquiryClosed(e.status)) {
                <button class="btn btn-primary btn-sm" (click)="openFollowUp(e)">Log Follow-up</button>
                <button class="btn btn-success btn-sm" (click)="openConvert(e)">Convert</button>
              }
            </div>
          </div>

          <h4 style="margin:0 0 8px;">Activity Timeline</h4>
          <div class="timeline">
            @for (f of timelineFollowUps(); track f.id) {
              <div class="timeline-item">
                <div class="tl-title">{{ f.mode }} Follow-up @if (f.outcome) { <span class="badge">{{ f.outcome }}</span> }</div>
                <div class="tl-body">{{ f.notes }}</div>
                <div class="tl-time">{{ f.followUpDate | date:'medium' }}</div>
              </div>
            }
            @for (h of timelineHistory(); track h.id) {
              <div class="timeline-item">
                <div class="tl-title">{{ h.fromStatus ? h.fromStatus + ' → ' : '' }}{{ h.toStatus }}</div>
                @if (h.notes) { <div class="tl-body">{{ h.notes }}</div> }
                <div class="tl-time">{{ h.changedOn | date:'medium' }} {{ h.changedByName ? 'by ' + h.changedByName : '' }}</div>
              </div>
            }
          </div>
        </div>
      </div>
    }

    <!-- Slide-over Drawer: Application & Document Checklist -->
    @if (drawerApp(); as a) {
      <div class="drawer-backdrop" (click)="drawerApp.set(null)">
        <div class="drawer" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <h3>{{ a.firstName }} {{ a.lastName || '' }}</h3>
              <div style="font-size:12px; color:var(--muted);">{{ a.applicationNo }} • {{ appStatusLabel(a.status) }}</div>
            </div>
            <button class="btn btn-ghost btn-sm" (click)="drawerApp.set(null)">✕</button>
          </div>

          <div class="card" style="padding:14px; margin-bottom:16px; font-size:13px;">
            <div class="grid-2" style="gap:10px;">
              <div><span class="muted-lbl">Guardian</span><div><strong>{{ a.guardianName }}</strong></div></div>
              <div><span class="muted-lbl">Phone</span><div><strong>{{ a.phone }}</strong></div></div>
              <div><span class="muted-lbl">Course</span><div>{{ programName(a.programId) }}</div></div>
              <div><span class="muted-lbl">DOB</span><div>{{ a.dateOfBirth }}</div></div>
            </div>
          </div>

          <h4 style="margin:0 0 8px;">Document Checklist</h4>
          <div style="display:grid; gap:8px;">
            @for (d of appDocuments(); track d.id) {
              <div class="doc-row">
                <div>
                  <div style="font-weight:600; font-size:13px;">{{ d.documentName }}</div>
                  <span class="badge" [class.badge-success]="d.status === 3" [class.badge-danger]="d.status === 4" [class.badge-warning]="d.status === 1">
                    {{ docStatusLabel(d.status) }}
                  </span>
                </div>
                @if (auth.hasPermission('Admission.Manage')) {
                  <div class="row-actions">
                    <button class="btn btn-outline btn-sm" (click)="verifyDoc(a.id, d.id)" [disabled]="d.status === 3">Verify</button>
                    <button class="btn btn-ghost btn-sm" (click)="rejectDoc(a.id, d.id)" [disabled]="d.status === 4">Reject</button>
                  </div>
                }
              </div>
            } @empty {
              <div class="empty-state">No document checklist items.</div>
            }
          </div>
        </div>
      </div>
    }

    <!-- Short New Enquiry Modal -->
    @if (showNewEnquiry()) {
      <div class="modal-backdrop" (click)="showNewEnquiry.set(false)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header"><h3>New Enquiry</h3><button class="btn btn-ghost btn-sm" (click)="showNewEnquiry.set(false)">✕</button></div>
          <form (ngSubmit)="createEnquiry(false)">
            <div style="display:grid; gap:12px;">
              <div class="grid-2" style="gap:10px;">
                <div class="field"><label class="field-label">Student Name *</label><input class="input" [(ngModel)]="enquiryForm.studentName" name="eStu" required /></div>
                <div class="field"><label class="field-label">Guardian Name *</label><input class="input" [(ngModel)]="enquiryForm.guardianName" name="eGuard" required /></div>
              </div>
              <div class="grid-2" style="gap:10px;">
                <div class="field"><label class="field-label">Mobile Number *</label><input class="input" [(ngModel)]="enquiryForm.phone" name="ePhone" required /></div>
                <div class="field">
                  <label class="field-label">Course / Class</label>
                  <select class="select" [(ngModel)]="enquiryForm.programId" name="eProg">
                    <option [ngValue]="null">Select Course</option>
                    @for (p of programs(); track p.id) { <option [ngValue]="p.id">{{ p.name }}</option> }
                  </select>
                </div>
              </div>
              <div class="grid-2" style="gap:10px;">
                <div class="field">
                  <label class="field-label">Lead Source</label>
                  <select class="select" [(ngModel)]="enquiryForm.leadSourceId" name="eSrc">
                    <option [ngValue]="null">Select Source</option>
                    @for (s of sources(); track s.id) { <option [ngValue]="s.id">{{ s.name }}</option> }
                  </select>
                </div>
                <div class="field">
                  <label class="field-label">Assigned Counsellor</label>
                  <select class="select" [(ngModel)]="enquiryForm.assignedToUserId" name="eUser">
                    <option [ngValue]="null">Unassigned</option>
                    @for (u of users(); track u.id) { <option [ngValue]="u.id">{{ u.fullName }}</option> }
                  </select>
                </div>
              </div>
              <div class="field"><label class="field-label">Next Follow-Up Date</label><input class="input" type="date" [(ngModel)]="enquiryForm.nextFollowUpDate" name="eNext" /></div>
              @if (enquiryError()) {
                <div class="dup-alert" style="background:var(--danger-soft); color:#991b1b;">
                  <div>{{ enquiryError() }}</div>
                </div>
              }
              @if (duplicateWarning()) {
                <div class="dup-alert">
                  <div>{{ duplicateWarning() }}</div>
                  <button type="button" class="btn btn-outline btn-sm" (click)="createEnquiry(true)">Create Anyway</button>
                </div>
              }
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" (click)="showNewEnquiry.set(false)">Cancel</button>
              <button type="submit" class="btn btn-primary">Save Enquiry</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Follow-up Modal -->
    @if (followUpTarget(); as target) {
      <div class="modal-backdrop" (click)="followUpTarget.set(null)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header"><h3>Log Follow-Up — {{ target.studentName }}</h3><button class="btn btn-ghost btn-sm" (click)="followUpTarget.set(null)">✕</button></div>
          <form (ngSubmit)="submitFollowUp()">
            <div style="display:grid; gap:12px;">
              <div class="grid-2" style="gap:10px;">
                <div class="field">
                  <label class="field-label">Mode</label>
                  <select class="select" [(ngModel)]="followUpForm.mode" name="fuMode">
                    <option value="Call">Call</option>
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="Walk-in">Campus Visit</option>
                    <option value="Email">Email</option>
                  </select>
                </div>
                <div class="field">
                  <label class="field-label">Outcome</label>
                  <select class="select" [(ngModel)]="followUpForm.outcome" name="fuOut">
                    <option value="Connected">Connected</option>
                    <option value="Interested">Interested</option>
                    <option value="VisitScheduled">Visit Scheduled</option>
                    <option value="NoResponse">No Response</option>
                  </select>
                </div>
              </div>
              <div class="grid-2" style="gap:10px;">
                <div class="field">
                  <label class="field-label">Move Status To</label>
                  <select class="select" [(ngModel)]="followUpForm.nextStatus" name="fuStat">
                    <option [ngValue]="2">Contacted</option>
                    <option [ngValue]="3">Interested</option>
                    <option [ngValue]="4">Visit Scheduled</option>
                  </select>
                </div>
                <div class="field"><label class="field-label">Next Follow-Up Date</label><input class="input" type="date" [(ngModel)]="followUpForm.nextFollowUpDate" name="fuDate" /></div>
              </div>
              <div class="field"><label class="field-label">Notes *</label><textarea class="textarea" rows="3" [(ngModel)]="followUpForm.notes" name="fuNotes" required></textarea></div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" (click)="followUpTarget.set(null)">Cancel</button>
              <button type="submit" class="btn btn-primary">Save Follow-Up</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Mark Lost Modal -->
    @if (lostTarget(); as target) {
      <div class="modal-backdrop" (click)="lostTarget.set(null)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header"><h3>Mark Enquiry Lost — {{ target.studentName }}</h3><button class="btn btn-ghost btn-sm" (click)="lostTarget.set(null)">✕</button></div>
          <form (ngSubmit)="submitMarkLost()">
            <div class="field">
              <label class="field-label">Reason *</label>
              <textarea class="textarea" rows="3" [(ngModel)]="lostReason" name="lReason" placeholder="e.g. Joined another school, Fee budget, Relocated..." required></textarea>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" (click)="lostTarget.set(null)">Cancel</button>
              <button type="submit" class="btn btn-danger">Mark Lost</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Convert Modal -->
    @if (convertTarget(); as target) {
      <div class="modal-backdrop" (click)="convertTarget.set(null)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header"><h3>Convert to Application — {{ target.studentName }}</h3><button class="btn btn-ghost btn-sm" (click)="convertTarget.set(null)">✕</button></div>
          <form (ngSubmit)="submitConvert()">
            <div style="display:grid; gap:12px;">
              <div class="field">
                <label class="field-label">Course / Program *</label>
                <select class="select" [(ngModel)]="convertForm.programId" name="cProg" required>
                  @for (p of programs(); track p.id) { <option [ngValue]="p.id">{{ p.name }}</option> }
                </select>
              </div>
              <div class="field"><label class="field-label">Date of Birth</label><input class="input" type="date" [(ngModel)]="convertForm.dateOfBirth" name="cDob" /></div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" (click)="convertTarget.set(null)">Cancel</button>
              <button type="submit" class="btn btn-primary">Create Application</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Admit Modal -->
    @if (admitTarget(); as target) {
      <div class="modal-backdrop" (click)="admitTarget.set(null)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header"><h3>Admit Student — {{ target.firstName }} {{ target.lastName || '' }}</h3><button class="btn btn-ghost btn-sm" (click)="admitTarget.set(null)">✕</button></div>
          <form (ngSubmit)="submitAdmit()">
            <div style="display:grid; gap:12px;">
              <div class="field">
                <label class="field-label">Assign Section</label>
                <select class="select" [(ngModel)]="admitForm.sectionId" name="aSec">
                  <option [ngValue]="null">Unassigned</option>
                  @for (s of sections(); track s.id) { <option [ngValue]="s.id">{{ programName(s.programId) }} - {{ s.name }}</option> }
                </select>
              </div>
              <div class="field"><label class="field-label">Roll No (optional)</label><input class="input" [(ngModel)]="admitForm.rollNo" name="aRoll" placeholder="e.g. 01" /></div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" (click)="admitTarget.set(null)">Cancel</button>
              <button type="submit" class="btn btn-success">Confirm Admission</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Reject Application Modal -->
    @if (rejectTarget(); as target) {
      <div class="modal-backdrop" (click)="rejectTarget.set(null)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header"><h3>Reject Application — {{ target.applicationNo }}</h3><button class="btn btn-ghost btn-sm" (click)="rejectTarget.set(null)">✕</button></div>
          <form (ngSubmit)="submitRejectApp()">
            <div class="field"><label class="field-label">Remarks</label><textarea class="textarea" rows="3" [(ngModel)]="rejectRemarks" name="rRem"></textarea></div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" (click)="rejectTarget.set(null)">Cancel</button>
              <button type="submit" class="btn btn-danger">Reject Application</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Seat Matrix Modal -->
    @if (showSeatModal()) {
      <div class="modal-backdrop" (click)="showSeatModal.set(false)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header"><h3>Set Course Seats</h3><button class="btn btn-ghost btn-sm" (click)="showSeatModal.set(false)">✕</button></div>
          <form (ngSubmit)="saveSeatMatrix()">
            <div style="display:grid; gap:12px;">
              <div class="field">
                <label class="field-label">Course *</label>
                <select class="select" [(ngModel)]="seatForm.programId" name="smProg" required>
                  @for (p of programs(); track p.id) { <option [ngValue]="p.id">{{ p.name }}</option> }
                </select>
              </div>
              <div class="grid-2" style="gap:10px;">
                <div class="field"><label class="field-label">Category</label><input class="input" [(ngModel)]="seatForm.category" name="smCat" /></div>
                <div class="field"><label class="field-label">Total Seats *</label><input class="input" type="number" min="1" [(ngModel)]="seatForm.totalSeats" name="smTot" required /></div>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" (click)="showSeatModal.set(false)">Cancel</button>
              <button type="submit" class="btn btn-primary">Save</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styles: [`
    .kpi-chips { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 16px; }
    .kpi-chip {
      display: inline-flex; align-items: center; gap: 8px; padding: 7px 14px;
      border-radius: 999px; border: 1px solid var(--border); background: #fff;
      font-size: 13px; cursor: pointer; transition: all 0.15s ease;
    }
    .kpi-chip:hover { border-color: var(--primary-light); }
    .kpi-chip.active { background: var(--primary-soft); border-color: var(--primary); color: var(--primary); }
    .chip-dot { width: 8px; height: 8px; border-radius: 999px; }
    .dot-blue { background: #2563eb; }
    .dot-amber { background: #d97706; }
    .dot-red { background: #dc2626; }
    .dot-green { background: #059669; }

    .filter-bar { display: grid; grid-template-columns: 1.6fr repeat(4, 1fr); gap: 10px; }
    @media (max-width: 960px) { .filter-bar { grid-template-columns: 1fr 1fr; } }

    .clickable-row { cursor: pointer; }
    .overdue-text { color: var(--danger); font-weight: 700; }
    .today-text { color: var(--warning); font-weight: 700; }

    .menu-wrap { position: relative; }
    .dropdown-menu {
      position: absolute; right: 0; top: 100%; margin-top: 4px; min-width: 170px;
      background: #fff; border: 1px solid var(--border); border-radius: 8px;
      box-shadow: var(--shadow-md); padding: 4px; z-index: 40;
    }
    .dropdown-menu button {
      width: 100%; text-align: left; border: none; background: transparent; padding: 8px 10px;
      border-radius: 6px; font-size: 12px; cursor: pointer; color: var(--text);
    }
    .dropdown-menu button:hover { background: var(--surface-alt); }
    .dropdown-menu button.danger { color: var(--danger); }

    .pager { display: flex; justify-content: space-between; align-items: center; padding-top: 12px; font-size: 12px; color: var(--muted); }

    .drawer-backdrop {
      position: fixed; inset: 0; background: rgba(15, 23, 42, 0.4); z-index: 1000;
      display: flex; justify-content: flex-end;
    }
    .drawer {
      width: 100%; max-width: 480px; height: 100%; background: #fff;
      padding: 22px; overflow-y: auto; box-shadow: var(--shadow-lg);
    }
    .muted-lbl { font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.04em; }

    .stepper { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 14px; }
    .step {
      font-size: 11px; font-weight: 600; padding: 4px 10px; border-radius: 999px;
      background: var(--surface-alt); color: var(--muted); border: 1px solid var(--border);
    }
    .step.done { background: var(--primary-soft); color: var(--primary); border-color: #bfdbfe; }

    .timeline { display: grid; gap: 10px; border-left: 2px solid var(--border); padding-left: 14px; }
    .timeline-item { position: relative; }
    .tl-title { font-size: 13px; font-weight: 600; display: flex; align-items: center; gap: 6px; }
    .tl-body { font-size: 12px; color: var(--text-secondary); margin-top: 2px; }
    .tl-time { font-size: 11px; color: var(--muted); margin-top: 2px; }

    .doc-row {
      display: flex; justify-content: space-between; align-items: center; gap: 10px;
      padding: 10px 12px; border: 1px solid var(--border); border-radius: 8px;
    }
    .dup-alert {
      background: var(--warning-soft); color: #92400e; padding: 10px 12px; border-radius: 8px;
      font-size: 12px; display: flex; justify-content: space-between; align-items: center; gap: 10px;
    }
  `]
})
export class AdmissionsComponent {
  readonly Math = Math;
  private readonly http = inject(HttpClient);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly activeTab = signal<'enquiries' | 'applications' | 'followups' | 'seats'>('enquiries');
  readonly activeChip = signal<'new' | 'today' | 'overdue' | 'admitted' | null>(null);
  readonly openMenuId = signal<number | null>(null);

  readonly stats = signal<any>({ newCount: 0, dueTodayCount: 0, overdueCount: 0, admittedCount: 0 });
  readonly enquiries = signal<any[]>([]);
  readonly enquiriesTotal = signal(0);
  readonly applications = signal<any[]>([]);
  readonly overdueQueue = signal<any[]>([]);
  readonly todayQueue = signal<any[]>([]);
  readonly seatMatrix = signal<any[]>([]);

  readonly campuses = signal<any[]>([]);
  readonly academicYears = signal<any[]>([]);
  readonly programs = signal<any[]>([]);
  readonly sections = signal<any[]>([]);
  readonly sources = signal<any[]>([]);
  readonly users = signal<any[]>([]);

  readonly drawerEnquiry = signal<any | null>(null);
  readonly timelineFollowUps = signal<any[]>([]);
  readonly timelineHistory = signal<any[]>([]);

  readonly drawerApp = signal<any | null>(null);
  readonly appDocuments = signal<any[]>([]);

  readonly showNewEnquiry = signal(false);
  readonly duplicateWarning = signal<string | null>(null);
  readonly enquiryError = signal<string | null>(null);
  readonly followUpTarget = signal<any | null>(null);
  readonly lostTarget = signal<any | null>(null);
  readonly convertTarget = signal<any | null>(null);
  readonly admitTarget = signal<any | null>(null);
  readonly rejectTarget = signal<any | null>(null);
  readonly showSeatModal = signal(false);

  readonly enquirySteps = [
    { id: 1, label: 'New' },
    { id: 2, label: 'Contacted' },
    { id: 3, label: 'Interested' },
    { id: 4, label: 'Visit' },
    { id: 5, label: 'Converted' }
  ];

  search = '';
  filterProgramId: number | null = null;
  filterStatus: number | null = null;
  filterSourceId: number | null = null;
  filterCounsellorId: number | null = null;
  page = 1;
  readonly pageSize = 20;

  enquiryForm: any = {
    campusId: 1, academicYearId: 1, studentName: '', guardianName: '',
    phone: '', programId: null, leadSourceId: null, assignedToUserId: null, nextFollowUpDate: ''
  };
  followUpForm: any = { mode: 'Call', outcome: 'Connected', nextStatus: 2, notes: '', nextFollowUpDate: '' };
  lostReason = '';
  convertForm = { programId: 0, dateOfBirth: '2012-01-01' };
  admitForm: { sectionId: number | null; rollNo: string } = { sectionId: null, rollNo: '' };
  rejectRemarks = '';
  seatForm = { academicYearId: 1, programId: 0, category: 'General', totalSeats: 40 };

  constructor() {
    this.loadLookups();
    this.refreshAll();
  }

  refreshAll() {
    this.http.get<any>(`${environment.apiBaseUrl}/admission/dashboard`).subscribe(v => this.stats.set(v));
    this.loadEnquiries();
    this.loadApplications();
  }

  loadLookups() {
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/campuses`).subscribe(v => {
      this.campuses.set(v);
      if (v.length) this.enquiryForm.campusId = v[0].id;
    });
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/academic-years`).subscribe(v => {
      this.academicYears.set(v);
      const curr = v.find(x => x.isCurrent) ?? v[0];
      if (curr) { this.enquiryForm.academicYearId = curr.id; this.seatForm.academicYearId = curr.id; }
    });
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/programs`).subscribe(v => {
      this.programs.set(v);
      if (v.length) this.seatForm.programId = v[0].id;
    });
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/sections`).subscribe(v => this.sections.set(v));
    this.http.get<any[]>(`${environment.apiBaseUrl}/admission/sources`).subscribe(v => {
      this.sources.set(v);
      if (v.length) this.enquiryForm.leadSourceId = v[0].id;
    });
    if (this.auth.hasPermission('Core.Users.View')) {
      this.http.get<any[]>(`${environment.apiBaseUrl}/core/users`).subscribe(v => this.users.set(v));
    }
  }

  loadEnquiries() {
    const params = new URLSearchParams();
    params.set('page', String(this.page));
    params.set('pageSize', String(this.pageSize));
    if (this.search.trim()) params.set('search', this.search.trim());
    if (this.filterProgramId) params.set('programId', String(this.filterProgramId));
    if (this.filterStatus) params.set('status', String(this.filterStatus));
    if (this.filterSourceId) params.set('leadSourceId', String(this.filterSourceId));
    if (this.filterCounsellorId) params.set('assignedToUserId', String(this.filterCounsellorId));
    if (this.activeChip() === 'today' || this.activeChip() === 'overdue') {
      params.set('dueFilter', this.activeChip()!);
    }

    this.http.get<any>(`${environment.apiBaseUrl}/admission/enquiries?${params.toString()}`).subscribe({
      next: res => {
        this.enquiries.set(res.items ?? []);
        this.enquiriesTotal.set(res.totalCount ?? 0);
      },
      error: () => this.enquiries.set([])
    });
  }

  loadApplications() {
    this.http.get<any[]>(`${environment.apiBaseUrl}/admission/applications`).subscribe({
      next: res => this.applications.set(res),
      error: () => this.applications.set([])
    });
  }

  loadFollowUpQueues() {
    this.http.get<any>(`${environment.apiBaseUrl}/admission/enquiries?dueFilter=overdue&pageSize=50`).subscribe(r => this.overdueQueue.set(r.items ?? []));
    this.http.get<any>(`${environment.apiBaseUrl}/admission/enquiries?dueFilter=today&pageSize=50`).subscribe(r => this.todayQueue.set(r.items ?? []));
  }

  loadSeatMatrix() {
    this.http.get<any[]>(`${environment.apiBaseUrl}/admission/seat-matrix`).subscribe(v => this.seatMatrix.set(v));
  }

  toggleChip(chip: 'new' | 'today' | 'overdue' | 'admitted') {
    if (this.activeChip() === chip) {
      this.clearFilters();
      return;
    }
    this.activeChip.set(chip);
    if (chip === 'admitted') {
      this.activeTab.set('applications');
      return;
    }
    this.activeTab.set('enquiries');
    this.filterStatus = chip === 'new' ? 1 : null;
    this.page = 1;
    this.loadEnquiries();
  }

  clearFilters() {
    this.activeChip.set(null);
    this.search = '';
    this.filterProgramId = null;
    this.filterStatus = null;
    this.filterSourceId = null;
    this.filterCounsellorId = null;
    this.page = 1;
    this.loadEnquiries();
  }

  toggleRowMenu(id: number) {
    this.openMenuId.set(this.openMenuId() === id ? null : id);
  }

  isEnquiryClosed(status: number) { return status === 5 || status === 6; }

  enquiryStatusLabel(s: number) {
    return ({ 1: 'New', 2: 'Contacted', 3: 'Interested', 4: 'Visit Scheduled', 5: 'Converted', 6: 'Lost' } as Record<number, string>)[s] ?? String(s);
  }

  enquiryBadge(s: number) {
    if (s === 5) return 'badge-success';
    if (s === 3 || s === 4) return 'badge-warning';
    if (s === 6) return 'badge-danger';
    return '';
  }

  appStatusLabel(s: number) {
    return ({ 1: 'Draft', 2: 'Submitted', 3: 'Verification', 4: 'Interview', 5: 'Approved', 6: 'Waitlisted', 7: 'Rejected', 8: 'Fee Pending', 9: 'Admitted' } as Record<number, string>)[s] ?? String(s);
  }

  appBadge(s: number) {
    if (s === 9) return 'badge-success';
    if (s === 5 || s === 3 || s === 8) return 'badge-warning';
    if (s === 7) return 'badge-danger';
    return '';
  }

  docStatusLabel(s: number) {
    return ({ 1: 'Pending', 2: 'Uploaded', 3: 'Verified', 4: 'Rejected' } as Record<number, string>)[s] ?? String(s);
  }

  programName(id: number) { return this.programs().find(p => p.id === id)?.name || `Course #${id}`; }
  sourceName(id: number) { return this.sources().find(s => s.id === id)?.name || '—'; }
  cleanPhone(p: string) { return (p || '').replace(/\D/g, ''); }

  isToday(d: string) {
    return new Date(d).toDateString() === new Date().toDateString();
  }

  isOverdue(d: string) {
    const dt = new Date(d);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return dt < today;
  }

  formatFollowUpDate(d: string) {
    const dt = new Date(d);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const cmp = new Date(dt);
    cmp.setHours(0, 0, 0, 0);
    if (cmp.getTime() === today.getTime()) return 'Today';
    if (cmp.getTime() === tomorrow.getTime()) return 'Tomorrow';
    if (cmp < today) return `Overdue (${dt.toLocaleDateString()})`;
    return dt.toLocaleDateString();
  }

  openNewEnquiry() {
    this.duplicateWarning.set(null);
    this.enquiryError.set(null);
    this.loadLookups();
    this.showNewEnquiry.set(true);
  }

  createEnquiry(allowDuplicate: boolean) {
    this.enquiryError.set(null);
    const payload = {
      ...this.enquiryForm,
      nextFollowUpDate: this.enquiryForm.nextFollowUpDate || null,
      allowDuplicate
    };
    this.http.post(`${environment.apiBaseUrl}/admission/enquiries`, payload).subscribe({
      next: () => {
        this.toast.success('Enquiry created.');
        this.enquiryForm = { ...this.enquiryForm, studentName: '', guardianName: '', phone: '', nextFollowUpDate: '' };
        this.duplicateWarning.set(null);
        this.enquiryError.set(null);
        this.showNewEnquiry.set(false);
        this.refreshAll();
      },
      error: err => {
        const msg = err?.error?.title || err?.error?.detail || err?.message || 'Could not create enquiry.';
        if (err.status === 409) {
          this.duplicateWarning.set(msg);
        } else {
          this.enquiryError.set(msg);
          this.toast.error(msg);
        }
      }
    });
  }

  openEnquiryDrawer(e: any) {
    this.drawerEnquiry.set(e);
    this.http.get<any>(`${environment.apiBaseUrl}/admission/enquiries/${e.id}/timeline`).subscribe(res => {
      this.timelineFollowUps.set(res.followUps ?? []);
      this.timelineHistory.set(res.history ?? []);
    });
  }

  openAppDrawer(a: any) {
    this.drawerApp.set(a);
    this.http.get<any[]>(`${environment.apiBaseUrl}/admission/applications/${a.id}/documents`).subscribe(v => this.appDocuments.set(v));
  }

  verifyDoc(appId: number, docId: number) {
    this.http.post(`${environment.apiBaseUrl}/admission/applications/${appId}/documents/${docId}/verify`, {}).subscribe(() => {
      this.toast.success('Document verified.');
      this.openAppDrawer(this.drawerApp());
    });
  }

  rejectDoc(appId: number, docId: number) {
    this.http.post(`${environment.apiBaseUrl}/admission/applications/${appId}/documents/${docId}/reject`, { remarks: 'Rejected' }).subscribe(() => {
      this.toast.info('Document rejected.');
      this.openAppDrawer(this.drawerApp());
    });
  }

  openFollowUp(e: any) {
    this.followUpForm = { mode: 'Call', outcome: 'Connected', nextStatus: e.status >= 2 ? e.status : 2, notes: '', nextFollowUpDate: '' };
    this.followUpTarget.set(e);
  }

  submitFollowUp() {
    const t = this.followUpTarget();
    if (!t) return;
    const payload = { ...this.followUpForm, nextFollowUpDate: this.followUpForm.nextFollowUpDate || null };
    this.http.post(`${environment.apiBaseUrl}/admission/enquiries/${t.id}/follow-ups`, payload).subscribe({
      next: () => {
        this.toast.success('Follow-up logged.');
        this.followUpTarget.set(null);
        this.refreshAll();
        if (this.activeTab() === 'followups') this.loadFollowUpQueues();
        if (this.drawerEnquiry()?.id === t.id) this.openEnquiryDrawer(t);
      },
      error: err => this.toast.error(err?.error?.title || 'Failed to log follow-up.')
    });
  }

  openMarkLost(e: any) {
    this.lostReason = '';
    this.lostTarget.set(e);
  }

  submitMarkLost() {
    const t = this.lostTarget();
    if (!t) return;
    this.http.post(`${environment.apiBaseUrl}/admission/enquiries/${t.id}/mark-lost`, { reason: this.lostReason }).subscribe({
      next: () => {
        this.toast.info('Enquiry marked as Lost.');
        this.lostTarget.set(null);
        this.refreshAll();
      },
      error: err => this.toast.error(err?.error?.title || 'Could not mark lost.')
    });
  }

  openConvert(e: any) {
    this.convertForm = { programId: e.programId || this.programs()[0]?.id || 0, dateOfBirth: '2012-01-01' };
    this.convertTarget.set(e);
  }

  submitConvert() {
    const t = this.convertTarget();
    if (!t) return;
    this.http.post(`${environment.apiBaseUrl}/admission/enquiries/${t.id}/convert`, this.convertForm).subscribe({
      next: () => {
        this.toast.success('Converted to application.');
        this.convertTarget.set(null);
        this.drawerEnquiry.set(null);
        this.refreshAll();
        this.activeTab.set('applications');
      },
      error: err => this.toast.error(err?.error?.title || 'Could not convert enquiry.')
    });
  }

  submitApp(a: any) {
    this.http.post(`${environment.apiBaseUrl}/admission/applications/${a.id}/submit`, {}).subscribe(() => {
      this.toast.success('Application submitted.'); this.refreshAll();
    });
  }

  verifyApp(a: any) {
    this.http.post(`${environment.apiBaseUrl}/admission/applications/${a.id}/verify`, {}).subscribe(() => {
      this.toast.success('Moved to document verification.'); this.refreshAll();
    });
  }

  approveApp(a: any) {
    this.http.post(`${environment.apiBaseUrl}/admission/applications/${a.id}/approve`, {}).subscribe({
      next: () => { this.toast.success('Application approved.'); this.refreshAll(); },
      error: err => this.toast.error(err?.error?.title || 'Could not approve.')
    });
  }

  openRejectApp(a: any) {
    this.rejectRemarks = '';
    this.rejectTarget.set(a);
  }

  submitRejectApp() {
    const t = this.rejectTarget();
    if (!t) return;
    this.http.post(`${environment.apiBaseUrl}/admission/applications/${t.id}/reject`, { remarks: this.rejectRemarks }).subscribe({
      next: () => { this.toast.info('Application rejected.'); this.rejectTarget.set(null); this.refreshAll(); },
      error: err => this.toast.error(err?.error?.title || 'Could not reject.')
    });
  }

  openAdmit(a: any) {
    this.admitForm = { sectionId: null, rollNo: '' };
    this.admitTarget.set(a);
  }

  submitAdmit() {
    const t = this.admitTarget();
    if (!t) return;
    this.http.post(`${environment.apiBaseUrl}/admission/applications/${t.id}/admit`, this.admitForm).subscribe({
      next: () => {
        this.toast.success('Student admitted and enrolled in SIS!');
        this.admitTarget.set(null);
        this.refreshAll();
      },
      error: err => this.toast.error(err?.error?.title || 'Could not admit student.')
    });
  }

  saveSeatMatrix() {
    this.http.post(`${environment.apiBaseUrl}/admission/seat-matrix`, this.seatForm).subscribe({
      next: () => {
        this.toast.success('Seat matrix updated.');
        this.showSeatModal.set(false);
        this.loadSeatMatrix();
      },
      error: () => this.toast.error('Could not save seat matrix.')
    });
  }
}
