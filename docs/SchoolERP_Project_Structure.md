# School / College ERP: Project Structure and Build Plan

**Stack:** ASP.NET Core Web API (.NET 10 LTS), Angular 22, Microsoft SQL Server, EF Core 10
**Reference product:** https://bloombyte.io/ (used for the module list only; use your own name, branding, screens and text)
**Working name:** `SchoolERP`

> The module list follows the reference site. Tables, APIs, folder layout and build order are a proposed design, not BloomByte's implementation.

---

## 1. Architecture decisions

| Area | Choice | Reason |
|---|---|---|
| Style | Modular monolith with Clean Architecture | One deployment, clear module boundaries |
| Tenancy | Shared database, `TenantId` on each business table, `CampusId` where needed | Supports many institutions and multi-campus |
| DB layout | One MSSQL database, one schema per module | `fee.Receipt`, `exam.Mark` |
| Auth | ASP.NET Core Identity, JWT and rotating refresh token | Works for web and mobile |
| Authorization | Permission-based policies, e.g. `Fees.Receipt.Create` | Roles differ between institutions |
| Data access | EF Core for writes, Dapper or views for heavy reports | |
| Validation | FluentValidation | |
| Background jobs | Hangfire (SQL Server storage) | SMS, email, late fines, payroll |
| Logging | Serilog | |
| UI | Angular standalone components, signals, lazy routes, Angular Material | |
| Files | `IFileStorage` interface: local first, Azure Blob later | |
| PDF | QuestPDF (check its licence terms before commercial use) | Receipts, hall tickets, payslips |

**School vs college:** model it once. `Program` = Class 1–12 or B.Tech/BCA. `Term` = academic year term or semester. `Section` = division. Use a tenant setting `InstitutionType` to change labels and enable COE/CGPA.

---

## 2. Roles

Super Admin (platform), Institution Admin, Management/Principal, Admission Counsellor, Office Staff, Accountant, Faculty, HOD, COE Staff, HR, Librarian, Hostel Warden, Transport Manager, Store Keeper, Student, Parent.

---

## 3. Solution structure

```
school-erp/
├── backend/
│   ├── SchoolERP.slnx
│   ├── src/
│   │   ├── SchoolERP.Api/
│   │   │   ├── Controllers/v1/<Module>/
│   │   │   ├── Middleware/          # exception, tenant, audit
│   │   │   ├── Authorization/       # permission policies
│   │   │   └── Program.cs
│   │   ├── SchoolERP.Application/
│   │   │   ├── Common/              # interfaces, Result, paging
│   │   │   └── Modules/<Module>/
│   │   │       ├── Dtos/
│   │   │       ├── Services/
│   │   │       └── Validators/
│   │   ├── SchoolERP.Domain/
│   │   │   ├── Common/              # BaseEntity
│   │   │   └── Modules/<Module>/    # entities, enums, rules
│   │   └── SchoolERP.Infrastructure/
│   │       ├── Persistence/         # AppDbContext, Configurations, Migrations
│   │       ├── Identity/
│   │       ├── Jobs/
│   │       ├── Messaging/           # SMS, email, push
│   │       ├── Payments/
│   │       └── Storage/
│   └── tests/
│       ├── SchoolERP.UnitTests/
│       └── SchoolERP.IntegrationTests/
├── frontend/schoolerp-web/src/app/
│   ├── core/            # auth, interceptors, guards, layout
│   ├── shared/          # table, form fields, dialogs, pipes
│   └── features/
│       ├── auth/  dashboard/  settings/  crm/  admission/
│       ├── students/  fees/  academics/  timetable/  attendance/
│       ├── exams/  coe/  lms/  library/  hr/  payroll/
│       ├── hostel/  transport/  inventory/  finance/
│       └── communication/  reports/  portal/
├── database/            # seed and report SQL scripts
├── docs/
└── docker-compose.yml
```

**Project references:** Api → Application, Infrastructure. Infrastructure → Application. Application → Domain. Domain depends on nothing.

**One Angular feature:**
```
features/students/
├── students.routes.ts
├── data/        # students-api.ts, student.model.ts
├── pages/       # student-list/, student-form/, student-profile/
└── components/
```

---

## 4. Setup commands

