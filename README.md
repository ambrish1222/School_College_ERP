# SchoolERP — Getting Started

This project implements **Phase 0 (Foundation)** and **Phase 1 (MVP)** from [SchoolERP_Project_Structure.md](docs/SchoolERP_Project_Structure.md), with multi-tenancy, authentication, RBAC permissions, and Super Admin controls inspired by `LedgerStock_`.

## Architecture

- **Backend (`backend/`)**: ASP.NET Core Web API (.NET 10), Clean Architecture (`Domain`, `Application`, `Infrastructure`, `Api`, `UnitTests`), EF Core 10 with SQL Server, named query filters (`Tenant`, `SoftDelete`), JWT + rotating refresh tokens, permission-based authorization policies, Serilog, Swagger/OpenAPI.
- **Database (`database/`)**: Reference SQL Server scripts organized by module schema (`core`, `adm`, `sis`, `fee`, `att`, `tt`, `comm`).
- **Frontend (`frontend/schoolerp-web/`)**: Angular standalone components, signals, lazy routes, auth interceptor, route guard, permission-aware sidebar, and Phase 1 MVP screens.

## Default Seeded Accounts (when `AutoSeedDatabase: true`)

| Role | Email | Password |
|---|---|---|
| Platform Super Admin | `superadmin@schoolerp.local` | `Admin@123` |
| Institution Admin (Demo School) | `admin@greenfieldschool.edu` | `Admin@123` |

## Run Backend

```bash
cd backend
dotnet build SchoolERP.slnx
dotnet test SchoolERP.slnx
dotnet run --project src/SchoolERP.Api
```

## Run Frontend

```bash
cd frontend/schoolerp-web
npm install
npm start
```
