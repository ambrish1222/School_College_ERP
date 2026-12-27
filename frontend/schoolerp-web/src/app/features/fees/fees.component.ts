import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { DecimalPipe, DatePipe } from '@angular/common';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-fees',
  standalone: true,
  imports: [FormsModule, DecimalPipe, DatePipe],
  template: `
    <div class="page-header">
      <div>
        <h1>Fee Management</h1>
        <p>Configure fee heads, generate student demands, collect sequential receipts, and track dues.</p>
      </div>
      <div class="header-actions">
        @if (auth.hasPermission('Fees.Setup')) {
          <button class="btn btn-outline" (click)="showDemandModal.set(true)">+ Create Demand</button>
        }
        @if (auth.hasPermission('Fees.Receipt.Create')) {
          <button class="btn btn-primary" (click)="openCollectModal()">₹ Collect Fee</button>
        }
      </div>
    </div>

    <div class="tabs">
      <button class="tab" [class.active]="activeTab() === 'demands'" (click)="activeTab.set('demands')">Demands &amp; Dues ({{ demands().length }})</button>
      <button class="tab" [class.active]="activeTab() === 'receipts'" (click)="activeTab.set('receipts')">Receipts ({{ receipts().length }})</button>
      <button class="tab" [class.active]="activeTab() === 'heads'" (click)="activeTab.set('heads')">Fee Heads ({{ feeHeads().length }})</button>
    </div>

    @switch (activeTab()) {
      @case ('demands') {
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Student Fee Demands</h3>
            <select class="select" style="width:240px;" [(ngModel)]="filterStudentId" (ngModelChange)="loadDemands()">
              <option [ngValue]="null">All Students</option>
              @for (s of students(); track s.id) { <option [ngValue]="s.id">{{ s.admissionNo }} - {{ s.fullName }}</option> }
            </select>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Student</th><th>Fee Head</th><th>Term</th><th>Amount</th><th>Paid</th><th>Balance</th><th>Due Date</th><th>Status</th></tr></thead>
              <tbody>
                @for (d of demands(); track d.id) {
                  <tr>
                    <td><strong>{{ studentName(d.studentId) }}</strong></td>
                    <td>{{ headName(d.feeHeadId) }}</td>
                    <td>{{ d.termLabel || '—' }}</td>
                    <td>₹{{ d.amount | number:'1.2-2' }}</td>
                    <td>₹{{ d.paidAmount | number:'1.2-2' }}</td>
                    <td><strong>₹{{ d.balanceAmount | number:'1.2-2' }}</strong></td>
                    <td>{{ d.dueDate }}</td>
                    <td>
                      <span class="badge"
                        [class.badge-success]="d.status === 'Paid'"
                        [class.badge-warning]="d.status === 'Partial' || d.status === 'Pending'">
                        {{ d.status }}
                      </span>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="8" class="empty-state"><strong>No fee demands found</strong>Create a demand to start collecting fees.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      @case ('receipts') {
        <div class="card">
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Receipt No</th><th>Student</th><th>Date</th><th>Mode</th><th>Total</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                @for (r of receipts(); track r.id) {
                  <tr>
                    <td><strong>{{ r.receiptNo }}</strong></td>
                    <td>{{ studentName(r.studentId) }}</td>
                    <td>{{ r.receiptDate | date:'mediumDate' }}</td>
                    <td><span class="badge">{{ paymentModeLabel(r.paymentMode) }}</span></td>
                    <td><strong>₹{{ r.totalAmount | number:'1.2-2' }}</strong></td>
                    <td>
                      <span class="badge" [class.badge-danger]="r.isCancelled" [class.badge-success]="!r.isCancelled">
                        {{ r.isCancelled ? 'Cancelled' : 'Active' }}
                      </span>
                    </td>
                    <td>
                      @if (!r.isCancelled && auth.hasPermission('Fees.Receipt.Cancel')) {
                        <button class="btn btn-outline btn-sm" (click)="cancelTarget.set(r); cancelReason = ''">Cancel</button>
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="7" class="empty-state"><strong>No receipts issued yet</strong>Click "₹ Collect Fee" to issue a receipt.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      @case ('heads') {
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Fee Heads</h3>
            @if (auth.hasPermission('Fees.Setup')) {
              <button class="btn btn-primary btn-sm" (click)="showHeadModal.set(true)">+ Add Fee Head</button>
            }
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Code</th><th>Name</th><th>Type</th></tr></thead>
              <tbody>
                @for (h of feeHeads(); track h.id) {
                  <tr>
                    <td><strong>{{ h.code }}</strong></td>
                    <td>{{ h.name }}</td>
                    <td><span class="badge">{{ h.isRecurring ? 'Recurring' : 'One-Time' }}</span></td>
                  </tr>
                } @empty {
                  <tr><td colspan="3" class="empty-state"><strong>No fee heads configured</strong>Add Tuition, Bus, Exam, or Lab fee heads.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
    }

    @if (showHeadModal()) {
      <div class="modal-backdrop" (click)="showHeadModal.set(false)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header"><h3>Add Fee Head</h3><button class="btn btn-ghost btn-sm" (click)="showHeadModal.set(false)">✕</button></div>
          <form (ngSubmit)="createHead()">
            <div style="display:grid; gap:12px;">
              <div class="field"><label class="field-label">Name *</label><input class="input" [(ngModel)]="headForm.name" name="hName" placeholder="e.g. Tuition Fee" required /></div>
              <div class="field"><label class="field-label">Code *</label><input class="input" [(ngModel)]="headForm.code" name="hCode" placeholder="e.g. TUITION" required /></div>
              <label style="display:flex; align-items:center; gap:8px; font-size:13px;">
                <input type="checkbox" [(ngModel)]="headForm.isRecurring" name="hRec" /> Recurring fee head
              </label>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" (click)="showHeadModal.set(false)">Cancel</button>
              <button type="submit" class="btn btn-primary">Save Fee Head</button>
            </div>
          </form>
        </div>
      </div>
    }

    @if (showDemandModal()) {
      <div class="modal-backdrop" (click)="showDemandModal.set(false)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header"><h3>Create Student Fee Demand</h3><button class="btn btn-ghost btn-sm" (click)="showDemandModal.set(false)">✕</button></div>
          <form (ngSubmit)="createDemand()">
            <div style="display:grid; gap:12px;">
              <div class="field">
                <label class="field-label">Student *</label>
                <select class="select" [(ngModel)]="demandForm.studentId" name="dStu" required>
                  @for (s of students(); track s.id) { <option [ngValue]="s.id">{{ s.admissionNo }} - {{ s.fullName }}</option> }
                </select>
              </div>
              <div class="grid-2" style="gap:10px;">
                <div class="field">
                  <label class="field-label">Academic Year *</label>
                  <select class="select" [(ngModel)]="demandForm.academicYearId" name="dYear" required>
                    @for (y of academicYears(); track y.id) { <option [ngValue]="y.id">{{ y.name }}</option> }
                  </select>
                </div>
                <div class="field">
                  <label class="field-label">Fee Head *</label>
                  <select class="select" [(ngModel)]="demandForm.feeHeadId" name="dHead" required>
                    @for (h of feeHeads(); track h.id) { <option [ngValue]="h.id">{{ h.name }}</option> }
                  </select>
                </div>
              </div>
              <div class="grid-2" style="gap:10px;">
                <div class="field"><label class="field-label">Amount (₹) *</label><input class="input" type="number" min="1" [(ngModel)]="demandForm.amount" name="dAmt" required /></div>
                <div class="field"><label class="field-label">Due Date *</label><input class="input" type="date" [(ngModel)]="demandForm.dueDate" name="dDue" required /></div>
              </div>
              <div class="field"><label class="field-label">Term Label</label><input class="input" [(ngModel)]="demandForm.termLabel" name="dTerm" placeholder="e.g. Term 1 / Q1" /></div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" (click)="showDemandModal.set(false)">Cancel</button>
              <button type="submit" class="btn btn-primary">Create Demand</button>
            </div>
          </form>
        </div>
      </div>
    }

    @if (showCollectModal()) {
      <div class="modal-backdrop" (click)="showCollectModal.set(false)">
        <div class="modal modal-lg" (click)="$event.stopPropagation()">
          <div class="modal-header"><h3>Collect Fee &amp; Issue Receipt</h3><button class="btn btn-ghost btn-sm" (click)="showCollectModal.set(false)">✕</button></div>
          <form (ngSubmit)="submitCollect()">
            <div class="grid-2" style="gap:12px; margin-bottom:14px;">
              <div class="field">
                <label class="field-label">Student *</label>
                <select class="select" [(ngModel)]="collectForm.studentId" name="cStu" (ngModelChange)="loadStudentPendingDemands()" required>
                  @for (s of students(); track s.id) { <option [ngValue]="s.id">{{ s.admissionNo }} - {{ s.fullName }}</option> }
                </select>
              </div>
              <div class="field">
                <label class="field-label">Payment Mode *</label>
                <select class="select" [(ngModel)]="collectForm.paymentMode" name="cMode">
                  <option [ngValue]="1">Cash</option>
                  <option [ngValue]="2">UPI</option>
                  <option [ngValue]="3">Card</option>
                  <option [ngValue]="4">Bank Transfer</option>
                  <option [ngValue]="5">Cheque</option>
                </select>
              </div>
              <div class="field"><label class="field-label">Reference No</label><input class="input" [(ngModel)]="collectForm.referenceNo" name="cRef" placeholder="UPI / Cheque / Txn ID" /></div>
              <div class="field"><label class="field-label">Remarks</label><input class="input" [(ngModel)]="collectForm.remarks" name="cRem" /></div>
            </div>

            <div class="table-wrap" style="border:1px solid var(--border); border-radius:8px; margin-bottom:12px;">
              <table class="table">
                <thead><tr><th>Pay</th><th>Fee Head</th><th>Term</th><th>Balance</th><th>Amount to Pay</th></tr></thead>
                <tbody>
                  @for (line of collectLines(); track line.studentDemandId) {
                    <tr>
                      <td><input type="checkbox" [(ngModel)]="line.selected" [name]="'sel_' + line.studentDemandId" /></td>
                      <td>{{ headName(line.feeHeadId) }}</td>
                      <td>{{ line.termLabel || '—' }}</td>
                      <td>₹{{ line.balance | number:'1.2-2' }}</td>
                      <td><input class="input" type="number" style="width:120px;" [max]="line.balance" min="0" [(ngModel)]="line.amount" [name]="'amt_' + line.studentDemandId" [disabled]="!line.selected" /></td>
                    </tr>
                  } @empty {
                    <tr><td colspan="5" class="empty-state">No pending fee demands for this student.</td></tr>
                  }
                </tbody>
              </table>
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center;">
              <div style="font-size:15px;">Total Receipt: <strong>₹{{ collectTotal() | number:'1.2-2' }}</strong></div>
              <div style="display:flex; gap:8px;">
                <button type="button" class="btn btn-outline" (click)="showCollectModal.set(false)">Cancel</button>
                <button type="submit" class="btn btn-success" [disabled]="collectTotal() <= 0">Issue Receipt</button>
              </div>
            </div>
          </form>
        </div>
      </div>
    }

    @if (cancelTarget(); as r) {
      <div class="modal-backdrop" (click)="cancelTarget.set(null)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header"><h3>Cancel Receipt {{ r.receiptNo }}</h3><button class="btn btn-ghost btn-sm" (click)="cancelTarget.set(null)">✕</button></div>
          <form (ngSubmit)="submitCancel()">
            <div class="field">
              <label class="field-label">Cancellation Reason *</label>
              <textarea class="textarea" rows="3" [(ngModel)]="cancelReason" name="cReason" placeholder="Enter reason for audit log..." required></textarea>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" (click)="cancelTarget.set(null)">Back</button>
              <button type="submit" class="btn btn-danger">Confirm Cancellation</button>
            </div>
          </form>
        </div>
      </div>
    }
  `
})
export class FeesComponent {
  private readonly http = inject(HttpClient);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly activeTab = signal<'demands' | 'receipts' | 'heads'>('demands');
  readonly demands = signal<any[]>([]);
  readonly receipts = signal<any[]>([]);
  readonly feeHeads = signal<any[]>([]);
  readonly students = signal<any[]>([]);
  readonly academicYears = signal<any[]>([]);
  readonly campuses = signal<any[]>([]);