```bash
mkdir -p school-erp/backend && cd school-erp/backend
dotnet new sln -n SchoolERP
dotnet new webapi -n SchoolERP.Api -o src/SchoolERP.Api --use-controllers -f net10.0
for p in Application Domain Infrastructure; do
  dotnet new classlib -n SchoolERP.$p -o src/SchoolERP.$p -f net10.0
done
dotnet new xunit -n SchoolERP.UnitTests -o tests/SchoolERP.UnitTests
dotnet new xunit -n SchoolERP.IntegrationTests -o tests/SchoolERP.IntegrationTests
dotnet sln add src/*/*.csproj tests/*/*.csproj

dotnet add src/SchoolERP.Api reference src/SchoolERP.Application src/SchoolERP.Infrastructure
dotnet add src/SchoolERP.Infrastructure reference src/SchoolERP.Application
dotnet add src/SchoolERP.Application reference src/SchoolERP.Domain

dotnet add src/SchoolERP.Infrastructure package Microsoft.EntityFrameworkCore.SqlServer
dotnet add src/SchoolERP.Infrastructure package Microsoft.AspNetCore.Identity.EntityFrameworkCore
dotnet add src/SchoolERP.Application package Microsoft.EntityFrameworkCore
dotnet add src/SchoolERP.Application package FluentValidation
dotnet add src/SchoolERP.Api package Microsoft.EntityFrameworkCore.Design
dotnet add src/SchoolERP.Api package Microsoft.AspNetCore.Authentication.JwtBearer
dotnet add src/SchoolERP.Api package Serilog.AspNetCore

cd .. && mkdir frontend && cd frontend
npx @angular/cli@22 new schoolerp-web --routing --style=scss
cd schoolerp-web && npx ng add @angular/material
```

Migrations (run from `backend/`):
```bash
dotnet ef migrations add InitialCore -p src/SchoolERP.Infrastructure -s src/SchoolERP.Api -o Persistence/Migrations
dotnet ef database update -p src/SchoolERP.Infrastructure -s src/SchoolERP.Api
```

---

## 5. Database foundation

### 5.1 Common columns (every business table)

`Id`, `TenantId`, `CampusId` (where relevant), `CreatedAt`, `CreatedBy`, `ModifiedAt`, `ModifiedBy`, `IsDeleted`, `RowVersion`

```csharp
public abstract class BaseEntity
{
    public long Id { get; set; }
    public int TenantId { get; set; }
    public DateTime CreatedAt { get; set; }
    public long? CreatedBy { get; set; }
    public DateTime? ModifiedAt { get; set; }
    public long? ModifiedBy { get; set; }
    public bool IsDeleted { get; set; }
    public byte[] RowVersion { get; set; } = [];
}
```

Tenant and soft-delete filters in `AppDbContext` (EF Core 10 named filters):

```csharp
private int CurrentTenantId => _tenant.TenantId;

private void ApplyFilters<T>(ModelBuilder b) where T : BaseEntity
{
    b.Entity<T>()
     .HasQueryFilter("Tenant", e => e.TenantId == CurrentTenantId)
     .HasQueryFilter("SoftDelete", e => !e.IsDeleted);
    b.Entity<T>().Property(e => e.RowVersion).IsRowVersion();
}
```
Call `ApplyFilters<T>` for each entity derived from `BaseEntity`. Also set `TenantId` in `SaveChanges`, and take it from the token, never from the request body. Dapper queries skip these filters, so add `TenantId` to their `WHERE` clause.

### 5.2 Starter script (core tables)

Use this to understand the design. Once you adopt EF migrations, create tables through migrations, not by running this too.

