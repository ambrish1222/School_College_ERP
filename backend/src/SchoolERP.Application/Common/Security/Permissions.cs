namespace SchoolERP.Application.Common.Security;

/// <summary>
/// Permission constants matching the SchoolERP modular monolith design.
/// </summary>
public static class Permissions
{
    public const string SuperAdminTenantsManage = "SuperAdmin.Tenants.Manage";

    public const string UsersView = "Core.Users.View";
    public const string UsersManage = "Core.Users.Manage";
    public const string RolesManage = "Core.Roles.Manage";
    public const string MastersView = "Core.Masters.View";
    public const string MastersManage = "Core.Masters.Manage";

    public const string AdmissionsView = "Admission.View";
    public const string AdmissionsManage = "Admission.Manage";
    public const string AdmissionsApprove = "Admission.Approve";

    public const string StudentsView = "Students.View";
    public const string StudentsManage = "Students.Manage";

    public const string FeesView = "Fees.View";
    public const string FeesSetup = "Fees.Setup";
    public const string FeesReceiptCreate = "Fees.Receipt.Create";
    public const string FeesReceiptCancel = "Fees.Receipt.Cancel";
    public const string FeesConcessionApprove = "Fees.Concession.Approve";

    public const string AttendanceView = "Attendance.View";
    public const string AttendanceMark = "Attendance.Mark";

    public const string TimetableView = "Timetable.View";
    public const string TimetableManage = "Timetable.Manage";

    public const string CommunicationView = "Communication.View";
    public const string CommunicationSend = "Communication.Send";

    public const string DashboardView = "Dashboard.View";
    public const string ReportsView = "Reports.View";

    public static readonly (string Code, string Module, string Description)[] All =
    [
        (SuperAdminTenantsManage, "SuperAdmin", "Manage platform tenants and subscriptions"),
        (UsersView, "Core", "View institution users"),
        (UsersManage, "Core", "Create, edit and disable users"),
        (RolesManage, "Core", "Manage roles and permission assignments"),
        (MastersView, "Core", "View campuses, academic years, programs, sections and subjects"),
        (MastersManage, "Core", "Create and edit institution masters"),
        (AdmissionsView, "Admission", "View enquiries and applications"),
        (AdmissionsManage, "Admission", "Create and update enquiries and applications"),
        (AdmissionsApprove, "Admission", "Approve applications and admit students"),
        (StudentsView, "Students", "View student directory and profiles"),
        (StudentsManage, "Students", "Create, update and promote students"),
        (FeesView, "Fees", "View fee structures, demands and receipts"),
        (FeesSetup, "Fees", "Manage fee heads, structures and generate demands"),
        (FeesReceiptCreate, "Fees", "Collect fees and issue receipts"),
        (FeesReceiptCancel, "Fees", "Cancel issued receipts with reason"),
        (FeesConcessionApprove, "Fees", "Approve or reject student fee concessions"),
        (AttendanceView, "Attendance", "View attendance registers and reports"),
        (AttendanceMark, "Attendance", "Mark student attendance"),
        (TimetableView, "Timetable", "View class and faculty timetables"),
        (TimetableManage, "Timetable", "Manage periods and timetable entries"),
        (CommunicationView, "Communication", "View circulars and message logs"),
        (CommunicationSend, "Communication", "Publish circulars and send messages"),
        (DashboardView, "Dashboard", "View role-based ERP dashboard"),
        (ReportsView, "Reports", "View and export operational reports"),
    ];
}
