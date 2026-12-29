import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { DatePipe, DecimalPipe } from '@angular/common';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-students',
  standalone: true,
  imports: [FormsModule, DatePipe, DecimalPipe],
  template: `
    @if (profileStudent(); as st) {
      <!-- FULL-PAGE STUDENT PROFILE -->
      <div class="profile-topbar">
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
          <button class="btn btn-outline btn-sm" (click)="closeProfile()">← Back to Directory</button>
          <span class="breadcrumb-sep">/</span>
          <span style="font-size:13px; font-weight:600; color:var(--muted);">Student Profile</span>
          <span class="breadcrumb-sep">/</span>
          <span class="enq-code">{{ st.admissionNo }}</span>
        </div>
        <div class="header-actions">
          @if (auth.hasPermission('Students.Manage')) {
            <button class="btn btn-outline btn-sm" (click)="openChangeStatus(st)">🔄 Change Status</button>
            <button class="btn btn-danger btn-sm" (click)="deleteStudent(st.id)">Archive</button>
          }
        </div>
      </div>

      <!-- Profile Hero Summary -->
      <div class="card profile-hero">
        <div class="hero-left">
          @if (st.photoUrl) {
            <img [src]="st.photoUrl" alt="Student photo" class="hero-avatar-img" />
          } @else {
            <div class="hero-avatar">{{ (st.firstName || 'S').charAt(0).toUpperCase() }}</div>
          }
          <div>
            <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
              <div class="hero-name">{{ st.fullName }}</div>
              <span class="badge" [class]="statusBadge(st.status)">{{ st.status }}</span>
            </div>
            <div class="hero-meta">
              <span>🎓 {{ currentEnrollmentLabel(st) }}</span>
              <span>🎂 {{ st.dateOfBirth | date:'dd MMM yyyy' }}</span>
              @if (st.mobile) { <span>📞 {{ st.mobile }}</span> }
              @if (st.category) { <span class="badge badge-neutral">{{ st.category }}</span> }
            </div>
          </div>
        </div>
        <div class="hero-stats">
          <div class="hero-stat-box">
            <div class="hs-val" style="color:var(--primary);">{{ st.summary?.attendancePct ?? 0 }}%</div>
            <div class="hs-lbl">Attendance ({{ st.summary?.presentCount ?? 0 }}/{{ st.summary?.totalSessions ?? 0 }})</div>
          </div>
          <div class="hero-stat-box">
            <div class="hs-val" [style.color]="(st.summary?.totalDue ?? 0) > 0 ? 'var(--warning)' : 'var(--success)'">
              ₹{{ (st.summary?.totalDue ?? 0) | number:'1.0-0' }}
            </div>
            <div class="hs-lbl">Fee Due</div>
          </div>
          <div class="hero-stat-box">
            <div class="hs-val" [style.color]="(st.summary?.docsPending ?? 0) > 0 ? 'var(--danger)' : 'var(--success)'">
              {{ st.summary?.docsPending ?? 0 }}
            </div>
            <div class="hs-lbl">Docs Pending</div>
          </div>
        </div>
      </div>

      <!-- Profile Tabs -->
      <div class="tabs">
        <button class="tab" [class.active]="profileTab() === 'overview'" (click)="profileTab.set('overview')">
          <span>👤 Overview</span>
        </button>
        <button class="tab" [class.active]="profileTab() === 'guardians'" (click)="profileTab.set('guardians')">
          <span>👨‍👩‍👧 Guardians</span>
          <span class="tab-count">{{ st.guardians?.length ?? 0 }}</span>
        </button>
        <button class="tab" [class.active]="profileTab() === 'academics'" (click)="profileTab.set('academics')">
          <span>🎓 Academics</span>
          <span class="tab-count">{{ st.enrollments?.length ?? 0 }}</span>
        </button>
        <button class="tab" [class.active]="profileTab() === 'attendance'" (click)="profileTab.set('attendance')">
          <span>✅ Attendance</span>
        </button>
        <button class="tab" [class.active]="profileTab() === 'fees'" (click)="profileTab.set('fees')">
          <span>💳 Fees</span>
        </button>
        <button class="tab" [class.active]="profileTab() === 'documents'" (click)="profileTab.set('documents')">
          <span>📄 Documents</span>
          <span class="tab-count">{{ st.documents?.length ?? 0 }}</span>
        </button>
        <button class="tab" [class.active]="profileTab() === 'timeline'" (click)="profileTab.set('timeline')">
          <span>🕒 Timeline</span>
        </button>
      </div>

      @switch (profileTab()) {
        @case ('overview') {
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Personal &amp; Identity Details</h3>
                <p class="card-subtitle">Single source of truth across Attendance, Fees, Timetable &amp; Exams</p>
              </div>
              @if (auth.hasPermission('Students.Manage')) {
                @if (!editingOverview()) {
                  <button class="btn btn-outline btn-sm" (click)="startEditOverview(st)">✏️ Edit Section</button>
                } @else {
                  <div class="row-actions">
                    <button class="btn btn-outline btn-sm" (click)="editingOverview.set(false)">Cancel</button>
                    <button class="btn btn-primary btn-sm" (click)="saveOverview(st.id)">✓ Save</button>
                  </div>
                }
              }
            </div>

            @if (!editingOverview()) {
              <div class="overview-split">
                <div class="form-section">
                  <div class="form-section-title">Personal &amp; Contact</div>
                  <div class="info-grid">
                    <div class="info-item"><span class="muted-lbl">Full Name</span><div class="info-val">{{ st.fullName }}</div></div>
                    <div class="info-item"><span class="muted-lbl">Date of Birth</span><div class="info-val">{{ st.dateOfBirth | date:'dd MMM yyyy' }}</div></div>
                    <div class="info-item"><span class="muted-lbl">Gender</span><div class="info-val">{{ genderLabel(st.gender) }}</div></div>
                    <div class="info-item"><span class="muted-lbl">Blood Group</span><div class="info-val">{{ st.bloodGroup || '—' }}</div></div>
                    <div class="info-item"><span class="muted-lbl">Mobile</span><div class="info-val">{{ st.mobile || '—' }}</div></div>
                    <div class="info-item"><span class="muted-lbl">Email</span><div class="info-val">{{ st.email || '—' }}</div></div>
                    <div class="info-item" style="grid-column: 1 / -1;"><span class="muted-lbl">Address</span><div class="info-val">{{ st.address || '—' }}</div></div>
                  </div>
                </div>

                <div class="form-section">
                  <div class="form-section-title">Academic &amp; Government IDs</div>
                  <div class="info-grid">
                    <div class="info-item"><span class="muted-lbl">Admission No</span><div class="info-val">{{ st.admissionNo }}</div></div>
                    <div class="info-item"><span class="muted-lbl">Admission Date</span><div class="info-val">{{ st.admissionDate | date:'dd MMM yyyy' }}</div></div>
                    <div class="info-item"><span class="muted-lbl">Category</span><div class="info-val">{{ st.category || '—' }}</div></div>
                    <div class="info-item"><span class="muted-lbl">APAAR ID</span><div class="info-val">{{ st.apaarId || '—' }}</div></div>
                    <div class="info-item"><span class="muted-lbl">UDISE+ PEN</span><div class="info-val">{{ st.udisePen || '—' }}</div></div>
                    @if (st.directAdmissionReason) {
                      <div class="info-item" style="grid-column: 1 / -1;"><span class="muted-lbl">Direct Admission Reason</span><div class="info-val">{{ st.directAdmissionReason }}</div></div>
                    }
                  </div>
                </div>
              </div>
            } @else {
              <div class="form-grid-2">
                <div class="field"><label class="field-label">First Name *</label><input class="input" [(ngModel)]="editForm.firstName" name="edFirst" /></div>
                <div class="field"><label class="field-label">Last Name</label><input class="input" [(ngModel)]="editForm.lastName" name="edLast" /></div>
                <div class="field"><label class="field-label">Date of Birth *</label><input class="input" type="date" [(ngModel)]="editForm.dateOfBirth" name="edDob" /></div>
                <div class="field">
                  <label class="field-label">Gender</label>
                  <select class="select" [(ngModel)]="editForm.gender" name="edGender">
                    <option [ngValue]="1">Male</option><option [ngValue]="2">Female</option><option [ngValue]="3">Other</option>
                  </select>
                </div>
                <div class="field"><label class="field-label">Category</label><input class="input" [(ngModel)]="editForm.category" name="edCat" /></div>
                <div class="field"><label class="field-label">Blood Group</label><input class="input" [(ngModel)]="editForm.bloodGroup" name="edBg" /></div>
                <div class="field"><label class="field-label">Mobile</label><input class="input" [(ngModel)]="editForm.mobile" name="edMob" /></div>
                <div class="field"><label class="field-label">Email</label><input class="input" [(ngModel)]="editForm.email" name="edEmail" /></div>
                <div class="field"><label class="field-label">APAAR ID</label><input class="input" [(ngModel)]="editForm.apaarId" name="edApaar" /></div>
                <div class="field"><label class="field-label">UDISE+ PEN</label><input class="input" [(ngModel)]="editForm.udisePen" name="edPen" /></div>
                <div class="field" style="grid-column: 1 / -1;"><label class="field-label">Photo URL</label><input class="input" [(ngModel)]="editForm.photoUrl" name="edPhoto" placeholder="https://..." /></div>
                <div class="field" style="grid-column: 1 / -1;"><label class="field-label">Address</label><input class="input" [(ngModel)]="editForm.address" name="edAddr" /></div>
              </div>
            }
          </div>
        }

        @case ('guardians') {
          <div class="grid-2">
            <div class="card">
              <div class="card-header">
                <div><h3 class="card-title">Linked Guardians</h3><p class="card-subtitle">Parents and emergency contacts</p></div>
                @if (auth.hasPermission('Students.Manage')) {
                  <button class="btn btn-primary btn-sm" (click)="showAddGuardian.set(true)">+ Add / Link Guardian</button>
                }
              </div>
              <div class="table-wrap">
                <table class="table">
                  <thead><tr><th>Name</th><th>Relation</th><th>Phone</th><th>Occupation</th></tr></thead>
                  <tbody>
                    @for (g of st.guardians ?? []; track g.id) {
                      <tr>
                        <td><strong>{{ g.fullName }}</strong> @if (g.isPrimary) { <span class="badge">Primary</span> }</td>
                        <td>{{ g.relation }}</td>
                        <td>{{ g.phone }}</td>
                        <td>{{ g.occupation || '—' }}</td>
                      </tr>
                    } @empty {
                      <tr><td colspan="4" class="empty-state">No guardians linked yet.</td></tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>

            <div class="card">
              <div class="card-header">
                <div><h3 class="card-title">Linked Siblings</h3><p class="card-subtitle">Students sharing a guardian phone number</p></div>
              </div>
              <div class="table-wrap">
                <table class="table">
                  <thead><tr><th>Adm No</th><th>Name</th><th>Status</th><th></th></tr></thead>
                  <tbody>
                    @for (sib of st.siblings ?? []; track sib.studentId) {
                      <tr>
                        <td><span class="enq-code">{{ sib.admissionNo }}</span></td>
                        <td><strong>{{ sib.fullName }}</strong></td>
                        <td><span class="badge badge-success">{{ sib.status }}</span></td>
                        <td><button class="btn btn-ghost btn-sm" (click)="viewStudent(sib.studentId)">Open →</button></td>
                      </tr>
                    } @empty {
                      <tr><td colspan="4" class="empty-state">No siblings linked.</td></tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        }

        @case ('academics') {
          <div class="card">
            <div class="card-header">
              <div><h3 class="card-title">Enrollment History</h3><p class="card-subtitle">Session-by-session class, course, section and roll number</p></div>
              @if (auth.hasPermission('Students.Manage')) {
                <button class="btn btn-primary btn-sm" (click)="openAddEnrollment()">+ New Enrollment</button>
              }
            </div>
            <div class="table-wrap">
              <table class="table">
                <thead><tr><th>Session</th><th>Course</th><th>Section</th><th>Roll No</th><th>Status</th></tr></thead>
                <tbody>
                  @for (e of st.enrollments ?? []; track e.id) {
                    <tr>
                      <td><strong>{{ ayName(e.academicYearId) }}</strong></td>
                      <td>{{ programName(e.programId) }}</td>
                      <td>{{ e.sectionId ? sectionName(e.sectionId) : 'Unassigned' }}</td>
                      <td>{{ e.rollNo || '—' }}</td>
                      <td>
                        @if (e.isCurrent) { <span class="badge badge-success">Current</span> }
                        @else { <span class="badge badge-neutral">Past</span> }
                      </td>
                    </tr>
                  } @empty {
                    <tr><td colspan="5" class="empty-state">No enrollment records.</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }

        @case ('attendance') {
          <div class="card">
            <div class="card-header"><div><h3 class="card-title">Attendance Summary</h3><p class="card-subtitle">Live data from Attendance module</p></div></div>
            <div class="sis-kpi-grid">
              <div class="crm-kpi-card kpi-blue">
                <div class="crm-kpi-top"><span class="crm-kpi-label">Total Sessions</span><span class="crm-kpi-icon icon-blue">📅</span></div>
                <div class="crm-kpi-val">{{ st.summary?.totalSessions ?? 0 }}</div>
              </div>
              <div class="crm-kpi-card kpi-green">
                <div class="crm-kpi-top"><span class="crm-kpi-label">Present</span><span class="crm-kpi-icon icon-green">✅</span></div>
                <div class="crm-kpi-val" style="color:var(--success);">{{ st.summary?.presentCount ?? 0 }}</div>
              </div>
              <div class="crm-kpi-card kpi-amber">
                <div class="crm-kpi-top"><span class="crm-kpi-label">Attendance %</span><span class="crm-kpi-icon icon-amber">📊</span></div>
                <div class="crm-kpi-val" style="color:var(--primary);">{{ st.summary?.attendancePct ?? 0 }}%</div>
              </div>
            </div>
          </div>
        }

        @case ('fees') {
          <div class="card">
            <div class="card-header"><div><h3 class="card-title">Fee Summary</h3><p class="card-subtitle">Live balance from Fee Management module</p></div></div>
            <div class="form-grid-2">
              <div class="crm-kpi-card kpi-green">
                <div class="crm-kpi-top"><span class="crm-kpi-label">Total Paid</span><span class="crm-kpi-icon icon-green">💳</span></div>
                <div class="crm-kpi-val" style="color:var(--success);">₹{{ (st.summary?.totalPaid ?? 0) | number:'1.2-2' }}</div>
              </div>
              <div class="crm-kpi-card kpi-amber">
                <div class="crm-kpi-top"><span class="crm-kpi-label">Outstanding Due</span><span class="crm-kpi-icon icon-amber">⚠️</span></div>
                <div class="crm-kpi-val" style="color:var(--warning);">₹{{ (st.summary?.totalDue ?? 0) | number:'1.2-2' }}</div>
              </div>
            </div>
          </div>
        }

        @case ('documents') {
          <div class="card">
            <div class="card-header">
              <div><h3 class="card-title">Document Storage &amp; Verification</h3><p class="card-subtitle">Verify required admission and identity documents</p></div>
              @if (auth.hasPermission('Students.Manage')) {
                <button class="btn btn-primary btn-sm" (click)="showAddDoc.set(true)">+ Add Document</button>
              }
            </div>
            <div class="table-wrap">
              <table class="table">
                <thead><tr><th>Document Type</th><th>Status</th><th>Remarks</th><th style="text-align:right;">Action</th></tr></thead>
                <tbody>
                  @for (d of st.documents ?? []; track d.id) {
                    <tr>
                      <td><strong>{{ d.documentType }}</strong></td>
                      <td><span class="badge" [class]="docBadge(d.verificationStatus)">{{ docLabel(d.verificationStatus) }}</span></td>
                      <td>{{ d.remarks || '—' }}</td>
                      <td style="text-align:right;">
                        @if (auth.hasPermission('Students.Manage')) {
                          <div class="row-actions" style="justify-content:flex-end;">
                            @if (d.verificationStatus !== 3) {
                              <button class="btn btn-success btn-sm" (click)="updateDocStatus(st.id, d.id, 3)">✓ Verify</button>
                            }
                            @if (d.verificationStatus !== 4) {
                              <button class="btn btn-outline btn-sm" (click)="updateDocStatus(st.id, d.id, 4)">Reject</button>
                            }
                          </div>
                        }
                      </td>
                    </tr>
                  } @empty {
                    <tr><td colspan="4" class="empty-state">No documents recorded.</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }

        @case ('timeline') {
          <div class="card">
            <div class="card-header"><div><h3 class="card-title">Status &amp; Audit Timeline</h3><p class="card-subtitle">Complete history of student status transitions</p></div></div>
            <div class="timeline-list">
              @for (h of st.statusHistories ?? []; track h.id) {
                <div class="timeline-item">
                  <div class="timeline-dot"></div>
                  <div class="timeline-content">
                    <div>
                      <span class="badge">{{ h.fromStatus ? (h.fromStatus + ' → ') : '' }}{{ h.toStatus }}</span>
                      <div style="font-size:13px; color:var(--text); margin-top:4px;">{{ h.reason || '—' }}</div>
                    </div>
                    <div style="text-align:right; font-size:11.5px; color:var(--muted);">
                      <div style="font-weight:600;">{{ h.changedByName || 'System' }}</div>
                      <div>{{ h.changedOn | date:'dd MMM yyyy, HH:mm' }}</div>
                    </div>
                  </div>
                </div>
              } @empty {
                <div class="empty-state">No status history recorded.</div>
              }
            </div>
          </div>
        }
      }
    } @else {
      <!-- DIRECTORY VIEW -->
      <div class="page-header">
        <div>
          <h1>Student Information System (SIS)</h1>
          <p>Single source of truth for student records, enrollments, guardians, and documents.</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-outline" (click)="exportExcel()">📊 Export Excel</button>
          <button class="btn btn-outline" (click)="exportPdf()">📄 Export PDF</button>
          @if (auth.hasPermission('Students.Manage')) {
            <button class="btn btn-outline" (click)="openBulkImport()">⬆ Import</button>
            <button class="btn btn-primary" (click)="openAddStepper()">+ Add Student</button>
          }
        </div>
      </div>

      <!-- KPI Cards -->
      <div class="sis-kpi-grid">
        <button class="crm-kpi-card kpi-green" [class.active]="filterStatus === 1" (click)="toggleKpiStatus(1)">
          <div class="crm-kpi-top"><span class="crm-kpi-label">Active Students</span><span class="crm-kpi-icon icon-green">🎓</span></div>
          <div class="crm-kpi-val">{{ stats().activeCount }}</div>
          <div class="crm-kpi-sub">Currently enrolled</div>
        </button>
        <button class="crm-kpi-card kpi-blue" [class.active]="!!filterAyId && !filterDocsPending" (click)="toggleCurrentSession()">
          <div class="crm-kpi-top"><span class="crm-kpi-label">Current Session</span><span class="crm-kpi-icon icon-blue">📅</span></div>
          <div class="crm-kpi-val">{{ stats().newThisSessionCount }}</div>
          <div class="crm-kpi-sub">Enrolled in active year</div>
        </button>
        <button class="crm-kpi-card kpi-amber" [class.active]="filterDocsPending" (click)="toggleDocsPending()">
          <div class="crm-kpi-top"><span class="crm-kpi-label">Docs Pending</span><span class="crm-kpi-icon icon-amber">📄</span></div>
          <div class="crm-kpi-val">{{ stats().docsPendingCount }}</div>
          <div class="crm-kpi-sub">Awaiting verification</div>
        </button>
      </div>

      <!-- Filter Bar -->
      <div class="card filter-card">
        <div class="sis-filter-bar">
          <div class="search-wrap">
            <span class="search-icon">🔍</span>
            <input class="input search-input" [(ngModel)]="search" (ngModelChange)="page = 1; load()" placeholder="Search name, Adm No, roll no, guardian, phone..." />
          </div>
          <select class="select" [(ngModel)]="filterAyId" (ngModelChange)="page = 1; load()">
            <option [ngValue]="null">All Sessions</option>
            @for (y of academicYears(); track y.id) { <option [ngValue]="y.id">{{ y.name }}</option> }
          </select>
          <select class="select" [(ngModel)]="filterProgramId" (ngModelChange)="onFilterProgramChange()">
            <option [ngValue]="null">All Courses</option>
            @for (p of programs(); track p.id) { <option [ngValue]="p.id">{{ p.name }}</option> }
          </select>
          <select class="select" [(ngModel)]="filterSectionId" (ngModelChange)="page = 1; load()">
            <option [ngValue]="null">All Sections</option>
            @for (sec of filteredSections(); track sec.id) { <option [ngValue]="sec.id">{{ sec.name }}</option> }
          </select>
          <select class="select" [(ngModel)]="filterStatus" (ngModelChange)="page = 1; load()">
            <option [ngValue]="null">All Statuses</option>
            <option [ngValue]="1">Active</option>
            <option [ngValue]="6">Suspended</option>
            <option [ngValue]="4">Transferred</option>
            <option [ngValue]="5">Withdrawn</option>
            <option [ngValue]="7">Passed Out</option>
            <option [ngValue]="2">Promoted</option>
            <option [ngValue]="3">Alumni</option>
          </select>
        </div>
        @if (search || filterAyId || filterProgramId || filterSectionId || filterStatus || filterDocsPending) {
          <div style="display:flex; justify-content:flex-end; margin-top:8px;">
            <button class="btn btn-ghost btn-sm" (click)="clearFilters()">✕ Clear all filters</button>
          </div>
        }
      </div>

      <!-- Directory Table -->
      <div class="card">
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>Adm No</th>
                <th>Student</th>
                <th>Course · Section</th>
                <th>Roll No</th>
                <th>DOB</th>
                <th>Guardian</th>
                <th>Status</th>
                <th style="text-align:right;">Action</th>
              </tr>
            </thead>
            <tbody>
              @for (s of students(); track s.id) {
                <tr class="clickable-row" (click)="openQuickDrawer(s.id)">
                  <td><span class="enq-code">{{ s.admissionNo }}</span></td>
                  <td>
                    <div class="stu-cell">
                      @if (s.photoUrl) {
                        <img [src]="s.photoUrl" alt="" class="stu-photo" />
                      } @else {
                        <div class="stu-avatar">{{ (s.firstName || 'S').charAt(0).toUpperCase() }}</div>
                      }
                      <div>
                        <div style="font-weight:600; color:var(--text);">{{ s.fullName }}</div>
                        <div style="font-size:11.5px; color:var(--muted);">{{ s.mobile || s.email || '—' }}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    @if (s.currentEnrollment) {
                      <div><strong>{{ programName(s.currentEnrollment.programId) }}</strong></div>
                      <div style="font-size:11.5px; color:var(--muted);">
                        {{ s.currentEnrollment.sectionId ? 'Section ' + sectionName(s.currentEnrollment.sectionId) : 'Unassigned' }}
                      </div>
                    } @else {
                      <span style="color:var(--muted);">—</span>
                    }
                  </td>
                  <td>{{ s.currentEnrollment?.rollNo || '—' }}</td>
                  <td>{{ s.dateOfBirth ? (s.dateOfBirth | date:'dd MMM yyyy') : '—' }}</td>
                  <td>
                    @if (s.primaryGuardian) {
                      <div>{{ s.primaryGuardian.fullName }}</div>
                      <div style="font-size:11.5px; color:var(--muted);">{{ s.primaryGuardian.phone }}</div>
                    } @else {
                      <span style="color:var(--muted);">—</span>
                    }
                  </td>
                  <td>
                    <span class="badge" [class]="statusBadge(s.status)">{{ s.status }}</span>
                    @if ((s.docsPendingCount ?? 0) > 0) {
                      <div style="font-size:10.5px; color:var(--warning); margin-top:2px;">{{ s.docsPendingCount }} doc(s) pending</div>
                    }
                  </td>
                  <td style="text-align:right;" (click)="$event.stopPropagation()">
                    <button class="btn btn-outline btn-sm" (click)="viewStudent(s.id)">View Profile</button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="8" class="empty-state"><strong>No students found</strong>Admit students via Admissions or click "+ Add Student".</td></tr>
              }
            </tbody>
          </table>
        </div>

        @if (totalCount() > pageSize) {
          <div class="pager">
            <span>Showing {{ (page - 1) * pageSize + 1 }}–{{ Math.min(page * pageSize, totalCount()) }} of {{ totalCount() }}</span>
            <div class="row-actions">
              <button class="btn btn-outline btn-sm" [disabled]="page <= 1" (click)="page = page - 1; load()">Prev</button>
              <button class="btn btn-outline btn-sm" [disabled]="page * pageSize >= totalCount()" (click)="page = page + 1; load()">Next</button>
            </div>
          </div>
        }
      </div>
    }

    <!-- Quick Preview Drawer -->
    @if (drawerStudent(); as ds) {
      <div class="drawer-backdrop" (click)="drawerStudent.set(null)">
        <div class="drawer" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <h3>{{ ds.fullName }}</h3>
              <p class="modal-subtitle">{{ ds.admissionNo }} · {{ currentEnrollmentLabel(ds) }}</p>
            </div>
            <button class="btn btn-ghost btn-sm" (click)="drawerStudent.set(null)">✕</button>
          </div>
          <div class="form-sections">
            <div class="form-section" style="display:grid; grid-template-columns:1fr 1fr; gap:10px; font-size:13px;">
              <div><span class="muted-lbl">DOB</span><div>{{ ds.dateOfBirth | date:'dd MMM yyyy' }}</div></div>
              <div><span class="muted-lbl">Status</span><div><span class="badge" [class]="statusBadge(ds.status)">{{ ds.status }}</span></div></div>
              <div><span class="muted-lbl">Mobile</span><div>{{ ds.mobile || '—' }}</div></div>
              <div><span class="muted-lbl">Attendance</span><div>{{ ds.summary?.attendancePct ?? 0 }}%</div></div>
              <div><span class="muted-lbl">Fee Due</span><div>₹{{ (ds.summary?.totalDue ?? 0) | number:'1.2-2' }}</div></div>
              <div><span class="muted-lbl">Docs Pending</span><div>{{ ds.summary?.docsPending ?? 0 }}</div></div>
            </div>
            <button class="btn btn-primary" (click)="viewStudent(ds.id)">Open Full Profile →</button>
          </div>
        </div>
      </div>
    }

    <!-- Add Student 4-Step Stepper Modal -->
    @if (showAdd()) {
      <div class="modal-backdrop" (click)="showAdd.set(false)">
        <div class="modal modal-lg" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div class="modal-title-group">
              <div class="modal-icon">🎓</div>
              <div>
                <h3>Add Student (Direct Admission)</h3>
                <p class="modal-subtitle">Step {{ addStep() }} of 4: {{ ['Personal', 'Guardian', 'Academic', 'Documents'][addStep() - 1] }}</p>
              </div>
            </div>
            <button class="btn btn-ghost btn-sm" (click)="showAdd.set(false)">✕</button>
          </div>

          <div class="stepper">
            @for (lbl of ['1. Personal', '2. Guardian', '3. Academic', '4. Documents']; track lbl; let i = $index) {
              <button type="button" class="step" [class.done]="addStep() > i + 1" [class.current]="addStep() === i + 1" (click)="addStep.set(i + 1)">{{ lbl }}</button>
            }
          </div>

          <form (ngSubmit)="createStudent()">
            @switch (addStep()) {
              @case (1) {
                <div class="form-sections">
                  <div class="form-section">
                    <div class="form-section-title">Personal &amp; Identity</div>
                    <div class="form-grid-2">
                      <div class="field"><label class="field-label">First Name *</label><input class="input" [(ngModel)]="form.firstName" name="stFirst" required /></div>
                      <div class="field"><label class="field-label">Last Name</label><input class="input" [(ngModel)]="form.lastName" name="stLast" /></div>
                      <div class="field"><label class="field-label">Date of Birth *</label><input class="input" type="date" [(ngModel)]="form.dateOfBirth" name="stDob" required /></div>
                      <div class="field">
                        <label class="field-label">Gender</label>
                        <select class="select" [(ngModel)]="form.gender" name="stGender">
                          <option [ngValue]="1">Male</option><option [ngValue]="2">Female</option><option [ngValue]="3">Other</option>
                        </select>
                      </div>
                      <div class="field"><label class="field-label">Category</label><input class="input" [(ngModel)]="form.category" name="stCat" placeholder="General / OBC / SC / ST" /></div>
                      <div class="field"><label class="field-label">Blood Group</label><input class="input" [(ngModel)]="form.bloodGroup" name="stBg" placeholder="e.g. O+" /></div>
                      <div class="field"><label class="field-label">Mobile</label><input class="input" [(ngModel)]="form.mobile" name="stMobile" /></div>
                      <div class="field"><label class="field-label">Email</label><input class="input" type="email" [(ngModel)]="form.email" name="stEmail" /></div>
                      <div class="field"><label class="field-label">APAAR ID (Optional)</label><input class="input" [(ngModel)]="form.apaarId" name="stApaar" /></div>
                      <div class="field"><label class="field-label">UDISE+ PEN (Optional)</label><input class="input" [(ngModel)]="form.udisePen" name="stPen" /></div>
                      <div class="field" style="grid-column: 1 / -1;"><label class="field-label">Address</label><input class="input" [(ngModel)]="form.address" name="stAddr" /></div>
                      <div class="field" style="grid-column: 1 / -1;">
                        <label class="field-label">Reason for Direct Admission (Bypassing Admissions) *</label>
                        <input class="input" [(ngModel)]="form.directAdmissionReason" name="stReason" placeholder="e.g. Mid-term transfer, Staff ward, Legacy import" required />
                      </div>
                    </div>
                  </div>
                </div>
              }
              @case (2) {
                <div class="form-section">
                  <div class="form-section-title">Primary Guardian (Auto-links siblings by phone)</div>
                  <div class="form-grid-2">
                    <div class="field"><label class="field-label">Guardian Name *</label><input class="input" [(ngModel)]="form.guardianName" name="stGName" /></div>
                    <div class="field">
                      <label class="field-label">Relation</label>
                      <select class="select" [(ngModel)]="form.guardianRelation" name="stGRel">
                        <option value="Father">Father</option><option value="Mother">Mother</option><option value="Guardian">Guardian</option>
                      </select>
                    </div>
                    <div class="field"><label class="field-label">Guardian Phone *</label><input class="input" [(ngModel)]="form.guardianPhone" name="stGPhone" /></div>
                    <div class="field"><label class="field-label">Guardian Email</label><input class="input" [(ngModel)]="form.guardianEmail" name="stGEmail" /></div>
                    <div class="field" style="grid-column: 1 / -1;"><label class="field-label">Occupation</label><input class="input" [(ngModel)]="form.guardianOccupation" name="stGOcc" /></div>
                  </div>
                </div>
              }
              @case (3) {
                <div class="form-section">
                  <div class="form-section-title">Session Enrollment</div>
                  <div class="form-grid-2">
                    <div class="field">
                      <label class="field-label">Campus *</label>
                      <select class="select" [(ngModel)]="form.campusId" name="stCampus" required>
                        @for (c of campuses(); track c.id) { <option [ngValue]="c.id">{{ c.name }}</option> }
                      </select>
                    </div>
                    <div class="field">
                      <label class="field-label">Session *</label>
                      <select class="select" [(ngModel)]="form.academicYearId" name="stYear" required>
                        @for (y of academicYears(); track y.id) { <option [ngValue]="y.id">{{ y.name }}</option> }
                      </select>
                    </div>
                    <div class="field">
                      <label class="field-label">Course / Class *</label>
                      <select class="select" [(ngModel)]="form.programId" name="stProg" required>
                        @for (p of programs(); track p.id) { <option [ngValue]="p.id">{{ p.name }}</option> }
                      </select>
                    </div>
                    <div class="field">
                      <label class="field-label">Section</label>
                      <select class="select" [(ngModel)]="form.sectionId" name="stSec">
                        <option [ngValue]="null">Unassigned</option>
                        @for (sec of modalSections(); track sec.id) { <option [ngValue]="sec.id">{{ sec.name }}</option> }
                      </select>
                    </div>
                    <div class="field"><label class="field-label">Roll No</label><input class="input" [(ngModel)]="form.rollNo" name="stRoll" placeholder="e.g. 01" /></div>
                  </div>
                </div>
              }
              @case (4) {
                <div class="form-section">
                  <div class="form-section-title">Initial Document Checklist</div>
                  <div style="display:grid; gap:8px;">
                    @for (doc of defaultDocOptions; track doc) {
                      <label class="dup-toggle">
                        <input type="checkbox" [checked]="selectedDocs().has(doc)" (change)="toggleDocOption(doc)" />
                        <span>{{ doc }}</span>
                      </label>
                    }
                  </div>
                </div>
              }
            }

            @if (createError()) {
              <div class="dup-alert" style="margin-top:12px;">
                <div>{{ createError() }}</div>
                @if (canOverrideDup()) {
                  <button type="button" class="btn btn-outline btn-sm" (click)="form.allowDuplicate = true; createStudent()">Create Anyway</button>
                }
                @if (canOverrideAge()) {
                  <button type="button" class="btn btn-outline btn-sm" (click)="form.allowUnderage = true; createStudent()">Override Age</button>
                }
              </div>
            }

            <div class="modal-footer">
              @if (addStep() > 1) {
                <button type="button" class="btn btn-outline" (click)="addStep.set(addStep() - 1)">← Back</button>
              }
              @if (addStep() < 4) {
                <button type="button" class="btn btn-primary" (click)="addStep.set(addStep() + 1)">Next →</button>
              } @else {
                <button type="submit" class="btn btn-primary">✓ Save Student</button>
              }
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Change Status Modal -->
    @if (statusTarget(); as target) {
      <div class="modal-backdrop" (click)="statusTarget.set(null)">
        <div class="modal modal-sis" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div class="modal-title-group">
              <div class="modal-icon">🔄</div>
              <div>
                <h3>Change Student Status</h3>
                <p class="modal-subtitle">Transitions are recorded in the student's audit timeline</p>
              </div>
            </div>
            <button class="btn btn-ghost btn-sm" (click)="statusTarget.set(null)">✕</button>
          </div>
          <form (ngSubmit)="submitChangeStatus()">
            <div class="form-sections">
              <div class="form-section">
                <div class="form-section-title">Status Transition</div>
                <div style="display:grid; gap:12px;">
                  <div class="field">
                    <label class="field-label">New Status *</label>
                    <select class="select" [(ngModel)]="statusForm.status" name="csStat" required>
                      <option [ngValue]="1">Active</option>
                      <option [ngValue]="6">Suspended</option>
                      <option [ngValue]="4">Transferred</option>
                      <option [ngValue]="5">Withdrawn</option>
                      <option [ngValue]="7">Passed Out</option>
                    </select>
                  </div>
                  <div class="field"><label class="field-label">Reason *</label><textarea class="textarea" rows="3" [(ngModel)]="statusForm.reason" name="csReason" placeholder="Explain the reason for status change..." required></textarea></div>
                </div>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" (click)="statusTarget.set(null)">Cancel</button>
              <button type="submit" class="btn btn-primary">✓ Update Status</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Add Guardian Modal -->
    @if (showAddGuardian()) {
      <div class="modal-backdrop" (click)="showAddGuardian.set(false)">
        <div class="modal modal-sis" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div class="modal-title-group">
              <div class="modal-icon">👨‍👩‍👧</div>
              <div>
                <h3>Add / Link Guardian</h3>
                <p class="modal-subtitle">Matching an existing phone number automatically links siblings</p>
              </div>
            </div>
            <button class="btn btn-ghost btn-sm" (click)="showAddGuardian.set(false)">✕</button>
          </div>
          <form (ngSubmit)="submitGuardian()">
            <div class="form-sections">
              <div class="form-section">
                <div class="form-section-title">Guardian Details</div>
                <div class="form-grid-2">
                  <div class="field"><label class="field-label">Full Name *</label><input class="input" [(ngModel)]="guardianForm.fullName" name="gName" placeholder="e.g. Rajesh Sharma" required /></div>
                  <div class="field">
                    <label class="field-label">Relation *</label>
                    <input class="input" [(ngModel)]="guardianForm.relation" name="gRel" required />
                    <div class="preset-row">
                      <button type="button" class="preset-chip" (click)="guardianForm.relation = 'Father'">Father</button>
                      <button type="button" class="preset-chip" (click)="guardianForm.relation = 'Mother'">Mother</button>
                      <button type="button" class="preset-chip" (click)="guardianForm.relation = 'Guardian'">Guardian</button>
                    </div>
                  </div>
                  <div class="field"><label class="field-label">Phone *</label><input class="input" type="tel" [(ngModel)]="guardianForm.phone" name="gPhone" placeholder="e.g. 9876543210" required /></div>
                  <div class="field"><label class="field-label">Occupation</label><input class="input" [(ngModel)]="guardianForm.occupation" name="gOcc" placeholder="e.g. Engineer" /></div>
                </div>
              </div>
              <label class="dup-toggle">
                <input type="checkbox" [(ngModel)]="guardianForm.isPrimary" name="gPrim" />
                <span>Set as Primary Guardian</span>
              </label>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" (click)="showAddGuardian.set(false)">Cancel</button>
              <button type="submit" class="btn btn-primary">✓ Save Guardian</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Add Enrollment Modal -->
    @if (showAddEnrollment()) {
      <div class="modal-backdrop" (click)="showAddEnrollment.set(false)">
        <div class="modal modal-sis" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div class="modal-title-group">
              <div class="modal-icon">🎓</div>
              <div>
                <h3>New Session Enrollment</h3>
                <p class="modal-subtitle">Adds a new enrollment row while preserving past session history</p>
              </div>
            </div>
            <button class="btn btn-ghost btn-sm" (click)="showAddEnrollment.set(false)">✕</button>
          </div>
          <form (ngSubmit)="submitEnrollment()">
            <div class="form-sections">
              <div class="form-section">
                <div class="form-section-title">Session &amp; Class Assignment</div>
                <div class="form-grid-2">
                  <div class="field">
                    <label class="field-label">Session *</label>
                    <select class="select" [(ngModel)]="enrollForm.academicYearId" name="enAy" required>
                      @for (y of academicYears(); track y.id) { <option [ngValue]="y.id">{{ y.name }}</option> }
                    </select>
                  </div>
                  <div class="field">
                    <label class="field-label">Course *</label>
                    <select class="select" [(ngModel)]="enrollForm.programId" (ngModelChange)="enrollForm.sectionId = null" name="enProg" required>
                      @for (p of programs(); track p.id) { <option [ngValue]="p.id">{{ p.name }}</option> }
                    </select>
                  </div>
                  <div class="field">
                    <label class="field-label">Section</label>
                    <select class="select" [(ngModel)]="enrollForm.sectionId" name="enSec">
                      <option [ngValue]="null">Unassigned</option>
                      @for (sec of enrollSections(); track sec.id) { <option [ngValue]="sec.id">{{ sec.name }}</option> }
                    </select>
                  </div>
                  <div class="field"><label class="field-label">Roll No</label><input class="input" [(ngModel)]="enrollForm.rollNo" name="enRoll" placeholder="e.g. 01" /></div>
                </div>
              </div>
              <label class="dup-toggle">
                <input type="checkbox" [(ngModel)]="enrollForm.isCurrent" name="enCurr" />
                <span>Mark as current active enrollment</span>
              </label>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" (click)="showAddEnrollment.set(false)">Cancel</button>
              <button type="submit" class="btn btn-primary">✓ Save Enrollment</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Add Document Modal -->
    @if (showAddDoc()) {
      <div class="modal-backdrop" (click)="showAddDoc.set(false)">
        <div class="modal modal-sis" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div class="modal-title-group">
              <div class="modal-icon">📄</div>
              <div>
                <h3>Add Student Document</h3>
                <p class="modal-subtitle">Track and verify required admission and identity documents</p>
              </div>
            </div>
            <button class="btn btn-ghost btn-sm" (click)="showAddDoc.set(false)">✕</button>
          </div>
          <form (ngSubmit)="submitDoc()">
            <div class="form-sections">
              <div class="form-section">
                <div class="form-section-title">Document Details</div>
                <div style="display:grid; gap:12px;">
                  <div class="field">
                    <label class="field-label">Document Type *</label>
                    <input class="input" [(ngModel)]="docForm.documentType" name="dType" placeholder="e.g. Transfer Certificate" required />
                    <div class="preset-row">
                      <button type="button" class="preset-chip" (click)="docForm.documentType = 'Birth Certificate'">Birth Certificate</button>
                      <button type="button" class="preset-chip" (click)="docForm.documentType = 'Transfer Certificate'">Transfer Certificate</button>
                      <button type="button" class="preset-chip" (click)="docForm.documentType = 'Previous Marksheet'">Marksheet</button>
                      <button type="button" class="preset-chip" (click)="docForm.documentType = 'Aadhaar / ID Proof'">Aadhaar / ID</button>
                      <button type="button" class="preset-chip" (click)="docForm.documentType = 'Passport Photo'">Photo</button>
                    </div>
                  </div>
                  <div class="field"><label class="field-label">Remarks</label><input class="input" [(ngModel)]="docForm.remarks" name="dRem" placeholder="Optional verification notes or file reference" /></div>
                </div>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" (click)="showAddDoc.set(false)">Cancel</button>
              <button type="submit" class="btn btn-primary">✓ Add Document</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Bulk Import Students Modal -->
    @if (showBulkImport()) {
      <div class="modal-backdrop" (click)="showBulkImport.set(false)">
        <div class="modal modal-lg" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div class="modal-title-group">
              <div class="modal-icon">📤</div>
              <div><h3>Bulk Import Students</h3><p class="modal-subtitle">Import students &amp; enrollments from Excel (.xlsx) or CSV</p></div>
            </div>
            <button class="btn btn-ghost btn-sm" (click)="showBulkImport.set(false)">✕</button>
          </div>
          <div class="form-sections">
            <div class="form-section" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
              <div style="font-size:12px; color:var(--muted);">Required: <strong>FirstName</strong>, <strong>DateOfBirth</strong> (YYYY-MM-DD), <strong>ProgramName</strong></div>
              <button type="button" class="btn btn-outline btn-sm" (click)="downloadBulkTemplate()">⬇ Download Template (.xlsx)</button>
            </div>
            <div class="field">
              <label class="dropzone" [class.has-file]="bulkFileName()">
                <input type="file" accept=".xlsx,.xls,.csv" (change)="onBulkFile($event)" hidden />
                <div class="dropzone-title">{{ bulkFileName() || 'Click to choose .xlsx, .xls, or .csv file' }}</div>
                @if (bulkRows().length) { <div class="dropzone-sub">{{ bulkRows().length }} row(s) ready</div> }
              </label>
            </div>
            @if (bulkResult(); as res) {
              <div class="form-section">
                <span class="badge badge-success">Imported: {{ res.importedCount }}</span>
                @if (res.skippedCount) { <span class="badge badge-danger" style="margin-left:8px;">Skipped: {{ res.skippedCount }}</span> }
              </div>
            }
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline" (click)="showBulkImport.set(false)">Close</button>
            <button type="button" class="btn btn-primary" [disabled]="bulkUploading() || bulkRows().length === 0" (click)="submitBulkImport()">
              {{ bulkUploading() ? 'Importing...' : 'Import ' + bulkRows().length + ' Students' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .sis-kpi-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; margin-bottom: 16px; }
    @media (max-width: 760px) { .sis-kpi-grid { grid-template-columns: 1fr; } }
    .crm-kpi-card {
      text-align: left; background: #fff; border: 1px solid var(--border);
      border-top: 3px solid var(--primary); border-radius: 13px; padding: 14px 16px;
      cursor: pointer; transition: all 0.16s ease; box-shadow: var(--shadow-sm);
    }
    .crm-kpi-card:hover { transform: translateY(-2px); box-shadow: var(--shadow-md); }
    .crm-kpi-card.active { background: var(--primary-soft); border-color: var(--primary); }
    .kpi-blue { border-top-color: #2563eb; }
    .kpi-amber { border-top-color: #d97706; }
    .kpi-green { border-top-color: #059669; }
    .crm-kpi-top { display: flex; justify-content: space-between; align-items: center; }
    .crm-kpi-label { font-size: 12px; font-weight: 600; color: var(--muted); }
    .crm-kpi-icon { width: 28px; height: 28px; border-radius: 8px; display: grid; place-items: center; font-size: 13px; }
    .icon-blue { background: rgba(37, 99, 235, 0.1); }
    .icon-amber { background: rgba(217, 119, 6, 0.12); }
    .icon-green { background: rgba(5, 150, 105, 0.1); }
    .crm-kpi-val { font-family: 'Plus Jakarta Sans', sans-serif; font-size: 24px; font-weight: 800; margin: 4px 0 2px; }
    .crm-kpi-sub { font-size: 11px; color: var(--muted); }

    .filter-card { margin-bottom: 14px; padding: 14px; }
    .sis-filter-bar { display: grid; grid-template-columns: 1.6fr repeat(4, 1fr); gap: 10px; align-items: center; }
    @media (max-width: 980px) { .sis-filter-bar { grid-template-columns: 1fr 1fr; } }
    .search-wrap { position: relative; }
    .search-icon { position: absolute; left: 11px; top: 50%; transform: translateY(-50%); font-size: 13px; opacity: 0.55; pointer-events: none; }
    .search-input { padding-left: 32px; }

    .clickable-row { cursor: pointer; }
    .enq-code {
      display: inline-block; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12px; font-weight: 700; color: var(--primary);
      background: var(--primary-soft); padding: 3px 8px; border-radius: 6px;
    }
    .stu-cell { display: flex; align-items: center; gap: 10px; }
    .stu-avatar, .stu-photo {
      width: 34px; height: 34px; border-radius: 999px; flex-shrink: 0; object-fit: cover;
      background: linear-gradient(135deg, #eff6ff, #dbeafe); color: var(--primary);
      border: 1px solid rgba(37, 99, 235, 0.15);
      display: grid; place-items: center; font-size: 12px; font-weight: 700;
    }
    .pager { display: flex; justify-content: space-between; align-items: center; padding-top: 12px; font-size: 12px; color: var(--muted); }

    .profile-topbar { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 14px; }
    .breadcrumb-sep { color: var(--muted); font-size: 13px; }
    .profile-hero {
      display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px;
      margin-bottom: 16px; border-top: 3px solid var(--primary);
    }
    .hero-left { display: flex; align-items: center; gap: 16px; }
    .hero-avatar, .hero-avatar-img {
      width: 62px; height: 62px; border-radius: 14px; object-fit: cover;
      background: linear-gradient(135deg, #2563eb, #1d4ed8); color: #fff;
      display: grid; place-items: center; font-size: 24px; font-weight: 800;
      box-shadow: 0 6px 16px rgba(37, 99, 235, 0.25);
    }
    .hero-name { font-family: 'Plus Jakarta Sans', sans-serif; font-size: 21px; font-weight: 800; }
    .hero-meta { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; font-size: 12.5px; color: var(--muted); margin-top: 5px; }
    .hero-stats { display: flex; gap: 12px; flex-wrap: wrap; }
    .hero-stat-box {
      text-align: right; padding: 8px 14px; border-radius: 10px;
      background: var(--surface-alt); border: 1px solid var(--border); min-width: 110px;
    }
    .hs-val { font-family: 'Plus Jakarta Sans', sans-serif; font-size: 19px; font-weight: 800; }
    .hs-lbl { font-size: 11px; color: var(--muted); }

    .tab-count {
      display: inline-flex; align-items: center; justify-content: center;
      min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px;
      font-size: 11px; font-weight: 700;
      background: rgba(15, 23, 42, 0.08); color: var(--text-secondary);
    }
    .tab.active .tab-count { background: var(--primary-soft); color: var(--primary); }

    .overview-split { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
    @media (max-width: 860px) { .overview-split { grid-template-columns: 1fr; } }
    .info-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px; }
    .info-item { padding: 10px 12px; border-radius: 9px; background: #fff; border: 1px solid var(--border); }
    .info-val { font-size: 13.5px; font-weight: 600; color: var(--text); margin-top: 2px; word-break: break-word; }
    .muted-lbl { font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.04em; }

    .timeline-list { position: relative; padding-left: 20px; display: grid; gap: 12px; }
    .timeline-list::before { content: ''; position: absolute; left: 6px; top: 8px; bottom: 8px; width: 2px; background: var(--border); }
    .timeline-item { position: relative; }
    .timeline-dot {
      position: absolute; left: -18px; top: 14px; width: 10px; height: 10px;
      border-radius: 999px; background: var(--primary); border: 2px solid #fff; box-shadow: 0 0 0 2px var(--primary-soft);
    }
    .timeline-content {
      display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;
      padding: 12px 14px; border-radius: 10px; background: var(--surface-alt); border: 1px solid var(--border);
    }

    .modal-sis { max-width: 620px; }
    .preset-row { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 4px; }
    .preset-chip {
      border: 1px solid var(--border); background: #fff; color: var(--text-secondary);
      border-radius: 999px; padding: 3px 9px; font-size: 11px; font-weight: 600;
      cursor: pointer; transition: all 0.15s ease;
    }
    .preset-chip:hover { border-color: var(--primary); color: var(--primary); background: var(--primary-soft); }
    .modal-title-group { display: flex; align-items: center; gap: 12px; }
    .modal-icon { width: 38px; height: 38px; border-radius: 10px; background: var(--primary-soft); display: grid; place-items: center; font-size: 17px; }
    .modal-subtitle { margin: 2px 0 0; font-size: 12px; color: var(--muted); }
    .form-sections { display: grid; gap: 14px; }
    .form-section { padding: 14px; border-radius: 12px; background: var(--surface-alt); border: 1px solid var(--border); }
    .form-section-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--primary); margin-bottom: 10px; }
    .form-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    @media (max-width: 560px) { .form-grid-2 { grid-template-columns: 1fr; } }

    .stepper { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-bottom: 16px; }
    .step {
      text-align: center; padding: 7px; border-radius: 8px; font-size: 11.5px; font-weight: 600;
      background: var(--surface-alt); color: var(--muted); border: 1px solid var(--border); cursor: pointer;
    }
    .step.current { background: var(--primary-soft); color: var(--primary); border-color: var(--primary); }
    .step.done { background: var(--success-soft); color: #065f46; border-color: rgba(5, 150, 105, 0.25); }
    .dup-toggle { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--border); background: #fff; cursor: pointer; font-size: 13px; }
    .dup-alert { background: var(--warning-soft); color: #92400e; padding: 10px 12px; border-radius: 8px; font-size: 12px; display: flex; justify-content: space-between; align-items: center; gap: 10px; }

    .dropzone {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      padding: 20px; border-radius: 12px; border: 1.5px dashed var(--border-strong);
      background: var(--surface-alt); cursor: pointer; text-align: center;
    }
    .dropzone.has-file { border-color: var(--success); background: var(--success-soft); }
    .dropzone-title { font-size: 13px; font-weight: 600; }
    .dropzone-sub { font-size: 11.5px; color: var(--muted); margin-top: 2px; }

    .drawer-backdrop { position: fixed; inset: 0; background: rgba(15, 23, 42, 0.4); z-index: 1000; display: flex; justify-content: flex-end; }
    .drawer { width: 100%; max-width: 440px; height: 100%; background: #fff; padding: 22px; overflow-y: auto; box-shadow: var(--shadow-lg); }
  `]
})
export class StudentsComponent {
  readonly Math = Math;
  private readonly http = inject(HttpClient);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly stats = signal<any>({ activeCount: 0, newThisSessionCount: 0, docsPendingCount: 0 });
  readonly students = signal<any[]>([]);
  readonly totalCount = signal(0);
  readonly campuses = signal<any[]>([]);
  readonly academicYears = signal<any[]>([]);
  readonly programs = signal<any[]>([]);
  readonly sections = signal<any[]>([]);