```sql
CREATE DATABASE SchoolERP;
GO
USE SchoolERP;
GO
CREATE SCHEMA core;
GO
CREATE SCHEMA sis;
GO

CREATE TABLE core.Tenant (
    Id INT IDENTITY PRIMARY KEY,
    Name NVARCHAR(200) NOT NULL,
    Code VARCHAR(30) NOT NULL UNIQUE,
    InstitutionType TINYINT NOT NULL,          -- 1 School, 2 College, 3 University
    IsActive BIT NOT NULL DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);

CREATE TABLE core.Campus (
    Id INT IDENTITY PRIMARY KEY,
    TenantId INT NOT NULL REFERENCES core.Tenant(Id),
    Name NVARCHAR(200) NOT NULL,
    Code VARCHAR(30) NOT NULL,
    CONSTRAINT UQ_Campus UNIQUE (TenantId, Code)
);

CREATE TABLE core.AcademicYear (
    Id INT IDENTITY PRIMARY KEY,
    TenantId INT NOT NULL REFERENCES core.Tenant(Id),
    Name VARCHAR(20) NOT NULL,                 -- 2027-28
    StartDate DATE NOT NULL,
    EndDate DATE NOT NULL,
    IsCurrent BIT NOT NULL DEFAULT 0,
    CONSTRAINT UQ_AcademicYear UNIQUE (TenantId, Name),
    CONSTRAINT CK_AcademicYear CHECK (EndDate > StartDate)
);

CREATE TABLE sis.Student (
    Id BIGINT IDENTITY PRIMARY KEY,
    TenantId INT NOT NULL REFERENCES core.Tenant(Id),
    CampusId INT NOT NULL REFERENCES core.Campus(Id),
    AdmissionNo VARCHAR(30) NOT NULL,
    FirstName NVARCHAR(100) NOT NULL,
    LastName NVARCHAR(100) NULL,
    DateOfBirth DATE NOT NULL,
    Gender TINYINT NULL,
    Mobile VARCHAR(15) NULL,
    Email NVARCHAR(256) NULL,
    Status TINYINT NOT NULL DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CreatedBy BIGINT NULL,
    ModifiedAt DATETIME2 NULL,
    ModifiedBy BIGINT NULL,
    IsDeleted BIT NOT NULL DEFAULT 0,
    RowVersion ROWVERSION,
    CONSTRAINT UQ_Student UNIQUE (TenantId, AdmissionNo)
);
CREATE INDEX IX_Student_Campus ON sis.Student (TenantId, CampusId, Status) WHERE IsDeleted = 0;
```

---

## 6. Build plan: phase by phase, module by module

Follow the same steps for **every module**:

1. Write the rules and screen list
2. Create entities and EF configurations (schema, keys, indexes)
3. Add and review the migration, then update the database
4. Add DTOs, validators and services
5. Add controllers and permissions
6. Add the Angular API service, routes and pages
7. Add tests (rules, permissions, tenant isolation)
8. Seed sample data and demo the full flow

### Phase 0: Foundation

**M00 Platform setup**
- Solution and Angular app, `appsettings` per environment, user secrets
- Global exception handler (ProblemDetails), Serilog, OpenAPI, CORS, health check
- Paging, sorting and filtering helpers; audit interceptor
- Angular shell: layout, side menu, auth interceptor, route guards, shared data table
- **Done when:** Angular calls the health API and migrations run on a clean database

**M01 Identity and access (`core`)**
- Tables: `User`, `Role`, `Permission`, `RolePermission`, `UserRole`, `UserCampus`, `RefreshToken`, `AuditLog`
- APIs: `POST /api/v1/auth/login`, `/refresh`, `/logout`, `/forgot-password`; CRUD `/users`, `/roles`
- Screens: login, users, roles and permission matrix
- **Done when:** menu and APIs both respect permissions, and tenant A cannot read tenant B

**M02 Institution masters (`core`)**
- Tables: `Tenant`, `Campus`, `AcademicYear`, `Department`, `Program`, `Term`, `Section`, `Subject`, `NumberSequence`, `Setting`
- APIs: CRUD for each; `/academic-years/{id}/set-current`
- Screens: institution profile, masters, numbering formats, logo

### Phase 1: MVP (matches the reference site's entry plan)

**M03 Admission and enquiry CRM (`adm`)**
- Tables: `LeadSource`, `Enquiry`, `FollowUp`, `Application`, `ApplicationDocument`, `Admission`
- APIs: `/enquiries`, `/enquiries/{id}/assign`, `/follow-ups`, `/applications/{id}/approve`, `/applications/{id}/admit`
- Screens: lead pipeline, follow-up list, application form, approval
- Flow: Enquiry → Follow-up → Application → Verification → Admission → Student
- Build basic admission first; add CRM automation and campaigns later

**M04 Student information (`sis`)**
- Tables: `Student`, `Guardian`, `StudentGuardian`, `Enrollment`, `StudentDocument`, `StudentStatusHistory`
- APIs: `/students`, `/students/{id}/guardians`, `/students/promote`, `/students/import`
- Screens: list, profile with tabs, bulk import, promotion

