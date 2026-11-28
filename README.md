# Zar's ERP — ZarsTech

Desktop-first, server-and-mobile-ready ERP built with **.NET 10 Web API**, **SQLite (EF Core)**, **React + TypeScript**, and **Electron** featuring an Apple-minimal macOS aesthetic.

## Modules Included
1. **Dashboard** — Expected revenue, payments received, open tasks, goals rings, cashflow chart, pipeline by stage, due this week, and live activity feed.
2. **Projects & Tasks** — Overview cards, drag-and-drop **Kanban Board**, sortable **List View**, interactive **Milestones Gantt timeline**, **Team** progress view with **On-Behalf-Of** progress logging, checklists, and full slide-over Task Inspector.
3. **Lead Management (CRM)** — Clickable KPI summary cards for all stages (*New lead, Contacted, Quotation shared, Near closing, Closed won, Installation done, Payment received, Support, Lost*), drag-and-drop **Kanban Board**, **List View**, and a full **Stage Manager** (add, rename, reorder, recolor, set win probability).
4. **Finance** — Auto-linked Expected Revenue (weighted from Lead Management), Closings Booked, Installations Done, Payments Received & Receivables ledger, Categorized Expenses, and Marketing Budget vs. Spendings (with Cost Per Lead).
5. **Quotations** — Itemized Quotation builder with live ZarsTech branded paper preview, Print/Export PDF, Duplicate, Convert to Proposal, and automatic Lead stage updates on Sent/Accepted.
6. **Proposals** — Structured Proposal editor linked to Leads and Quotations with live ZarsTech branded paper preview and Print/Export PDF.
7. **Project Goals** — Activity rings & full table tracking Target, Achieved, and Remaining (auto-synced from Revenue, Closings, Installations, and Tasks, plus manual goals).

## Quick Launch (Desktop App)
Run from PowerShell:
```powershell
cd "D:\zarstech\Zar's ERP"
.\Start-ZarsERP.ps1
```
Or launch the Electron app directly (auto-starts the local `.NET 10` backend):
```powershell
cd "D:\zarstech\Zar's ERP\desktop\zars-erp-electron"
npm start
```

## Scaling to Server + Mobile Apps Later
- **Server Deployment**: Deploy `backend/ZarsErp.Api` to Windows/Linux/Cloud (it automatically serves both the React UI from `wwwroot/` and the REST API + Swagger docs at `/swagger`).
- **Database Upgrade**: Swap `UseSqlite` to `UseNpgsql` (PostgreSQL) or `UseSqlServer` in `backend/ZarsErp.Api/Program.cs` and update `ConnectionStrings:DefaultConnection` in `appsettings.json`.
- **Desktop & Mobile Clients**: Open **Settings** (gear icon in the sidebar footer) and point **API Server URL** from `http://localhost:5270` to your server URL (e.g., `https://erp.zarstech.com`). Future Flutter / React Native mobile apps consume the exact same `/api/*` endpoints.