  readonly drawerStudent = signal<any | null>(null);
  readonly profileStudent = signal<any | null>(null);
  readonly profileTab = signal<'overview' | 'guardians' | 'academics' | 'attendance' | 'fees' | 'documents' | 'timeline'>('overview');
  readonly editingOverview = signal(false);

  readonly showAdd = signal(false);
  readonly addStep = signal(1);
  readonly createError = signal<string | null>(null);
  readonly canOverrideDup = signal(false);
  readonly canOverrideAge = signal(false);
  readonly defaultDocOptions = ['Birth Certificate', 'Transfer Certificate', 'Previous Marksheet', 'Aadhaar / ID Proof', 'Passport Photo'];
  readonly selectedDocs = signal<Set<string>>(new Set(['Birth Certificate', 'Transfer Certificate', 'Aadhaar / ID Proof']));

  readonly statusTarget = signal<any | null>(null);
  readonly showAddGuardian = signal(false);
  readonly showAddEnrollment = signal(false);
  readonly showAddDoc = signal(false);
  readonly showBulkImport = signal(false);
  readonly bulkRows = signal<any[]>([]);
  readonly bulkFileName = signal('');
  readonly bulkUploading = signal(false);
  readonly bulkResult = signal<any | null>(null);

  search = '';
  filterAyId: number | null = null;
  filterProgramId: number | null = null;
  filterSectionId: number | null = null;
  filterStatus: number | null = null;
  filterDocsPending = false;
  page = 1;
  readonly pageSize = 20;