**M05 Fee management (`fee`)**
- Tables: `FeeHead`, `FeeStructure`, `FeeStructureLine`, `StudentDemand`, `Concession`, `Receipt`, `ReceiptLine`, `PaymentTransaction`, `Refund`, `FineRule`, `MiscReceipt`
- APIs: `/fee/structures`, `/fee/demands/generate`, `/fee/receipts`, `/fee/concessions/{id}/approve`, `/fee/refunds`, `/fee/payments/webhook`
- Screens: structure setup, collection counter, dues, approvals, day book, reconciliation
- Rules:
  - Money is `decimal(18,2)`
  - Concessions, fee changes and refunds need approval
  - Never edit or delete a receipt; cancel it with a reason or post a reversal
  - Receipt numbers are generated inside a transaction
  - Payment webhooks verify the signature and are idempotent
  - Modes: cash, card, net banking, UPI

**M06 Student attendance (`att`)**
- Tables: `AttendanceSession`, `StudentAttendance`, `Holiday`, `StudentLeave`
- APIs: `/attendance/sessions`, `/attendance/sessions/{id}/mark`, `/attendance/reports/shortage`
- Screens: quick marking by section, monthly register, shortage report

**M07 Timetable (`tt`)**
- Tables: `WorkingDayPattern`, `Period`, `TimetableEntry`, `Substitution`, `SyllabusPlan`, `TopicCompletion`
- APIs: `/timetable`, `/timetable/validate-clash`, `/timetable/completion`
- Screens: weekly grid, faculty view, completion tracking
- Rule: no clash of faculty, room or section

**M08 Communication (`comm`)**
- Tables: `Template`, `Circular`, `MessageQueue`, `MessageLog`, `DeviceToken`
- APIs: `/circulars`, `/messages/send`, `/templates`
- Screens: compose, templates, delivery log
- Note: SMS in India needs DLT-registered sender IDs and templates

**M09 Dashboards and basic reports (`rpt`)**
- APIs: `/dashboard/admin`, `/reports/fee-collection`, `/reports/dues`, `/reports/strength`
- Screens: role-based dashboard, export to Excel and PDF

### Phase 2: Academics and people

**M10 Exams and results (`exam`)**
- Tables: `ExamType`, `Exam`, `ExamSchedule`, `ExamRegistration`, `GradeScale`, `InternalMark`, `Mark`, `Result`
- APIs: `/exams`, `/exams/{id}/schedule`, `/marks/bulk`, `/results/{examId}/publish`
- Screens: exam setup, mark entry grid, report card
- Rule: lock marks after publishing; audit each change

**M11 Controller of Examination (`coe`, colleges)**
- Tables: `HallTicket`, `SeatingPlan`, `ExamAttendance`, `DummyNumber`, `RevaluationRequest`, `RevaluationMark`, `Cgpa`
- APIs: `/coe/hall-tickets/generate`, `/coe/dummy-numbers/generate`, `/coe/revaluations`, `/coe/cgpa/calculate`
- Screens: hall tickets, seating, dummy stickers, revaluation, CGPA and class

**M12 HR and staff (`hr`)**
- Tables: `Employee`, `Designation`, `EmployeeDocument`, `FacultySubject`, `Promotion`, `Increment`
- APIs: `/employees`, `/employees/{id}/promotion`
- Screens: staff profile, subject allocation, promotion and increment

**M13 Staff attendance and leave (`hr`)**
- Tables: `Shift`, `DutyRoster`, `BiometricLog`, `DailyAttendance`, `LeaveType`, `LeaveBalance`, `LeaveRequest`, `CompOff`, `Permission`, `ApprovalStep`
- APIs: `/roster`, `/biometric/import`, `/leave-requests`, `/comp-off`, `/permissions`
- Jobs: process punches, accrue leave
- Start with CSV import, then add device integration

**M14 Payroll (`pay`)**
- Tables: `SalaryComponent`, `SalaryStructure`, `PayRun`, `PaySlip`, `PaySlipLine`, `Loan`
- APIs: `/payroll/runs`, `/payroll/runs/{id}/process`, `/approve`, `/lock`
- Screens: salary setup, pay run, payslips, bank statement
- Rules: locked pay runs are read-only; PF, ESI, PT and TDS are configurable, not hard-coded

### Phase 3: Learning and campus

