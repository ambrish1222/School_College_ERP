import { Component, computed, inject, signal } from '@angular/core';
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
        <button class="btn btn-outline" (click)="exportExcel()" [disabled]="exporting()">
          {{ exporting() === 'excel' ? 'Exporting...' : '📊 Export Excel' }}
        </button>
        <button class="btn btn-outline" (click)="exportPdf()" [disabled]="exporting()">
          {{ exporting() === 'pdf' ? 'Exporting...' : '📄 Export PDF' }}
        </button>
        @if (auth.hasPermission('Admission.Manage')) {
          <button class="btn btn-outline" (click)="openBulkUpload()">⬆ Bulk Upload</button>
          <button class="btn btn-primary" (click)="openNewEnquiry()">+ New Enquiry</button>
        }
      </div>
    </div>

    <!-- Clickable KPI Stat Cards -->
    <div class="crm-kpi-grid">
      <button class="crm-kpi-card kpi-blue" [class.active]="activeChip() === 'new'" (click)="toggleChip('new')">
        <div class="crm-kpi-top">
          <span class="crm-kpi-label">New Enquiries</span>
          <span class="crm-kpi-icon icon-blue">✨</span>
        </div>
        <div class="crm-kpi-val">{{ stats().newCount }}</div>
        <div class="crm-kpi-sub">Awaiting first contact</div>
      </button>

      <button class="crm-kpi-card kpi-amber" [class.active]="activeChip() === 'today'" (click)="toggleChip('today')">
        <div class="crm-kpi-top">
          <span class="crm-kpi-label">Due Today</span>
          <span class="crm-kpi-icon icon-amber">⏰</span>
        </div>
        <div class="crm-kpi-val">{{ stats().dueTodayCount }}</div>
        <div class="crm-kpi-sub">Scheduled follow-ups</div>
      </button>

      <button class="crm-kpi-card kpi-red" [class.active]="activeChip() === 'overdue'" (click)="toggleChip('overdue')">
        <div class="crm-kpi-top">
          <span class="crm-kpi-label">Overdue</span>
          <span class="crm-kpi-icon icon-red">⚠️</span>
        </div>
        <div class="crm-kpi-val">{{ stats().overdueCount }}</div>
        <div class="crm-kpi-sub">Needs immediate attention</div>
      </button>

      <button class="crm-kpi-card kpi-green" [class.active]="activeChip() === 'admitted'" (click)="toggleChip('admitted')">
        <div class="crm-kpi-top">
          <span class="crm-kpi-label">Admitted</span>
          <span class="crm-kpi-icon icon-green">🎓</span>
        </div>
        <div class="crm-kpi-val">{{ stats().admittedCount }}</div>
        <div class="crm-kpi-sub">Enrolled in SIS</div>
      </button>
    </div>

    <!-- Tabs -->
    <div class="tabs">
      <button class="tab" [class.active]="activeTab() === 'enquiries'" (click)="activeTab.set('enquiries')">
        <span>📋 Enquiries</span>
        <span class="tab-count">{{ enquiriesTotal() }}</span>
      </button>
      <button class="tab" [class.active]="activeTab() === 'applications'" (click)="activeTab.set('applications')">
        <span>📄 Applications</span>
        <span class="tab-count">{{ applications().length }}</span>
      </button>
      <button class="tab" [class.active]="activeTab() === 'followups'" (click)="activeTab.set('followups'); loadFollowUpQueues()">
        <span>📞 Follow-ups</span>
      </button>
      <button class="tab" [class.active]="activeTab() === 'seats'" (click)="activeTab.set('seats'); loadSeatMatrix()">
        <span>🪑 Seat Matrix</span>
      </button>
    </div>

    @switch (activeTab()) {
      @case ('enquiries') {
        <div class="card filter-card">
          <div class="filter-bar">
            <div class="search-wrap">
              <span class="search-icon">🔍</span>
              <input class="input search-input" [(ngModel)]="search" (ngModelChange)="page = 1; loadEnquiries()" placeholder="Search student, guardian, phone, ENQ no..." />
            </div>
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
          @if (activeChip() || search || filterProgramId || filterStatus || filterSourceId || filterCounsellorId) {
            <div style="display:flex; justify-content:flex-end; margin-top:8px;">
              <button class="btn btn-ghost btn-sm" (click)="clearFilters()">✕ Clear all filters</button>
            </div>
          }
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
                    <td><span class="enq-code">{{ e.enquiryNo }}</span></td>
                    <td>
                      <div class="stu-cell">
                        <div class="stu-avatar">{{ (e.studentName || 'S').charAt(0).toUpperCase() }}</div>
                        <div>
                          <div style="font-weight:600; color:var(--text);">{{ e.studentName }}</div>
                          <div style="font-size:11.5px; color:var(--muted);">{{ e.programId ? programName(e.programId) : 'Course not selected' }}</div>
                        </div>
                      </div>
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
                            <button class="btn btn-ghost btn-sm" (click)="toggleRowMenu(e.id, $event)" aria-label="More actions">⋮</button>
                            @if (openMenuId() === e.id) {
                              <div class="menu-backdrop" (click)="openMenuId.set(null)"></div>
                              <div class="dropdown-menu"
                                   [class.upwards]="menuPos().upwards"
                                   [style.top.px]="menuPos().top"
                                   [style.right.px]="menuPos().right"
                                   (click)="openMenuId.set(null)">
                                <button (click)="openFollowUp(e)"><span class="dm-icon">📞</span> Log Follow-up</button>
                                <button (click)="openConvert(e)"><span class="dm-icon">🎓</span> Convert to Application</button>
                                <div class="dm-divider"></div>
                                <button class="danger" (click)="openMarkLost(e)"><span class="dm-icon">✕</span> Mark as Lost</button>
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
                    <td><span class="enq-code">{{ a.applicationNo }}</span></td>
                    <td>
                      <div class="stu-cell">
                        <div class="stu-avatar">{{ (a.firstName || 'A').charAt(0).toUpperCase() }}</div>
                        <div style="font-weight:600; color:var(--text);">{{ a.firstName }} {{ a.lastName || '' }}</div>
                      </div>
                    </td>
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
          <div class="card queue-card queue-overdue">
            <div class="card-header">
              <div>
                <h3 class="card-title" style="color:var(--danger);">⚠️ Overdue Follow-ups ({{ overdueQueue().length }})</h3>
                <p class="card-subtitle">Needs immediate attention</p>
              </div>
            </div>
            <div class="table-wrap">
              <table class="table">
                <thead><tr><th>Student</th><th>Phone</th><th>Due</th><th style="text-align:right;">Action</th></tr></thead>
                <tbody>
                  @for (e of overdueQueue(); track e.id) {
                    <tr>
                      <td>
                        <div class="stu-cell">
                          <div class="stu-avatar">{{ (e.studentName || 'S').charAt(0).toUpperCase() }}</div>
                          <div>
                            <div style="font-weight:600;">{{ e.studentName }}</div>
                            <div style="font-size:11px; color:var(--muted);">{{ e.enquiryNo }}</div>
                          </div>
                        </div>
                      </td>
                      <td>{{ e.phone }}</td>
                      <td><span class="overdue-text">{{ formatFollowUpDate(e.nextFollowUpDate) }}</span></td>
                      <td style="text-align:right;"><button class="btn btn-outline btn-sm" (click)="openFollowUp(e)">📞 Log Call</button></td>
                    </tr>
                  } @empty {
                    <tr><td colspan="4" class="empty-state"><strong>All caught up!</strong>No overdue follow-ups.</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </div>

          <div class="card queue-card queue-today">
            <div class="card-header">
              <div>
                <h3 class="card-title" style="color:var(--warning);">⏰ Due Today ({{ todayQueue().length }})</h3>
                <p class="card-subtitle">Scheduled for today</p>
              </div>
            </div>
            <div class="table-wrap">
              <table class="table">
                <thead><tr><th>Student</th><th>Phone</th><th>Status</th><th style="text-align:right;">Action</th></tr></thead>
                <tbody>
                  @for (e of todayQueue(); track e.id) {
                    <tr>
                      <td>
                        <div class="stu-cell">
                          <div class="stu-avatar">{{ (e.studentName || 'S').charAt(0).toUpperCase() }}</div>
                          <div>
                            <div style="font-weight:600;">{{ e.studentName }}</div>
                            <div style="font-size:11px; color:var(--muted);">{{ e.enquiryNo }}</div>
                          </div>
                        </div>
                      </td>
                      <td>{{ e.phone }}</td>
                      <td><span class="badge">{{ enquiryStatusLabel(e.status) }}</span></td>
                      <td style="text-align:right;"><button class="btn btn-primary btn-sm" (click)="openFollowUp(e)">📞 Log Call</button></td>
                    </tr>
                  } @empty {
                    <tr><td colspan="4" class="empty-state"><strong>Nothing scheduled</strong>No follow-ups due today.</td></tr>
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
            <div>
              <h3 class="card-title">Seat Matrix</h3>
              <p class="card-subtitle">Track intake capacity and filled seats per course</p>
            </div>
            <div class="header-actions">
              @if (seatMatrix().length > 0) {
                <span class="badge badge-neutral">Total: {{ seatTotals().total }}</span>
                <span class="badge">Filled: {{ seatTotals().filled }}</span>
                <span class="badge badge-success">Available: {{ seatTotals().available }}</span>
              }
              @if (auth.hasPermission('Admission.Manage')) {
                <button class="btn btn-primary btn-sm" (click)="openNewSeatModal()">+ Set Course Seats</button>
              }
            </div>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Category</th>
                  <th>Total Seats</th>
                  <th>Filled</th>
                  <th>Available</th>
                  <th style="min-width:170px;">Occupancy</th>
                  @if (auth.hasPermission('Admission.Manage')) {
                    <th style="text-align:right;">Action</th>
                  }
                </tr>
              </thead>
              <tbody>
                @for (s of seatMatrix(); track s.id) {
                  <tr>
                    <td><strong>{{ programName(s.programId) }}</strong></td>
                    <td><span class="badge">{{ s.category }}</span></td>
                    <td>{{ s.totalSeats }}</td>
                    <td>{{ s.filledSeats }}</td>
                    <td><strong [style.color]="(s.totalSeats - s.filledSeats) <= 0 ? 'var(--danger)' : 'var(--success)'">{{ s.totalSeats - s.filledSeats }}</strong></td>
                    <td>
                      <div class="seat-bar-wrap">
                        <div class="seat-bar">
                          <div class="seat-bar-fill"
                               [style.width.%]="s.totalSeats > 0 ? Math.min(100, (s.filledSeats / s.totalSeats) * 100) : 0"
                               [class.full]="s.filledSeats >= s.totalSeats"
                               [class.warn]="s.totalSeats > 0 && (s.filledSeats / s.totalSeats) >= 0.75 && s.filledSeats < s.totalSeats"></div>
                        </div>
                        <span class="seat-pct">{{ s.totalSeats > 0 ? Math.round((s.filledSeats / s.totalSeats) * 100) : 0 }}%</span>
                      </div>
                    </td>
                    @if (auth.hasPermission('Admission.Manage')) {
                      <td style="text-align:right;">
                        <button class="btn btn-outline btn-sm" (click)="editSeatMatrix(s)">Edit</button>
                      </td>
                    }
                  </tr>
                } @empty {
                  <tr><td [attr.colspan]="auth.hasPermission('Admission.Manage') ? 7 : 6" class="empty-state"><strong>No seat limits configured</strong>Admissions are currently unrestricted until seat limits are added.</td></tr>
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

    <!-- New Enquiry Modal -->
    @if (showNewEnquiry()) {
      <div class="modal-backdrop" (click)="showNewEnquiry.set(false)">
        <div class="modal modal-enquiry" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div class="modal-title-group">
              <div class="modal-icon">📝</div>
              <div>
                <h3>New Admission Enquiry</h3>
                <p class="modal-subtitle">Capture lead details and schedule the first follow-up</p>
              </div>
            </div>
            <button class="btn btn-ghost btn-sm" (click)="showNewEnquiry.set(false)" aria-label="Close">✕</button>
          </div>
          <form (ngSubmit)="createEnquiry(false)">
            <div class="form-sections">
              <div class="form-section">
                <div class="form-section-title">Student &amp; Guardian Details</div>
                <div class="form-grid-2">
                  <div class="field">
                    <label class="field-label">Student Name *</label>
                    <input class="input" [(ngModel)]="enquiryForm.studentName" name="eStu" placeholder="e.g. Aarav Sharma" required />
                  </div>
                  <div class="field">
                    <label class="field-label">Guardian Name *</label>
                    <input class="input" [(ngModel)]="enquiryForm.guardianName" name="eGuard" placeholder="e.g. Rajesh Sharma" required />
                  </div>
                  <div class="field">
                    <label class="field-label">Mobile Number *</label>
                    <input class="input" type="tel" [(ngModel)]="enquiryForm.phone" name="ePhone" placeholder="e.g. 9876543210" required />
                  </div>
                  <div class="field">
                    <label class="field-label">Email Address</label>
                    <input class="input" type="email" [(ngModel)]="enquiryForm.email" name="eEmail" placeholder="e.g. parent@example.com" />
                  </div>
                </div>
              </div>

              <div class="form-section">
                <div class="form-section-title">Course &amp; Lead Assignment</div>
                <div class="form-grid-2">
                  <div class="field">
                    <label class="field-label">Course / Class</label>
                    <select class="select" [(ngModel)]="enquiryForm.programId" name="eProg">
                      <option [ngValue]="null">Select Course</option>
                      @for (p of programs(); track p.id) { <option [ngValue]="p.id">{{ p.name }}</option> }
                    </select>
                  </div>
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
                  <div class="field">
                    <label class="field-label">Next Follow-Up Date</label>
                    <input class="input" type="date" [(ngModel)]="enquiryForm.nextFollowUpDate" name="eNext" />
                    <div class="date-presets">
                      <button type="button" class="preset-chip" (click)="setFollowUpOffset(0)">Today</button>
                      <button type="button" class="preset-chip" (click)="setFollowUpOffset(1)">Tomorrow</button>
                      <button type="button" class="preset-chip" (click)="setFollowUpOffset(3)">+3 Days</button>
                      <button type="button" class="preset-chip" (click)="setFollowUpOffset(7)">Next Week</button>
                    </div>
                  </div>
                </div>
              </div>

              <div class="field">
                <label class="field-label">Notes / Remarks</label>
                <textarea class="textarea" rows="2" [(ngModel)]="enquiryForm.notes" name="eNotes" placeholder="Course interest, scholarship query, or preferred call time..."></textarea>
              </div>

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
              <button type="submit" class="btn btn-primary">✓ Save Enquiry</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Bulk Upload Enquiries Modal -->
    @if (showBulkUpload()) {
      <div class="modal-backdrop" (click)="showBulkUpload.set(false)">
        <div class="modal modal-enquiry" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div class="modal-title-group">
              <div class="modal-icon">📤</div>
              <div>
                <h3>Bulk Upload Enquiries</h3>
                <p class="modal-subtitle">Import multiple leads at once from an Excel (.xlsx, .xls) or CSV file</p>
              </div>
            </div>
            <button class="btn btn-ghost btn-sm" (click)="showBulkUpload.set(false)" aria-label="Close">✕</button>
          </div>
          <div class="form-sections">
            <div class="form-section" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
              <div style="flex:1; min-width:240px;">
                <div class="form-section-title" style="margin-bottom:6px;">Template &amp; Columns</div>
                <div class="col-chips">
                  <span class="col-chip col-req">StudentName *</span>
                  <span class="col-chip col-req">GuardianName *</span>
                  <span class="col-chip col-req">Phone *</span>
                  <span class="col-chip">Email</span>
                  <span class="col-chip">ProgramName</span>
                  <span class="col-chip">LeadSourceName</span>
                  <span class="col-chip">NextFollowUpDate</span>
                  <span class="col-chip">Notes</span>
                </div>
              </div>
              <button type="button" class="btn btn-outline btn-sm" (click)="downloadBulkTemplate()">⬇ Download Template (.xlsx)</button>
            </div>

            <div class="form-section">
              <div class="form-section-title">Target Institution Context</div>
              <div class="form-grid-2">
                <div class="field">
                  <label class="field-label">Campus</label>
                  <select class="select" [(ngModel)]="bulkCampusId" name="bCampus">
                    @for (c of campuses(); track c.id) { <option [ngValue]="c.id">{{ c.name }}</option> }
                  </select>
                </div>
                <div class="field">
                  <label class="field-label">Academic Year</label>
                  <select class="select" [(ngModel)]="bulkAcademicYearId" name="bAy">
                    @for (ay of academicYears(); track ay.id) { <option [ngValue]="ay.id">{{ ay.name }}</option> }
                  </select>
                </div>
              </div>
            </div>

            <div class="field">
              <label class="field-label">Upload Spreadsheet *</label>
              <label class="dropzone"
                     [class.drag-over]="bulkDragOver()"
                     [class.has-file]="bulkFileName()"
                     (dragover)="onBulkDragOver($event)"
                     (dragleave)="bulkDragOver.set(false)"
                     (drop)="onBulkDrop($event)">
                <input type="file" accept=".xlsx,.xls,.csv" (change)="onBulkFileSelected($event)" hidden />
                @if (bulkFileName()) {
                  <div class="dropzone-icon">✅</div>
                  <div class="dropzone-title">{{ bulkFileName() }}</div>
                  <div class="dropzone-sub">{{ bulkRows().length }} row(s) ready to import · Click to choose another file</div>
                } @else {
                  <div class="dropzone-icon">📄</div>
                  <div class="dropzone-title">Click to browse or drag &amp; drop file here</div>
                  <div class="dropzone-sub">Supports Excel (.xlsx, .xls) and CSV (.csv)</div>
                }
              </label>
            </div>

            <label class="dup-toggle">
              <input type="checkbox" [(ngModel)]="bulkAllowDuplicate" name="bDup" />
              <div>
                <div style="font-weight:600; font-size:12.5px;">Allow duplicate phone numbers</div>
                <div style="font-size:11px; color:var(--muted);">By default, rows matching an active enquiry phone number are skipped.</div>
              </div>
            </label>

            @if (bulkRows().length > 0) {
              <div>
                <div style="font-size:12px; font-weight:700; color:var(--text-secondary); margin-bottom:6px;">
                  Previewing first {{ Math.min(5, bulkRows().length) }} of {{ bulkRows().length }} row(s)
                </div>
                <div class="table-wrap" style="max-height:190px; border:1px solid var(--border); border-radius:10px;">
                  <table class="table">
                    <thead><tr><th>#</th><th>Student</th><th>Guardian</th><th>Phone</th><th>Course</th><th>Source</th></tr></thead>
                    <tbody>
                      @for (r of bulkRows().slice(0, 5); track $index) {
                        <tr>
                          <td>{{ $index + 1 }}</td>
                          <td><strong>{{ r.studentName || '—' }}</strong></td>
                          <td>{{ r.guardianName || '—' }}</td>
                          <td>{{ r.phone || '—' }}</td>
                          <td>{{ r.programName || '—' }}</td>
                          <td>{{ r.leadSourceName || '—' }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </div>
            }

            @if (bulkResult(); as res) {
              <div class="form-section">
                <div style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom:6px;">
                  <span class="badge badge-success">✓ Imported: {{ res.importedCount }}</span>
                  @if (res.skippedCount > 0) {
                    <span class="badge badge-danger">✕ Skipped: {{ res.skippedCount }}</span>
                  }
                </div>
                @if (res.errors?.length) {
                  <div style="max-height:130px; overflow-y:auto; font-size:12px; color:#991b1b; display:grid; gap:4px; margin-top:6px;">
                    @for (err of res.errors; track err.row) {
                      <div>Row {{ err.row }}: {{ err.message }}</div>
                    }
                  </div>
                }
              </div>
            }
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline" (click)="showBulkUpload.set(false)">Close</button>
            <button type="button" class="btn btn-primary" [disabled]="bulkUploading() || bulkRows().length === 0" (click)="submitBulkUpload()">
              {{ bulkUploading() ? 'Uploading...' : '⬆ Import ' + bulkRows().length + ' Enquiries' }}
            </button>
          </div>
        </div>
      </div>
    }

    <!-- Follow-up Modal -->
    @if (followUpTarget(); as target) {
      <div class="modal-backdrop" (click)="followUpTarget.set(null)">
        <div class="modal modal-enquiry" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div class="modal-title-group">
              <div class="modal-icon">📞</div>
              <div>
                <h3>Log Follow-Up</h3>
                <p class="modal-subtitle">{{ target.studentName || target.enquiryNo }} {{ target.phone ? '· ' + target.phone : '' }}</p>
              </div>
            </div>
            <button class="btn btn-ghost btn-sm" (click)="followUpTarget.set(null)" aria-label="Close">✕</button>
          </div>
          <form (ngSubmit)="submitFollowUp()">
            <div class="form-sections">
              <div class="form-section">
                <div class="form-section-title">Interaction Details</div>
                <div class="form-grid-2">
                  <div class="field">
                    <label class="field-label">Mode</label>
                    <select class="select" [(ngModel)]="followUpForm.mode" name="fuMode">
                      <option value="Call">📞 Call</option>
                      <option value="WhatsApp">💬 WhatsApp</option>
                      <option value="Walk-in">🏫 Campus Visit</option>
                      <option value="Email">✉️ Email</option>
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
                  <div class="field">
                    <label class="field-label">Move Status To</label>
                    <select class="select" [(ngModel)]="followUpForm.nextStatus" name="fuStat">
                      <option [ngValue]="2">Contacted</option>
                      <option [ngValue]="3">Interested</option>
                      <option [ngValue]="4">Visit Scheduled</option>
                    </select>
                  </div>
                  <div class="field">
                    <label class="field-label">Next Follow-Up Date</label>
                    <input class="input" type="date" [(ngModel)]="followUpForm.nextFollowUpDate" name="fuDate" />
                    <div class="date-presets">
                      <button type="button" class="preset-chip" (click)="setFollowUpFormOffset(1)">Tomorrow</button>
                      <button type="button" class="preset-chip" (click)="setFollowUpFormOffset(3)">+3 Days</button>
                      <button type="button" class="preset-chip" (click)="setFollowUpFormOffset(7)">Next Week</button>
                    </div>
                  </div>
                </div>
              </div>

              <div class="field">
                <label class="field-label">Notes *</label>
                <textarea class="textarea" rows="3" [(ngModel)]="followUpForm.notes" name="fuNotes" placeholder="Summary of conversation, parent feedback, or next steps..." required></textarea>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" (click)="followUpTarget.set(null)">Cancel</button>
              <button type="submit" class="btn btn-primary">✓ Save Follow-Up</button>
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
        <div class="modal modal-enquiry" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div class="modal-title-group">
              <div class="modal-icon">🪑</div>
              <div>
                <h3>Set Course Seats</h3>
                <p class="modal-subtitle">Configure intake capacity by course and admission category</p>
              </div>
            </div>
            <button class="btn btn-ghost btn-sm" (click)="showSeatModal.set(false)" aria-label="Close">✕</button>
          </div>
          <form (ngSubmit)="saveSeatMatrix()">
            <div class="form-sections">
              <div class="form-section">
                <div class="form-section-title">Capacity Configuration</div>
                <div style="display:grid; gap:12px;">
                  <div class="field">
                    <label class="field-label">Course *</label>
                    <select class="select" [(ngModel)]="seatForm.programId" name="smProg" required>
                      @for (p of programs(); track p.id) { <option [ngValue]="p.id">{{ p.name }}</option> }
                    </select>
                  </div>
                  <div class="form-grid-2">
                    <div class="field">
                      <label class="field-label">Category</label>
                      <input class="input" [(ngModel)]="seatForm.category" name="smCat" placeholder="e.g. General" />
                      <div class="date-presets">
                        <button type="button" class="preset-chip" (click)="seatForm.category = 'General'">General</button>
                        <button type="button" class="preset-chip" (click)="seatForm.category = 'OBC'">OBC</button>
                        <button type="button" class="preset-chip" (click)="seatForm.category = 'SC/ST'">SC/ST</button>
                        <button type="button" class="preset-chip" (click)="seatForm.category = 'Management'">Management</button>
                      </div>
                    </div>
                    <div class="field">
                      <label class="field-label">Total Seats *</label>
                      <input class="input" type="number" min="1" [(ngModel)]="seatForm.totalSeats" name="smTot" placeholder="e.g. 40" required />
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" (click)="showSeatModal.set(false)">Cancel</button>
              <button type="submit" class="btn btn-primary">✓ Save Seats</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styles: [`
    .crm-kpi-grid {
      display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; margin-bottom: 18px;
    }
    @media (max-width: 900px) { .crm-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 520px) { .crm-kpi-grid { grid-template-columns: 1fr; } }

    .crm-kpi-card {
      text-align: left; background: #fff; border: 1px solid var(--border);
      border-top: 3px solid var(--primary); border-radius: 13px; padding: 14px 16px;
      cursor: pointer; transition: all 0.16s ease; box-shadow: var(--shadow-sm);
    }
    .crm-kpi-card:hover { transform: translateY(-2px); box-shadow: var(--shadow-md); }
    .crm-kpi-card.active { background: var(--primary-soft); border-color: var(--primary); box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.14); }
    .kpi-blue { border-top-color: #2563eb; }
    .kpi-amber { border-top-color: #d97706; }
    .kpi-red { border-top-color: #dc2626; }
    .kpi-green { border-top-color: #059669; }
    .crm-kpi-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .crm-kpi-label { font-size: 12px; font-weight: 600; color: var(--muted); }
    .crm-kpi-icon {
      width: 28px; height: 28px; border-radius: 8px; display: grid; place-items: center; font-size: 13px;
    }
    .icon-blue { background: rgba(37, 99, 235, 0.1); }
    .icon-amber { background: rgba(217, 119, 6, 0.12); }
    .icon-red { background: rgba(220, 38, 38, 0.1); }
    .icon-green { background: rgba(5, 150, 105, 0.1); }
    .crm-kpi-val {
      font-family: 'Plus Jakarta Sans', sans-serif; font-size: 24px; font-weight: 800;
      color: var(--text); margin: 4px 0 2px; line-height: 1.15;
    }
    .crm-kpi-sub { font-size: 11px; color: var(--muted); }

    .filter-card { margin-bottom: 14px; padding: 14px; }
    .filter-bar { display: grid; grid-template-columns: 1.6fr repeat(4, 1fr); gap: 10px; align-items: center; }
    .search-wrap { position: relative; }
    .search-icon {
      position: absolute; left: 11px; top: 50%; transform: translateY(-50%);
      font-size: 13px; opacity: 0.55; pointer-events: none;
    }
    .search-input { padding-left: 32px; }
    @media (max-width: 960px) { .filter-bar { grid-template-columns: 1fr 1fr; } }

    .enq-code {
      display: inline-block; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12px; font-weight: 700; color: var(--primary);
      background: var(--primary-soft); padding: 3px 8px; border-radius: 6px;
    }
    .stu-cell { display: flex; align-items: center; gap: 10px; }
    .stu-avatar {
      width: 32px; height: 32px; border-radius: 999px;
      background: linear-gradient(135deg, #eff6ff, #dbeafe); color: var(--primary);
      border: 1px solid rgba(37, 99, 235, 0.15);
      display: grid; place-items: center; font-size: 12px; font-weight: 700; flex-shrink: 0;
    }
    .tab-count {
      display: inline-flex; align-items: center; justify-content: center;
      min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px;
      font-size: 11px; font-weight: 700;
      background: rgba(15, 23, 42, 0.08); color: var(--text-secondary);
    }
    .tab.active .tab-count { background: var(--primary-soft); color: var(--primary); }
    .queue-card { border-top: 3px solid var(--border); }
    .queue-overdue { border-top-color: var(--danger); }
    .queue-today { border-top-color: var(--warning); }
    .seat-bar-wrap { display: flex; align-items: center; gap: 10px; max-width: 220px; }
    .seat-bar { flex: 1; height: 8px; border-radius: 999px; background: var(--surface-alt); border: 1px solid var(--border); overflow: hidden; }
    .seat-bar-fill { height: 100%; border-radius: 999px; background: var(--success); transition: width 0.25s ease; }
    .seat-bar-fill.warn { background: var(--warning); }
    .seat-bar-fill.full { background: var(--danger); }
    .seat-pct { font-size: 11.5px; font-weight: 700; color: var(--muted); min-width: 34px; text-align: right; }

    .clickable-row { cursor: pointer; }
    .overdue-text { color: var(--danger); font-weight: 700; }
    .today-text { color: var(--warning); font-weight: 700; }

    .menu-wrap { position: relative; }
    .menu-backdrop { position: fixed; inset: 0; z-index: 1499; }
    .dropdown-menu {
      position: fixed; min-width: 196px;
      background: #fff; border: 1px solid var(--border); border-radius: 11px;
      box-shadow: var(--shadow-lg); padding: 6px; z-index: 1500;
    }
    .dropdown-menu.upwards { transform: translateY(-100%); }
    .dropdown-menu button {
      width: 100%; text-align: left; border: none; background: transparent; padding: 8px 10px;
      border-radius: 7px; font-size: 12.5px; font-weight: 500; cursor: pointer; color: var(--text);
      display: flex; align-items: center; gap: 8px; transition: background 0.12s ease;
    }
    .dropdown-menu button:hover { background: var(--surface-alt); }
    .dropdown-menu button.danger { color: var(--danger); }
    .dropdown-menu button.danger:hover { background: var(--danger-soft); }
    .dm-icon { width: 16px; text-align: center; font-size: 13px; }
    .dm-divider { height: 1px; background: var(--border); margin: 4px 2px; }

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
    .modal-enquiry { max-width: 660px; }
    .modal-title-group { display: flex; align-items: center; gap: 12px; }
    .modal-icon {
      width: 38px; height: 38px; border-radius: 10px;
      background: var(--primary-soft); border: 1px solid rgba(37, 99, 235, 0.16);
      display: grid; place-items: center; font-size: 17px; flex-shrink: 0;
    }
    .modal-subtitle { margin: 2px 0 0; font-size: 12px; color: var(--muted); }
    .form-sections { display: grid; gap: 14px; }
    .form-section {
      padding: 14px; border-radius: 12px;
      background: var(--surface-alt); border: 1px solid var(--border);
    }
    .form-section-title {
      font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em;
      color: var(--primary); margin-bottom: 10px;
    }
    .form-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .date-presets { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 4px; }
    .preset-chip {
      border: 1px solid var(--border); background: #fff; color: var(--text-secondary);
      border-radius: 999px; padding: 3px 9px; font-size: 11px; font-weight: 600;
      cursor: pointer; transition: all 0.15s ease;
    }
    .preset-chip:hover { border-color: var(--primary); color: var(--primary); background: var(--primary-soft); }
    .col-chips { display: flex; flex-wrap: wrap; gap: 5px; }
    .col-chip {
      font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 6px;
      background: #fff; border: 1px solid var(--border); color: var(--muted);
    }
    .col-req { background: var(--primary-soft); color: var(--primary); border-color: rgba(37, 99, 235, 0.2); }
    .dropzone {
      display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;
      padding: 22px 16px; border-radius: 12px;
      border: 1.5px dashed var(--border-strong); background: var(--surface-alt);
      cursor: pointer; transition: all 0.16s ease;
    }
    .dropzone:hover, .dropzone.drag-over {
      border-color: var(--primary); background: var(--primary-soft);
    }
    .dropzone.has-file {
      border-color: var(--success); background: var(--success-soft);
    }
    .dropzone-icon { font-size: 24px; margin-bottom: 6px; }
    .dropzone-title { font-size: 13px; font-weight: 600; color: var(--text); }
    .dropzone-sub { font-size: 11.5px; color: var(--muted); margin-top: 2px; }
    .dup-toggle {
      display: flex; align-items: flex-start; gap: 10px; cursor: pointer;
      padding: 10px 12px; border-radius: 10px; border: 1px solid var(--border); background: #fff;
    }
    .dup-toggle input[type="checkbox"] { margin-top: 3px; accent-color: var(--primary); }
    @media (max-width: 560px) { .form-grid-2 { grid-template-columns: 1fr; } }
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
  readonly menuPos = signal<{ top: number; right: number; upwards: boolean }>({ top: 0, right: 0, upwards: false });

  readonly stats = signal<any>({ newCount: 0, dueTodayCount: 0, overdueCount: 0, admittedCount: 0 });
  readonly enquiries = signal<any[]>([]);
  readonly enquiriesTotal = signal(0);
  readonly applications = signal<any[]>([]);
  readonly overdueQueue = signal<any[]>([]);
  readonly todayQueue = signal<any[]>([]);
  readonly seatMatrix = signal<any[]>([]);
  readonly seatTotals = computed(() => {
    const list = this.seatMatrix();
    const total = list.reduce((sum, s) => sum + (s.totalSeats || 0), 0);
    const filled = list.reduce((sum, s) => sum + (s.filledSeats || 0), 0);
    return { total, filled, available: total - filled };
  });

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
  readonly showBulkUpload = signal(false);
  readonly bulkRows = signal<any[]>([]);
  readonly bulkFileName = signal('');
  readonly bulkUploading = signal(false);
  readonly bulkDragOver = signal(false);
  readonly bulkResult = signal<any | null>(null);
  readonly exporting = signal<'excel' | 'pdf' | null>(null);
  bulkCampusId = 1;
  bulkAcademicYearId = 1;
  bulkAllowDuplicate = false;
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
    phone: '', email: '', programId: null, leadSourceId: null, assignedToUserId: null, nextFollowUpDate: '', notes: ''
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
        const items = res.items ?? [];
        this.enquiries.set(items);
        this.enquiriesTotal.set(res.totalCount ?? res.total ?? items.length);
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

  toggleRowMenu(id: number, event: MouseEvent) {
    if (this.openMenuId() === id) {
      this.openMenuId.set(null);
      return;
    }
    const btn = event.currentTarget as HTMLElement | null;
    if (btn) {
      const rect = btn.getBoundingClientRect();
      const upwards = rect.bottom + 130 > window.innerHeight;
      this.menuPos.set({
        top: upwards ? rect.top - 4 : rect.bottom + 4,
        right: window.innerWidth - rect.right,
        upwards
      });
    }
    this.openMenuId.set(id);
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

  setFollowUpOffset(days: number) {
    const dt = new Date();
    dt.setDate(dt.getDate() + days);
    this.enquiryForm.nextFollowUpDate = dt.toISOString().slice(0, 10);
  }

  setFollowUpFormOffset(days: number) {
    const dt = new Date();
    dt.setDate(dt.getDate() + days);
    this.followUpForm.nextFollowUpDate = dt.toISOString().slice(0, 10);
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
        this.enquiryForm = { ...this.enquiryForm, studentName: '', guardianName: '', phone: '', email: '', nextFollowUpDate: '', notes: '' };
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

  openNewSeatModal() {
    this.seatForm = {
      academicYearId: this.seatForm.academicYearId,
      programId: this.programs()[0]?.id ?? 0,
      category: 'General',
      totalSeats: 40
    };
    this.showSeatModal.set(true);
  }

  editSeatMatrix(s: any) {
    this.seatForm = {
      academicYearId: s.academicYearId ?? this.seatForm.academicYearId,
      programId: s.programId,
      category: s.category || 'General',
      totalSeats: s.totalSeats
    };
    this.showSeatModal.set(true);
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

  openBulkUpload() {
    this.bulkRows.set([]);
    this.bulkFileName.set('');
    this.bulkResult.set(null);
    this.bulkAllowDuplicate = false;
    this.bulkCampusId = this.campuses()[0]?.id ?? 1;
    const currAy = this.academicYears().find(x => x.isCurrent) ?? this.academicYears()[0];
    this.bulkAcademicYearId = currAy?.id ?? 1;
    this.showBulkUpload.set(true);
  }

  downloadBulkTemplate() {
    const sample = [
      {
        StudentName: 'Aarav Sharma',
        GuardianName: 'Rajesh Sharma',
        Phone: '9876543210',
        Email: 'rajesh@example.com',
        ProgramName: this.programs()[0]?.name || 'Class 10',
        LeadSourceName: this.sources()[0]?.name || 'Walk-in',
        NextFollowUpDate: new Date().toISOString().slice(0, 10),
        Notes: 'Interested in morning batch'
      }
    ];
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Enquiries');
    XLSX.writeFile(wb, 'enquiries_bulk_template.xlsx');
  }

  onBulkDragOver(event: DragEvent) {
    event.preventDefault();
    this.bulkDragOver.set(true);
  }

  onBulkDrop(event: DragEvent) {
    event.preventDefault();
    this.bulkDragOver.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) this.parseBulkFile(file);
  }

  async onBulkFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) await this.parseBulkFile(file);
  }

  private async parseBulkFile(file: File) {

    this.bulkFileName.set(file.name);
    this.bulkResult.set(null);

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
      const sheetName = wb.SheetNames[0];
      const sheet = wb.Sheets[sheetName];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: '' });

      const pick = (row: Record<string, any>, keys: string[]) => {
        for (const k of Object.keys(row)) {
          const norm = k.trim().toLowerCase().replace(/[\s_]+/g, '');
          if (keys.includes(norm)) return row[k];
        }
        return '';
      };

      const parsed = rawRows
        .map(r => {
          const rawDate = pick(r, ['nextfollowupdate', 'followupdate']);
          let nextFollowUpDate: string | null = null;
          if (rawDate instanceof Date && !isNaN(rawDate.getTime())) {
            nextFollowUpDate = rawDate.toISOString();
          } else if (typeof rawDate === 'string' && rawDate.trim()) {
            const dt = new Date(rawDate.trim());
            if (!isNaN(dt.getTime())) nextFollowUpDate = dt.toISOString();
          }
          return {
            studentName: String(pick(r, ['studentname', 'student', 'name'])).trim(),
            guardianName: String(pick(r, ['guardianname', 'guardian', 'parentname', 'parent'])).trim(),
            phone: String(pick(r, ['phone', 'mobile', 'phonenumber', 'contact'])).trim(),
            email: String(pick(r, ['email', 'emailaddress'])).trim() || null,
            programName: String(pick(r, ['programname', 'program', 'course', 'class'])).trim() || null,
            leadSourceName: String(pick(r, ['leadsourcename', 'leadsource', 'source'])).trim() || null,
            nextFollowUpDate,
            notes: String(pick(r, ['notes', 'remarks'])).trim() || null
          };
        })
        .filter(r => r.studentName || r.guardianName || r.phone);

      this.bulkRows.set(parsed);
      if (parsed.length === 0) {
        this.toast.error('No valid rows found in the uploaded file.');
      }
    } catch {
      this.toast.error('Could not parse file. Please upload a valid .xlsx or .csv file.');
      this.bulkRows.set([]);
    }
  }

  submitBulkUpload() {
    if (this.bulkRows().length === 0) return;
    this.bulkUploading.set(true);
    this.http.post<any>(`${environment.apiBaseUrl}/admission/enquiries/bulk`, {
      campusId: this.bulkCampusId,
      academicYearId: this.bulkAcademicYearId,
      allowDuplicate: this.bulkAllowDuplicate,
      rows: this.bulkRows()
    }).subscribe({
      next: res => {
        this.bulkUploading.set(false);
        this.bulkResult.set(res);
        if (res.importedCount > 0) {
          this.toast.success(`Imported ${res.importedCount} enquiry(ies).`);
          this.refreshAll();
        } else {
          this.toast.info('No enquiries were imported. Check row errors.');
        }
      },
      error: err => {
        this.bulkUploading.set(false);
        this.toast.error(err?.error?.title || 'Bulk import failed.');
      }
    });
  }

  private buildEnquiryFilterParams(): string {
    const params = new URLSearchParams();
    if (this.search.trim()) params.set('search', this.search.trim());
    if (this.filterProgramId) params.set('programId', String(this.filterProgramId));
    if (this.filterStatus) params.set('status', String(this.filterStatus));
    if (this.filterSourceId) params.set('leadSourceId', String(this.filterSourceId));
    if (this.filterCounsellorId) params.set('assignedToUserId', String(this.filterCounsellorId));
    if (this.activeChip() === 'today' || this.activeChip() === 'overdue') {
      params.set('dueFilter', this.activeChip()!);
    }
    return params.toString();
  }

  exportExcel() {
    this.exporting.set('excel');
    if (this.activeTab() === 'applications') {
      const rows = this.applications().map(a => ({
        'Application No': a.applicationNo,
        'Applicant': `${a.firstName} ${a.lastName || ''}`.trim(),
        'Guardian': a.guardianName,
        'Phone': a.phone,
        'Email': a.email || '',
        'Course': this.programName(a.programId),
        'Status': this.appStatusLabel(a.status)
      }));
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Applications');
      XLSX.writeFile(wb, `admissions_applications_${new Date().toISOString().slice(0, 10)}.xlsx`);
      this.exporting.set(null);
      this.toast.success('Applications Excel report downloaded.');
      return;
    }

    const qs = this.buildEnquiryFilterParams();
    this.http.get<any[]>(`${environment.apiBaseUrl}/admission/enquiries/export${qs ? '?' + qs : ''}`).subscribe({
      next: items => {
        const rows = items.map(e => ({
          'Enquiry No': e.enquiryNo,
          'Student Name': e.studentName,
          'Course': e.programId ? this.programName(e.programId) : '',
          'Guardian Name': e.guardianName,
          'Phone': e.phone,
          'Email': e.email || '',
          'Source': e.leadSourceId ? this.sourceName(e.leadSourceId) : '',
          'Next Follow-Up': e.nextFollowUpDate ? new Date(e.nextFollowUpDate).toLocaleDateString() : '',
          'Status': this.enquiryStatusLabel(e.status),
          'Notes': e.notes || ''
        }));
        const ws = XLSX.utils.json_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Enquiries');
        XLSX.writeFile(wb, `admissions_enquiries_${new Date().toISOString().slice(0, 10)}.xlsx`);
        this.exporting.set(null);
        this.toast.success('Enquiries Excel report downloaded.');
      },
      error: () => {
        this.exporting.set(null);
        this.toast.error('Failed to export Excel report.');
      }
    });
  }

  exportPdf() {
    this.exporting.set('pdf');
    const tenantName = this.auth.currentUser()?.tenantName || 'SchoolERP';
    const generatedAt = new Date().toLocaleString();

    if (this.activeTab() === 'applications') {
      const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
      doc.setFontSize(15);
      doc.text(`${tenantName} — Admissions Applications Report`, 40, 38);
      doc.setFontSize(9);
      doc.setTextColor(100);
      doc.text(`Generated: ${generatedAt}  |  Total Records: ${this.applications().length}`, 40, 54);

      autoTable(doc, {
        startY: 68,
        head: [['App No', 'Applicant', 'Guardian', 'Phone', 'Course', 'Status']],
        body: this.applications().map(a => [
          a.applicationNo,
          `${a.firstName} ${a.lastName || ''}`.trim(),
          a.guardianName,
          a.phone,
          this.programName(a.programId),
          this.appStatusLabel(a.status)
        ]),
        styles: { fontSize: 9, cellPadding: 6 },
        headStyles: { fillColor: [37, 99, 235] }
      });

      doc.save(`admissions_applications_${new Date().toISOString().slice(0, 10)}.pdf`);
      this.exporting.set(null);
      this.toast.success('Applications PDF report downloaded.');
      return;
    }

    const qs = this.buildEnquiryFilterParams();
    this.http.get<any[]>(`${environment.apiBaseUrl}/admission/enquiries/export${qs ? '?' + qs : ''}`).subscribe({
      next: items => {
        const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
        doc.setFontSize(15);
        doc.text(`${tenantName} — Admissions & Enquiry Report`, 40, 38);
        doc.setFontSize(9);
        doc.setTextColor(100);
        doc.text(`Generated: ${generatedAt}  |  Total Records: ${items.length}`, 40, 54);

        autoTable(doc, {
          startY: 68,
          head: [['Enquiry No', 'Student', 'Course', 'Guardian', 'Phone', 'Source', 'Next Follow-Up', 'Status']],
          body: items.map(e => [
            e.enquiryNo,
            e.studentName,
            e.programId ? this.programName(e.programId) : '—',
            e.guardianName,
            e.phone,
            e.leadSourceId ? this.sourceName(e.leadSourceId) : '—',
            e.nextFollowUpDate ? new Date(e.nextFollowUpDate).toLocaleDateString() : '—',
            this.enquiryStatusLabel(e.status)
          ]),
          styles: { fontSize: 8.5, cellPadding: 5 },
          headStyles: { fillColor: [37, 99, 235] }
        });

        doc.save(`admissions_enquiries_${new Date().toISOString().slice(0, 10)}.pdf`);
        this.exporting.set(null);
        this.toast.success('Enquiries PDF report downloaded.');
      },
      error: () => {
        this.exporting.set(null);
        this.toast.error('Failed to export PDF report.');
      }
    });
  }
}
