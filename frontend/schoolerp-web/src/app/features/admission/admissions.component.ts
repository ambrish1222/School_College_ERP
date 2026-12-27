import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-admissions',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="page-header">
      <div>
        <h1>Admissions &amp; Enquiry CRM</h1>
        <p>Pipeline: Enquiry &rarr; Follow-up &rarr; Application &rarr; Approval &rarr; Admit Student.</p>
      </div>
    </div>

    <div class="card" style="margin-bottom: 18px;">
      <h3 style="margin-top:0">New Enquiry</h3>
      <form class="grid-4" (ngSubmit)="createEnquiry()">
        <input class="input" [(ngModel)]="form.studentName" name="studentName" placeholder="Student Name" required />
        <input class="input" [(ngModel)]="form.guardianName" name="guardianName" placeholder="Guardian Name" required />
        <input class="input" [(ngModel)]="form.phone" name="phone" placeholder="Mobile Number" required />
        <button class="btn btn-primary" type="submit">Add Enquiry</button>
      </form>
    </div>

    <div class="card">
      <h3 style="margin-top:0">Enquiries</h3>
      <table class="table">
        <thead><tr><th>Enquiry No</th><th>Student</th><th>Guardian</th><th>Phone</th><th>Status</th></tr></thead>
        <tbody>
          @for (e of enquiries(); track e.id) {
            <tr>
              <td><strong>{{ e.enquiryNo }}</strong></td>
              <td>{{ e.studentName }}</td>
              <td>{{ e.guardianName }}</td>
              <td>{{ e.phone }}</td>
              <td><span class="badge">{{ e.status }}</span></td>
            </tr>
          } @empty {
            <tr><td colspan="5" style="color:var(--muted)">No enquiries yet.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `
})
export class AdmissionsComponent {
  private readonly http = inject(HttpClient);
  readonly enquiries = signal<any[]>([]);
  form = { campusId: 1, academicYearId: 1, studentName: '', guardianName: '', phone: '' };

  constructor() { this.load(); }

  load() {
    this.http.get<any>(`${environment.apiBaseUrl}/admission/enquiries`).subscribe({
      next: res => this.enquiries.set(res.items ?? []),
      error: () => this.enquiries.set([])
    });
  }

  createEnquiry() {
    this.http.post(`${environment.apiBaseUrl}/admission/enquiries`, this.form).subscribe(() => {
      this.form = { ...this.form, studentName: '', guardianName: '', phone: '' };
      this.load();
    });
  }
}