  form: any = {
    campusId: 1, academicYearId: 1, programId: 0, sectionId: null, rollNo: '',
    firstName: '', lastName: '', dateOfBirth: '2012-01-01', gender: 1,
    category: 'General', bloodGroup: '', apaarId: '', udisePen: '',
    mobile: '', email: '', address: '', directAdmissionReason: '',
    guardianName: '', guardianRelation: 'Father', guardianPhone: '', guardianEmail: '', guardianOccupation: '',
    allowDuplicate: false, allowUnderage: false
  };
  editForm: any = {};
  statusForm = { status: 1, reason: '' };
  guardianForm = { fullName: '', relation: 'Father', phone: '', occupation: '', isPrimary: false };
  enrollForm: any = { academicYearId: 1, programId: 0, sectionId: null, rollNo: '', isCurrent: true };
  docForm = { documentType: '', remarks: '' };

  readonly filteredSections = computed(() =>
    this.filterProgramId ? this.sections().filter(s => s.programId === this.filterProgramId) : this.sections()
  );
  readonly modalSections = computed(() =>
    this.form.programId ? this.sections().filter(s => s.programId === this.form.programId) : this.sections()
  );
  readonly enrollSections = computed(() =>
    this.enrollForm.programId ? this.sections().filter(s => s.programId === this.enrollForm.programId) : this.sections()
  );