**M15 LMS (`lms`)**
- Tables: `Course`, `Chapter`, `Topic`, `Material`, `Assignment`, `Submission`, `Quiz`, `Question`, `QuizAttempt`, `Progress`
- APIs: `/courses`, `/assignments/{id}/submissions`, `/quizzes/{id}/attempts`

**M16 Library (`lib`)**
- Tables: `Book`, `BookCopy`, `Member`, `Issue`, `Fine`, `Supplier`, `JournalOrder`
- APIs: `/books`, `/issues`, `/issues/{id}/return`

**M17 Hostel (`hst`)**
- Tables: `Building`, `Room`, `Bed`, `Allocation`, `Transfer`, `HostelAttendance`
- APIs: `/hostel/allocations`, `/transfer`, `/vacate`

**M18 Transport (`trn`)**
- Tables: `Vehicle`, `Driver`, `Route`, `Stop`, `RouteSchedule`, `StudentTransport`
- APIs: `/transport/routes`, `/registrations`
- Live GPS tracking comes later (SignalR and a GPS device feed)

**M19 Documents and certificates (`doc`)**
- Tables: `DocumentTemplate`, `GeneratedDocument`
- Features: bonafide, transfer certificate, ID card, document vault

### Phase 4: Enterprise

**M20 Inventory, procurement and assets (`inv`)**
- Tables: `Item`, `Vendor`, `Quotation`, `PurchaseOrder`, `GoodsReceipt`, `StockLedger`, `Issue`, `Asset`, `WorkOrder`, `AmcContract`, `VendorPayment`
- Flow: Request → Quotation → PO → Receipt → Stock → Payment

**M21 Finance and vouchers (`fin`)**
- Tables: `LedgerGroup`, `Ledger`, `Voucher`, `VoucherLine`, `VoucherApproval`, `Payment`
- Rule: total debit equals total credit; posted vouchers are reversed, not edited

**M22 Feedback and grievance (`fbk`)**
- Tables: `FeedbackForm`, `FeedbackQuestion`, `FeedbackAssignment`, `FeedbackResponse`, `Grievance`, `GrievanceAction`

**M23 Placement and alumni (`plc`)**
- Tables: `Company`, `Drive`, `DriveApplication`, `Offer`, `Alumni`, `JobPost`

**M24 Skill and progress tracking (`lms`)**
- Tables: `Goal`, `LearningPlan`, `Skill`, `SkillAssessment`, `TeacherFeedback`

**M25 Platform extras**
- Multi-campus consolidated reports, custom report builder, public API with API keys, AI learning assistant

### Phase 5: Mobile apps

| App | Main features |
|---|---|
| Student/Parent | Attendance, homework, LMS, results, fee payment, circulars, bus, digital ID |
| Staff | Mark attendance, enter marks, timetable, leave, circulars |
| Management | Admissions, collections, attendance, payroll dashboards, enquiries |

Start with a responsive Angular web portal (PWA). Move to Ionic with Angular if you need app store apps.

---

## 7. API conventions

- Base route `/api/v1/{module}/{resource}`
- `GET ?page=1&pageSize=20&search=&sort=` returns `{ items, total, page, pageSize }`
- Errors use ProblemDetails; concurrency conflicts return `409`
- Never return EF entities; return DTOs
- Every endpoint has a permission except login and public webhooks

## 8. Security and data protection

- Much of the data belongs to children: plan parental consent, access logs and retention for India's DPDP Act
- Do not store full Aadhaar numbers unless legally required; mask what you show
- Never store card details; let the payment gateway handle them
- Check record ownership: a parent sees only their own children
- Rate-limit login and public enquiry forms; validate uploads by type and size
- Keep secrets out of Git; schedule backups and test a restore

## 9. First milestone checklist

- [ ] Run the setup commands (section 4)
- [ ] `BaseEntity`, `AppDbContext`, tenant filter, audit
- [ ] Login, refresh token, roles, permissions
- [ ] Angular layout, guard, interceptor, data table
- [ ] Masters: campus, academic year, program, section, subject
- [ ] Admit one student
- [ ] Generate that student's fee demand and collect a receipt
- [ ] Mark attendance and see it on the dashboard
- [ ] Test that a second tenant cannot see any of it

**Advice:** finish Phase 0 and Phase 1 as a usable product and try it with one school before starting Phase 2.