  readonly showHeadModal = signal(false);
  readonly showDemandModal = signal(false);
  readonly showCollectModal = signal(false);
  readonly cancelTarget = signal<any | null>(null);
  readonly collectLines = signal<any[]>([]);

  filterStudentId: number | null = null;
  cancelReason = '';

  headForm = { name: '', code: '', isRecurring: true };
  demandForm: any = { studentId: 0, academicYearId: 0, feeHeadId: 0, termLabel: 'Term 1', amount: 0, dueDate: '' };
  collectForm: any = { campusId: 1, studentId: 0, paymentMode: 1, referenceNo: '', remarks: '' };

  readonly collectTotal = computed(() =>
    this.collectLines().filter(l => l.selected).reduce((sum, l) => sum + Number(l.amount || 0), 0)
  );

  constructor() { this.loadAll(); }

  loadAll() {
    this.http.get<any[]>(`${environment.apiBaseUrl}/fee/heads`).subscribe(v => {
      this.feeHeads.set(v);
      if (v.length && !this.demandForm.feeHeadId) this.demandForm.feeHeadId = v[0].id;
    });
    this.http.get<any>(`${environment.apiBaseUrl}/sis/students?pageSize=200`).subscribe(res => {
      const items = res.items ?? [];
      this.students.set(items);
      if (items.length && !this.demandForm.studentId) this.demandForm.studentId = items[0].id;
    });
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/academic-years`).subscribe(v => {
      this.academicYears.set(v);
      const curr = v.find(x => x.isCurrent) ?? v[0];
      if (curr) this.demandForm.academicYearId = curr.id;
    });
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/campuses`).subscribe(v => {
      this.campuses.set(v);
      if (v.length) this.collectForm.campusId = v[0].id;
    });
    this.loadDemands();
    this.loadReceipts();
  }

  loadDemands() {
    const q = this.filterStudentId ? `?studentId=${this.filterStudentId}` : '';
    this.http.get<any[]>(`${environment.apiBaseUrl}/fee/demands${q}`).subscribe(v => this.demands.set(v));
  }

  loadReceipts() {
    this.http.get<any[]>(`${environment.apiBaseUrl}/fee/receipts`).subscribe(v => this.receipts.set(v));
  }

  studentName(id: number) { return this.students().find(s => s.id === id)?.fullName || `Student #${id}`; }
  headName(id: number) { return this.feeHeads().find(h => h.id === id)?.name || `Head #${id}`; }

  paymentModeLabel(mode: any) {
    const map: Record<number, string> = { 1: 'Cash', 2: 'UPI', 3: 'Card', 4: 'Bank Transfer', 5: 'Cheque' };
    return typeof mode === 'number' ? (map[mode] ?? String(mode)) : mode;
  }

  createHead() {
    this.http.post(`${environment.apiBaseUrl}/fee/heads`, this.headForm).subscribe({
      next: () => {
        this.toast.success('Fee head created.');
        this.headForm = { name: '', code: '', isRecurring: true };
        this.showHeadModal.set(false);
        this.loadAll();
      },
      error: () => this.toast.error('Failed to create fee head.')
    });
  }

  createDemand() {
    this.http.post(`${environment.apiBaseUrl}/fee/demands`, this.demandForm).subscribe({
      next: () => {
        this.toast.success('Fee demand created.');
        this.demandForm = { ...this.demandForm, amount: 0 };
        this.showDemandModal.set(false);
        this.loadDemands();
      },
      error: err => this.toast.error(err?.error?.title || 'Failed to create demand.')
    });
  }

  openCollectModal() {
    if (!this.collectForm.studentId && this.students().length) {
      this.collectForm.studentId = this.students()[0].id;
    }
    this.loadStudentPendingDemands();
    this.showCollectModal.set(true);
  }

  loadStudentPendingDemands() {
    const sid = this.collectForm.studentId;
    if (!sid) { this.collectLines.set([]); return; }
    this.http.get<any[]>(`${environment.apiBaseUrl}/fee/demands?studentId=${sid}`).subscribe(list => {
      this.collectLines.set(
        list.filter(d => d.balanceAmount > 0).map(d => ({
          studentDemandId: d.id,
          feeHeadId: d.feeHeadId,
          termLabel: d.termLabel,
          balance: d.balanceAmount,
          amount: d.balanceAmount,
          selected: true
        }))
      );
    });
  }

  submitCollect() {
    const lines = this.collectLines()
      .filter(l => l.selected && Number(l.amount) > 0)
      .map(l => ({ studentDemandId: l.studentDemandId, amount: Number(l.amount) }));
    this.http.post<any>(`${environment.apiBaseUrl}/fee/receipts`, { ...this.collectForm, lines }).subscribe({
      next: r => {
        this.toast.success(`Receipt ${r.receiptNo} issued.`);
        this.showCollectModal.set(false);
        this.loadDemands();
        this.loadReceipts();
      },
      error: err => this.toast.error(err?.error?.title || 'Failed to collect fee.')
    });
  }

  submitCancel() {
    const r = this.cancelTarget();
    if (!r) return;
    this.http.post(`${environment.apiBaseUrl}/fee/receipts/${r.id}/cancel`, { reason: this.cancelReason }).subscribe({
      next: () => {
        this.toast.info(`Receipt ${r.receiptNo} cancelled.`);
        this.cancelTarget.set(null);
        this.loadDemands();
        this.loadReceipts();
      },
      error: err => this.toast.error(err?.error?.title || 'Failed to cancel receipt.')
    });
  }
}
