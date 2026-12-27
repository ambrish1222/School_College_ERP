import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-masters',
  standalone: true,
  template: `
    <div class="page-header">
      <div>
        <h1>Institution Masters</h1>
        <p>Campuses, academic years, programs/classes, sections, and subjects.</p>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <h3 style="margin-top:0">Campuses</h3>
        <table class="table">
          <thead><tr><th>Code</th><th>Name</th><th>Phone</th></tr></thead>
          <tbody>
            @for (c of campuses(); track c.id) {
              <tr><td>{{ c.code }}</td><td>{{ c.name }}</td><td>{{ c.phone || '-' }}</td></tr>
            } @empty { <tr><td colspan="3" style="color:var(--muted)">No campuses.</td></tr> }
          </tbody>
        </table>
      </div>
      <div class="card">
        <h3 style="margin-top:0">Academic Years</h3>
        <table class="table">
          <thead><tr><th>Name</th><th>Start</th><th>End</th><th>Current</th></tr></thead>
          <tbody>
            @for (ay of academicYears(); track ay.id) {
              <tr>
                <td>{{ ay.name }}</td><td>{{ ay.startDate }}</td><td>{{ ay.endDate }}</td>
                <td>@if (ay.isCurrent) { <span class="badge badge-success">Current</span> }</td>
              </tr>
            } @empty { <tr><td colspan="4" style="color:var(--muted)">No academic years.</td></tr> }
          </tbody>
        </table>
      </div>
      <div class="card">
        <h3 style="margin-top:0">Programs / Classes</h3>
        <table class="table">
          <thead><tr><th>Code</th><th>Name</th></tr></thead>
          <tbody>
            @for (p of programs(); track p.id) {
              <tr><td>{{ p.code }}</td><td>{{ p.name }}</td></tr>
            } @empty { <tr><td colspan="2" style="color:var(--muted)">No programs.</td></tr> }
          </tbody>
        </table>
      </div>
      <div class="card">
        <h3 style="margin-top:0">Subjects</h3>
        <table class="table">
          <thead><tr><th>Code</th><th>Name</th></tr></thead>
          <tbody>
            @for (s of subjects(); track s.id) {
              <tr><td>{{ s.code }}</td><td>{{ s.name }}</td></tr>
            } @empty { <tr><td colspan="2" style="color:var(--muted)">No subjects.</td></tr> }
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class MastersComponent {
  private readonly http = inject(HttpClient);
  readonly campuses = signal<any[]>([]);
  readonly academicYears = signal<any[]>([]);
  readonly programs = signal<any[]>([]);
  readonly subjects = signal<any[]>([]);

  constructor() {
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/campuses`).subscribe({ next: v => this.campuses.set(v) });
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/academic-years`).subscribe({ next: v => this.academicYears.set(v) });
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/programs`).subscribe({ next: v => this.programs.set(v) });
    this.http.get<any[]>(`${environment.apiBaseUrl}/masters/subjects`).subscribe({ next: v => this.subjects.set(v) });
  }
}