  constructor() {
    this.loadLookups();
    this.loadStats();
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
      if (curr) { this.form.academicYearId = curr.id; this.enrollForm.academicYearId = curr.id; }
    });
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/programs`).subscribe(v => {
      this.programs.set(v);
      if (v.length) { this.form.programId = v[0].id; this.enrollForm.programId = v[0].id; }
    });
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/sections`).subscribe(v => this.sections.set(v));
  }

  loadStats() {
    this.http.get<any>(`${environment.apiBaseUrl}/sis/students/stats`).subscribe(v => this.stats.set(v));
  }

  private buildQueryParams(paged: boolean): string {
    const p = new URLSearchParams();
    if (paged) { p.set('page', String(this.page)); p.set('pageSize', String(this.pageSize)); }
    if (this.search.trim()) p.set('search', this.search.trim());
    if (this.filterAyId) p.set('academicYearId', String(this.filterAyId));
    if (this.filterProgramId) p.set('programId', String(this.filterProgramId));
    if (this.filterSectionId) p.set('sectionId', String(this.filterSectionId));
    if (this.filterStatus) p.set('status', String(this.filterStatus));
    if (this.filterDocsPending) p.set('docsPending', 'true');
    return p.toString();
  }

  load() {
    const qs = this.buildQueryParams(true);
    this.http.get<any>(`${environment.apiBaseUrl}/sis/students?${qs}`).subscribe({
      next: res => {
        const items = res.items ?? [];
        this.students.set(items);
        this.totalCount.set(res.totalCount ?? res.total ?? items.length);
      },
      error: () => this.students.set([])
    });
  }

  onFilterProgramChange() {
    this.filterSectionId = null;
    this.page = 1;
    this.load();
  }

  toggleKpiStatus(status: number) {
    this.filterDocsPending = false;
    this.filterStatus = this.filterStatus === status ? null : status;
    this.page = 1;
    this.load();
  }

  toggleCurrentSession() {
    const curr = this.academicYears().find(x => x.isCurrent) ?? this.academicYears()[0];
    if (!curr) return;
    this.filterDocsPending = false;
    this.filterAyId = this.filterAyId === curr.id ? null : curr.id;
    this.page = 1;
    this.load();
  }

  toggleDocsPending() {
    this.filterDocsPending = !this.filterDocsPending;
    this.filterStatus = null;
    this.page = 1;
    this.load();
  }

  clearFilters() {
    this.search = '';
    this.filterAyId = null;
    this.filterProgramId = null;
    this.filterSectionId = null;
    this.filterStatus = null;
    this.filterDocsPending = false;
    this.page = 1;
    this.load();
  }

  programName(id: number) { return this.programs().find(p => p.id === id)?.name || `Course #${id}`; }
  sectionName(id: number) { return this.sections().find(s => s.id === id)?.name || `Sec #${id}`; }
  ayName(id: number) { return this.academicYears().find(y => y.id === id)?.name || `Session #${id}`; }
  genderLabel(g?: number) { return g === 1 ? 'Male' : g === 2 ? 'Female' : g === 3 ? 'Other' : '—'; }

  currentEnrollmentLabel(st: any) {
    const curr = st.enrollments?.find((e: any) => e.isCurrent) ?? st.enrollments?.[0];
    if (!curr) return 'No active enrollment';
    const sec = curr.sectionId ? ` - Sec ${this.sectionName(curr.sectionId)}` : '';
    return `${this.programName(curr.programId)}${sec}${curr.rollNo ? ' · Roll ' + curr.rollNo : ''}`;
  }

  statusBadge(status: string) {
    if (status === 'Active' || status === 'Promoted') return 'badge-success';
    if (status === 'Suspended' || status === 'Transferred' || status === 'Withdrawn') return 'badge-danger';
    return 'badge-neutral';
  }

  docLabel(s: number) { return ({ 1: 'Pending', 2: 'Uploaded', 3: 'Verified', 4: 'Rejected' } as Record<number, string>)[s] ?? 'Pending'; }
  docBadge(s: number) { return s === 3 ? 'badge-success' : s === 4 ? 'badge-danger' : s === 2 ? 'badge-warning' : 'badge-neutral'; }

  openQuickDrawer(id: number) {
    this.http.get<any>(`${environment.apiBaseUrl}/sis/students/${id}`).subscribe({
      next: s => this.drawerStudent.set(s),
      error: err => this.toast.error(err?.error?.title || 'Could not load student preview.')
    });
  }

  viewStudent(id: number) {
    this.drawerStudent.set(null);
    this.editingOverview.set(false);
    this.profileTab.set('overview');
    this.http.get<any>(`${environment.apiBaseUrl}/sis/students/${id}`).subscribe({
      next: s => this.profileStudent.set(s),
      error: err => this.toast.error(err?.error?.title || 'Could not load student profile.')
    });
  }

  closeProfile() {
    this.profileStudent.set(null);
    this.loadStats();
    this.load();
  }

  openAddStepper() {
    this.addStep.set(1);
    this.createError.set(null);
    this.canOverrideDup.set(false);
    this.canOverrideAge.set(false);
    this.form.allowDuplicate = false;
    this.form.allowUnderage = false;
    this.showAdd.set(true);
  }

  toggleDocOption(doc: string) {
    const next = new Set(this.selectedDocs());
    if (next.has(doc)) next.delete(doc); else next.add(doc);
    this.selectedDocs.set(next);
  }

  createStudent() {
    this.createError.set(null);
    this.canOverrideDup.set(false);
    this.canOverrideAge.set(false);
    const payload = { ...this.form, documentTypes: Array.from(this.selectedDocs()) };
    this.http.post(`${environment.apiBaseUrl}/sis/students`, payload).subscribe({
      next: () => {
        this.toast.success('Student added to SIS.');
        this.showAdd.set(false);
        this.form = { ...this.form, firstName: '', lastName: '', mobile: '', email: '', address: '', rollNo: '', directAdmissionReason: '', guardianName: '', guardianPhone: '' };
        this.loadStats();
        this.load();
      },
      error: err => {
        const msg = err?.error?.title || 'Could not add student.';
        this.createError.set(msg);
        if (err.status === 409) this.canOverrideDup.set(true);
        if (err.status === 422) this.canOverrideAge.set(true);
      }
    });
  }

  startEditOverview(st: any) {
    this.editForm = {
      firstName: st.firstName, lastName: st.lastName, dateOfBirth: st.dateOfBirth,
      gender: st.gender ?? 1, category: st.category || '', bloodGroup: st.bloodGroup || '',
      photoUrl: st.photoUrl || '', apaarId: st.apaarId || '', udisePen: st.udisePen || '',
      mobile: st.mobile || '', email: st.email || '', address: st.address || ''
    };
    this.editingOverview.set(true);
  }

  saveOverview(id: number) {
    this.http.put(`${environment.apiBaseUrl}/sis/students/${id}`, this.editForm).subscribe({
      next: () => {
        this.toast.success('Student details updated.');
        this.editingOverview.set(false);
        this.viewStudent(id);
      },
      error: () => this.toast.error('Failed to update student.')
    });
  }

  openChangeStatus(st: any) {
    this.statusForm = { status: st.statusCode || 1, reason: '' };
    this.statusTarget.set(st);
  }

  submitChangeStatus() {
    const st = this.statusTarget();
    if (!st) return;
    this.http.post(`${environment.apiBaseUrl}/sis/students/${st.id}/change-status`, this.statusForm).subscribe({
      next: () => {
        this.toast.success('Student status updated.');
        this.statusTarget.set(null);
        this.viewStudent(st.id);
      },
      error: err => this.toast.error(err?.error?.title || 'Failed to update status.')
    });
  }

  submitGuardian() {
    const st = this.profileStudent();
    if (!st) return;
    this.http.post(`${environment.apiBaseUrl}/sis/students/${st.id}/guardians`, this.guardianForm).subscribe({
      next: () => {
        this.toast.success('Guardian linked.');
        this.showAddGuardian.set(false);
        this.guardianForm = { fullName: '', relation: 'Father', phone: '', occupation: '', isPrimary: false };
        this.viewStudent(st.id);
      }
    });
  }

  openAddEnrollment() {
    const st = this.profileStudent();
    this.enrollForm = {
      campusId: st?.campusId ?? 1,
      academicYearId: this.academicYears().find(x => x.isCurrent)?.id ?? this.academicYears()[0]?.id ?? 1,
      programId: this.programs()[0]?.id ?? 0,
      sectionId: null,
      rollNo: '',
      isCurrent: true
    };
    this.showAddEnrollment.set(true);
  }

  submitEnrollment() {
    const st = this.profileStudent();
    if (!st) return;
    this.http.post(`${environment.apiBaseUrl}/sis/students/${st.id}/enrollments`, this.enrollForm).subscribe({
      next: () => {
        this.toast.success('Enrollment added.');
        this.showAddEnrollment.set(false);
        this.viewStudent(st.id);
      }
    });
  }

  submitDoc() {
    const st = this.profileStudent();
    if (!st) return;
    this.http.post(`${environment.apiBaseUrl}/sis/students/${st.id}/documents`, this.docForm).subscribe({
      next: () => {
        this.toast.success('Document added.');
        this.showAddDoc.set(false);
        this.docForm = { documentType: '', remarks: '' };
        this.viewStudent(st.id);
      }
    });
  }

  updateDocStatus(studentId: number, docId: number, verificationStatus: number) {
    this.http.patch(`${environment.apiBaseUrl}/sis/students/${studentId}/documents/${docId}`, { verificationStatus }).subscribe({
      next: () => {
        this.toast.success('Document status updated.');
        this.viewStudent(studentId);
      }
    });
  }

  deleteStudent(id: number) {
    this.http.delete(`${environment.apiBaseUrl}/sis/students/${id}`).subscribe(() => {
      this.toast.info('Student archived.');
      this.profileStudent.set(null);
      this.loadStats();
      this.load();
    });
  }

  openBulkImport() {
    this.bulkRows.set([]);
    this.bulkFileName.set('');
    this.bulkResult.set(null);
    this.showBulkImport.set(true);
  }

  downloadBulkTemplate() {
    const sample = [{
      FirstName: 'Aarav', LastName: 'Patel', DateOfBirth: '2012-05-14', Gender: 'Male',
      Category: 'General', Mobile: '9876500001', Email: 'aarav@example.com',
      ProgramName: this.programs()[0]?.name || 'Class 10', SectionName: this.sections()[0]?.name || 'A', RollNo: '01',
      GuardianName: 'Rajesh Patel', GuardianPhone: '9876500002', GuardianRelation: 'Father', ApaarId: '', UdisePen: ''
    }];
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Students');
    XLSX.writeFile(wb, 'students_bulk_template.xlsx');
  }

  async onBulkFile(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.bulkFileName.set(file.name);
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const raw = XLSX.utils.sheet_to_json<Record<string, any>>(wb.Sheets[wb.SheetNames[0]], { defval: '' });
    const pick = (r: Record<string, any>, keys: string[]) => {
      for (const k of Object.keys(r)) {
        if (keys.includes(k.trim().toLowerCase().replace(/[\s_]+/g, ''))) return String(r[k]).trim();
      }
      return '';
    };
    this.bulkRows.set(raw.map(r => ({
      firstName: pick(r, ['firstname', 'first']),
      lastName: pick(r, ['lastname', 'last']) || null,
      dateOfBirth: pick(r, ['dateofbirth', 'dob']),
      gender: pick(r, ['gender']) || null,
      category: pick(r, ['category']) || null,
      mobile: pick(r, ['mobile', 'phone']) || null,
      email: pick(r, ['email']) || null,
      programName: pick(r, ['programname', 'program', 'course', 'class']),
      sectionName: pick(r, ['sectionname', 'section']) || null,
      rollNo: pick(r, ['rollno', 'roll']) || null,
      guardianName: pick(r, ['guardianname', 'guardian']) || null,
      guardianPhone: pick(r, ['guardianphone']) || null,
      guardianRelation: pick(r, ['guardianrelation', 'relation']) || null,
      apaarId: pick(r, ['apaarid']) || null,
      udisePen: pick(r, ['udisepen']) || null
    })).filter(r => r.firstName));
  }

  submitBulkImport() {
    this.bulkUploading.set(true);
    this.http.post<any>(`${environment.apiBaseUrl}/sis/students/bulk`, {
      campusId: this.form.campusId,
      academicYearId: this.form.academicYearId,
      directAdmissionReason: 'Bulk SIS import',
      allowDuplicate: false,
      rows: this.bulkRows()
    }).subscribe({
      next: res => {
        this.bulkUploading.set(false);
        this.bulkResult.set(res);
        if (res.importedCount > 0) {
          this.toast.success(`Imported ${res.importedCount} student(s).`);
          this.loadStats();
          this.load();
        }
      },
      error: () => { this.bulkUploading.set(false); this.toast.error('Bulk import failed.'); }
    });
  }

  exportExcel() {
    const qs = this.buildQueryParams(false);
    this.http.get<any[]>(`${environment.apiBaseUrl}/sis/students/export${qs ? '?' + qs : ''}`).subscribe(items => {
      const rows = items.map(s => ({
        'Adm No': s.admissionNo,
        'Name': s.fullName,
        'Course': s.currentEnrollment ? this.programName(s.currentEnrollment.programId) : '',
        'Section': s.currentEnrollment?.sectionId ? this.sectionName(s.currentEnrollment.sectionId) : '',
        'Roll No': s.currentEnrollment?.rollNo || '',
        'DOB': s.dateOfBirth,
        'Guardian': s.primaryGuardian?.fullName || '',
        'Guardian Phone': s.primaryGuardian?.phone || '',
        'Status': s.status
      }));
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Students');
      XLSX.writeFile(wb, `students_directory_${new Date().toISOString().slice(0, 10)}.xlsx`);
      this.toast.success('Students Excel downloaded.');
    });
  }

  exportPdf() {
    const qs = this.buildQueryParams(false);
    this.http.get<any[]>(`${environment.apiBaseUrl}/sis/students/export${qs ? '?' + qs : ''}`).subscribe(items => {
      const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
      doc.setFontSize(15);
      doc.text(`${this.auth.currentUser()?.tenantName || 'SchoolERP'} — Student Directory`, 40, 38);
      doc.setFontSize(9);
      doc.setTextColor(100);
      doc.text(`Generated: ${new Date().toLocaleString()}  |  Total: ${items.length}`, 40, 54);
      autoTable(doc, {
        startY: 68,
        head: [['Adm No', 'Name', 'Course', 'Section', 'Roll No', 'DOB', 'Guardian', 'Status']],
        body: items.map(s => [
          s.admissionNo,
          s.fullName,
          s.currentEnrollment ? this.programName(s.currentEnrollment.programId) : '—',
          s.currentEnrollment?.sectionId ? this.sectionName(s.currentEnrollment.sectionId) : '—',
          s.currentEnrollment?.rollNo || '—',
          s.dateOfBirth || '—',
          s.primaryGuardian ? `${s.primaryGuardian.fullName} (${s.primaryGuardian.phone})` : '—',
          s.status
        ]),
        styles: { fontSize: 8.5, cellPadding: 5 },
        headStyles: { fillColor: [37, 99, 235] }
      });
      doc.save(`students_directory_${new Date().toISOString().slice(0, 10)}.pdf`);
      this.toast.success('Students PDF downloaded.');
    });
  }
}
