using Microsoft.EntityFrameworkCore;
using ZarsErp.Api.Models;
using ZarsErp.Api.Services;

namespace ZarsErp.Api.Data;

public static class DbSeeder
{
    public static async Task EnsureAuthSchemaAsync(ZarsErpDbContext db)
    {
        // Safely upgrade existing SQLite databases created before Users & Auth were added
        var conn = db.Database.GetDbConnection();
        await conn.OpenAsync();
        try
        {
            var cols = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            using (var cmd = conn.CreateCommand())
            {
                cmd.CommandText = "PRAGMA table_info('TeamMembers');";
                using var reader = await cmd.ExecuteReaderAsync();
                while (await reader.ReadAsync())
                    cols.Add(reader.GetString(1));
            }

            async Task ExecAsync(string sql)
            {
                using var c = conn.CreateCommand();
                c.CommandText = sql;
                await c.ExecuteNonQueryAsync();
            }

            if (cols.Count > 0)
            {
                if (!cols.Contains("Username")) await ExecAsync("ALTER TABLE TeamMembers ADD COLUMN Username TEXT NOT NULL DEFAULT '';");
                if (!cols.Contains("PasswordHash")) await ExecAsync("ALTER TABLE TeamMembers ADD COLUMN PasswordHash TEXT NOT NULL DEFAULT '';");
                if (!cols.Contains("SystemRole")) await ExecAsync("ALTER TABLE TeamMembers ADD COLUMN SystemRole TEXT NOT NULL DEFAULT 'Member';");
                if (!cols.Contains("IsActive")) await ExecAsync("ALTER TABLE TeamMembers ADD COLUMN IsActive INTEGER NOT NULL DEFAULT 1;");
                if (!cols.Contains("LastLoginAt")) await ExecAsync("ALTER TABLE TeamMembers ADD COLUMN LastLoginAt TEXT NULL;");
                if (!cols.Contains("ModuleAccess")) await ExecAsync("ALTER TABLE TeamMembers ADD COLUMN ModuleAccess TEXT NOT NULL DEFAULT '{}';");
                if (!cols.Contains("Department")) await ExecAsync("ALTER TABLE TeamMembers ADD COLUMN Department TEXT NOT NULL DEFAULT 'General';");
            }

            // Safely add Departments column to Settings
            var setCols = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            using (var cmd = conn.CreateCommand())
            {
                cmd.CommandText = "PRAGMA table_info('Settings');";
                using var reader = await cmd.ExecuteReaderAsync();
                while (await reader.ReadAsync())
                    setCols.Add(reader.GetString(1));
            }
            if (setCols.Count > 0)
            {
                if (!setCols.Contains("Departments"))
                    await ExecAsync("ALTER TABLE Settings ADD COLUMN Departments TEXT NOT NULL DEFAULT 'Management,Sales,Development,Support,Design';");
                if (!setCols.Contains("CompanyTagline"))
                    await ExecAsync("ALTER TABLE Settings ADD COLUMN CompanyTagline TEXT NOT NULL DEFAULT 'Enterprise POS, ERP & Cloud Solutions';");
                if (!setCols.Contains("CompanyPhone"))
                    await ExecAsync("ALTER TABLE Settings ADD COLUMN CompanyPhone TEXT NOT NULL DEFAULT '';");
                if (!setCols.Contains("CompanyEmail"))
                    await ExecAsync("ALTER TABLE Settings ADD COLUMN CompanyEmail TEXT NOT NULL DEFAULT 'ceo@zarstech.com';");
                if (!setCols.Contains("CompanyWebsite"))
                    await ExecAsync("ALTER TABLE Settings ADD COLUMN CompanyWebsite TEXT NOT NULL DEFAULT 'https://zarstech.com';");
                if (!setCols.Contains("CompanyTaxId"))
                    await ExecAsync("ALTER TABLE Settings ADD COLUMN CompanyTaxId TEXT NOT NULL DEFAULT '';");
                if (!setCols.Contains("CompanyLogo"))
                    await ExecAsync("ALTER TABLE Settings ADD COLUMN CompanyLogo TEXT NOT NULL DEFAULT '';");
                if (!setCols.Contains("BankDetails"))
                    await ExecAsync("ALTER TABLE Settings ADD COLUMN BankDetails TEXT NOT NULL DEFAULT '';");
                if (!setCols.Contains("DefaultQuoteTerms"))
                    await ExecAsync("ALTER TABLE Settings ADD COLUMN DefaultQuoteTerms TEXT NOT NULL DEFAULT '';");
                if (!setCols.Contains("AppLatestVersion"))
                    await ExecAsync("ALTER TABLE Settings ADD COLUMN AppLatestVersion TEXT NOT NULL DEFAULT '1.1.0';");
                if (!setCols.Contains("AppBuildNumber"))
                    await ExecAsync("ALTER TABLE Settings ADD COLUMN AppBuildNumber INTEGER NOT NULL DEFAULT 2;");
                if (!setCols.Contains("AppReleaseNotes"))
                    await ExecAsync("ALTER TABLE Settings ADD COLUMN AppReleaseNotes TEXT NOT NULL DEFAULT 'New Product Hub, Company Profile setup, Quotation Terms & Conditions, and ERP updates.';");
                if (!setCols.Contains("AppUpdateMandatory"))
                    await ExecAsync("ALTER TABLE Settings ADD COLUMN AppUpdateMandatory INTEGER NOT NULL DEFAULT 0;");
                if (!setCols.Contains("AppApkUrl"))
                    await ExecAsync("ALTER TABLE Settings ADD COLUMN AppApkUrl TEXT NOT NULL DEFAULT 'https://zarsbrain.zarstech.com/zars-brain.apk';");
            }

            // Safely add Attachment & BillingMonth columns to Payments if missing
            var payCols = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            using (var cmd = conn.CreateCommand())
            {
                cmd.CommandText = "PRAGMA table_info('Payments');";
                using var reader = await cmd.ExecuteReaderAsync();
                while (await reader.ReadAsync())
                    payCols.Add(reader.GetString(1));
            }
            if (payCols.Count > 0)
            {
                if (!payCols.Contains("AttachmentName")) await ExecAsync("ALTER TABLE Payments ADD COLUMN AttachmentName TEXT NOT NULL DEFAULT '';");
                if (!payCols.Contains("AttachmentData")) await ExecAsync("ALTER TABLE Payments ADD COLUMN AttachmentData TEXT NOT NULL DEFAULT '';");
                if (!payCols.Contains("PaymentType")) await ExecAsync("ALTER TABLE Payments ADD COLUMN PaymentType TEXT NOT NULL DEFAULT 'One-time';");
                if (!payCols.Contains("BillingCycle")) await ExecAsync("ALTER TABLE Payments ADD COLUMN BillingCycle TEXT NOT NULL DEFAULT '';");
                if (!payCols.Contains("BillingMonth")) await ExecAsync("ALTER TABLE Payments ADD COLUMN BillingMonth TEXT NOT NULL DEFAULT '';");
            }

            // Safely add Lead workflow columns (Recurring, CreatedBy, Install, SSL, Trial, Support, Dev)
            var leadCols = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            using (var cmd = conn.CreateCommand())
            {
                cmd.CommandText = "PRAGMA table_info('Leads');";
                using var reader = await cmd.ExecuteReaderAsync();
                while (await reader.ReadAsync())
                    leadCols.Add(reader.GetString(1));
            }
            if (leadCols.Count > 0)
            {
                if (!leadCols.Contains("RecurringValue")) await ExecAsync("ALTER TABLE Leads ADD COLUMN RecurringValue TEXT NOT NULL DEFAULT '0';");
                if (!leadCols.Contains("RecurringCycle")) await ExecAsync("ALTER TABLE Leads ADD COLUMN RecurringCycle TEXT NOT NULL DEFAULT 'Monthly';");
                if (!leadCols.Contains("CreatedById")) await ExecAsync("ALTER TABLE Leads ADD COLUMN CreatedById TEXT NOT NULL DEFAULT '';");
                if (!leadCols.Contains("InstallationDate")) await ExecAsync("ALTER TABLE Leads ADD COLUMN InstallationDate TEXT NOT NULL DEFAULT '';");
                if (!leadCols.Contains("SslAllotted")) await ExecAsync("ALTER TABLE Leads ADD COLUMN SslAllotted INTEGER NOT NULL DEFAULT 0;");
                if (!leadCols.Contains("SslDomain")) await ExecAsync("ALTER TABLE Leads ADD COLUMN SslDomain TEXT NOT NULL DEFAULT '';");
                if (!leadCols.Contains("SslExpiryDate")) await ExecAsync("ALTER TABLE Leads ADD COLUMN SslExpiryDate TEXT NOT NULL DEFAULT '';");
                if (!leadCols.Contains("TrialStartDate")) await ExecAsync("ALTER TABLE Leads ADD COLUMN TrialStartDate TEXT NOT NULL DEFAULT '';");
                if (!leadCols.Contains("TrialEndDate")) await ExecAsync("ALTER TABLE Leads ADD COLUMN TrialEndDate TEXT NOT NULL DEFAULT '';");
                if (!leadCols.Contains("SupportDate")) await ExecAsync("ALTER TABLE Leads ADD COLUMN SupportDate TEXT NOT NULL DEFAULT '';");
                if (!leadCols.Contains("SupportEndDate")) await ExecAsync("ALTER TABLE Leads ADD COLUMN SupportEndDate TEXT NOT NULL DEFAULT '';");
                if (!leadCols.Contains("SupportTimeFrom")) await ExecAsync("ALTER TABLE Leads ADD COLUMN SupportTimeFrom TEXT NOT NULL DEFAULT '';");
                if (!leadCols.Contains("SupportTimeTo")) await ExecAsync("ALTER TABLE Leads ADD COLUMN SupportTimeTo TEXT NOT NULL DEFAULT '';");
                if (!leadCols.Contains("DevDueDate")) await ExecAsync("ALTER TABLE Leads ADD COLUMN DevDueDate TEXT NOT NULL DEFAULT '';");
                if (!leadCols.Contains("DevAssignedToId")) await ExecAsync("ALTER TABLE Leads ADD COLUMN DevAssignedToId TEXT NOT NULL DEFAULT '';");
                if (!leadCols.Contains("DevRequirements")) await ExecAsync("ALTER TABLE Leads ADD COLUMN DevRequirements TEXT NOT NULL DEFAULT '';");
            }

            // Safely add LeadId & ClientName to Tasks
            var taskCols = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            using (var cmd = conn.CreateCommand())
            {
                cmd.CommandText = "PRAGMA table_info('Tasks');";
                using var reader = await cmd.ExecuteReaderAsync();
                while (await reader.ReadAsync())
                    taskCols.Add(reader.GetString(1));
            }
            if (taskCols.Count > 0)
            {
                if (!taskCols.Contains("LeadId")) await ExecAsync("ALTER TABLE Tasks ADD COLUMN LeadId TEXT NOT NULL DEFAULT '';");
                if (!taskCols.Contains("ClientName")) await ExecAsync("ALTER TABLE Tasks ADD COLUMN ClientName TEXT NOT NULL DEFAULT '';");
            }

            // Safely add Unit to QuotationItems
            var qiCols = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            using (var cmd = conn.CreateCommand())
            {
                cmd.CommandText = "PRAGMA table_info('QuotationItems');";
                using var reader = await cmd.ExecuteReaderAsync();
                while (await reader.ReadAsync())
                    qiCols.Add(reader.GetString(1));
            }
            if (qiCols.Count > 0 && !qiCols.Contains("Unit"))
                await ExecAsync("ALTER TABLE QuotationItems ADD COLUMN Unit TEXT NOT NULL DEFAULT '';");

            await ExecAsync(@"
                CREATE TABLE IF NOT EXISTS UserSessions (
                    Token TEXT NOT NULL PRIMARY KEY,
                    UserId TEXT NOT NULL,
                    CreatedAt TEXT NOT NULL,
                    ExpiresAt TEXT NOT NULL
                );");

            await ExecAsync(@"
                CREATE TABLE IF NOT EXISTS Products (
                    Id TEXT NOT NULL PRIMARY KEY,
                    Name TEXT NOT NULL DEFAULT '',
                    Category TEXT NOT NULL DEFAULT 'Software',
                    Price TEXT NOT NULL DEFAULT '0',
                    Status TEXT NOT NULL DEFAULT 'Active',
                    Tagline TEXT NOT NULL DEFAULT '',
                    Description TEXT NOT NULL DEFAULT '',
                    Features TEXT NOT NULL DEFAULT '[]',
                    Images TEXT NOT NULL DEFAULT '[]',
                    VideoUrl TEXT NOT NULL DEFAULT '',
                    CreatedDate TEXT NOT NULL DEFAULT ''
                );");
        }
        finally
        {
            await conn.CloseAsync();
        }

        // Backfill default credentials & normalize usernames/emails for any existing users
        var members = await db.TeamMembers.ToListAsync();
        bool changed = false;
        foreach (var m in members)
        {
            if (string.IsNullOrWhiteSpace(m.Username))
            {
                m.Username = m.Id == "u1" ? "admin" : m.Name.Split(' ')[0].ToLowerInvariant();
                changed = true;
            }
            else
            {
                var normU = m.Username.Trim().ToLowerInvariant();
                if (m.Username != normU)
                {
                    m.Username = normU;
                    changed = true;
                }
            }

            if (m.Id == "u1" && string.IsNullOrWhiteSpace(m.Email))
            {
                m.Email = "ceo@zarstech.com";
                changed = true;
            }
            else if (m.Email != null)
            {
                var normE = m.Email.Trim().ToLowerInvariant();
                if (m.Email != normE)
                {
                    m.Email = normE;
                    changed = true;
                }
            }

            if (string.IsNullOrWhiteSpace(m.PasswordHash))
            {
                m.PasswordHash = PasswordHasher.Hash(m.Id == "u1" ? "welcome@13055." : "user123");
                changed = true;
            }
            if (m.Id == "u1" && m.SystemRole != "Admin")
            {
                m.SystemRole = "Admin";
                changed = true;
            }
            if (m.ModuleAccess == null || m.ModuleAccess.Count == 0)
            {
                m.ModuleAccess = DefaultModuleAccess(m.SystemRole);
                changed = true;
            }
        }
        if (changed) await db.SaveChangesAsync();

        // Backfill default Quotation Terms & Conditions on any empty Notes
        var emptyQuotes = await db.Quotations.Where(q => q.Notes == null || q.Notes == "").ToListAsync();
        if (emptyQuotes.Count > 0)
        {
            foreach (var eq in emptyQuotes)
                eq.Notes = ZarsErp.Api.Controllers.DocumentsController.DefaultQuoteTerms;
            await db.SaveChangesAsync();
        }

        if (!await db.Products.AnyAsync())
        {
            await SeedProductsAsync(db);
        }
    }

    public static readonly string[] AllModules =
    {
        "dashboard", "projects", "leads", "finance", "quotes", "proposals", "goals", "products", "users"
    };

    public static Dictionary<string, string> DefaultModuleAccess(string systemRole)
    {
        if (string.Equals(systemRole, "Admin", StringComparison.OrdinalIgnoreCase))
            return AllModules.ToDictionary(m => m, _ => "full");

        if (string.Equals(systemRole, "Manager", StringComparison.OrdinalIgnoreCase))
            return new Dictionary<string, string>
            {
                ["dashboard"] = "full",
                ["projects"] = "full",
                ["leads"] = "full",
                ["finance"] = "view",
                ["quotes"] = "full",
                ["proposals"] = "full",
                ["goals"] = "full",
                ["products"] = "full",
                ["users"] = "view"
            };

        return new Dictionary<string, string>
        {
            ["dashboard"] = "full",
            ["projects"] = "full",
            ["leads"] = "view",
            ["finance"] = "none",
            ["quotes"] = "none",
            ["proposals"] = "none",
            ["goals"] = "view",
            ["products"] = "view",
            ["users"] = "none"
        };
    }

    public static async Task SeedProductsAsync(ZarsErpDbContext db)
    {
        var today = DateTime.Today.ToString("yyyy-MM-dd");
        db.Products.AddRange(
            new Product
            {
                Id = "prd1",
                Name = "Zar's Restaurant POS",
                Category = "POS Software",
                Price = 85000,
                Status = "Active",
                Tagline = "Fast dine-in, takeaway & kitchen display POS built for modern restaurants",
                Description = "Complete restaurant point-of-sale with instant thermal KOT printing, table management, split bills, recipe inventory tracking, and real-time owner reports.",
                Features = new()
                {
                    "Touch-friendly dine-in, takeaway & delivery billing",
                    "Automatic KOT routing to multiple kitchen printers",
                    "Ingredient-level inventory & wastage tracking",
                    "Offline-first desktop speed with cloud mobile sync",
                    "Staff roles, shift closing & daily profit reports"
                },
                Images = new() { "/zarstech-logo.jpg" },
                VideoUrl = "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                CreatedDate = today
            },
            new Product
            {
                Id = "prd2",
                Name = "Zar's Enterprise ERP",
                Category = "ERP Suite",
                Price = 350000,
                Status = "Active",
                Tagline = "All-in-one Projects, CRM Leads, Finance, Quotations & Goals platform",
                Description = "Apple-minimal desktop & mobile ERP engineered by ZarsTech for growing teams. Manage projects, pipeline stages, payments, marketing ROI, proposals, and team goals in one place.",
                Features = new()
                {
                    "Kanban & List views for Projects, Tasks & CRM Leads",
                    "Live Expected Revenue & Receivables Finance engine",
                    "One-click Branded Quotations & Proposals PDF export",
                    "Native iPhone & Android mobile companion app",
                    "Multi-user Role-Based Access Control (Admin / Manager / Member)"
                },
                Images = new() { "/zarstech-logo.jpg" },
                VideoUrl = "",
                CreatedDate = today
            },
            new Product
            {
                Id = "prd3",
                Name = "ZarsTech Retail & Inventory Pro",
                Category = "Retail Software",
                Price = 120000,
                Status = "Active",
                Tagline = "Multi-branch barcode billing, stock transfers & supplier ledger",
                Description = "High-speed retail management software supporting barcode scanners, batch expiry alerts, customer loyalty points, and multi-warehouse stock control.",
                Features = new()
                {
                    "Instant barcode scanning & custom label printing",
                    "Multi-branch stock transfers & low-stock alerts",
                    "Supplier payables, purchase orders & GST invoicing",
                    "Customer credit limits & WhatsApp digital receipts"
                },
                Images = new() { "/zarstech-logo.jpg" },
                VideoUrl = "",
                CreatedDate = today
            }
        );
        await db.SaveChangesAsync();
    }

    public static async Task SeedAsync(ZarsErpDbContext db, bool forceReset = false)
    {
        if (forceReset)
        {
            db.UserSessions.RemoveRange(db.UserSessions);
            db.TaskSubtasks.RemoveRange(db.TaskSubtasks);
            db.TaskLogs.RemoveRange(db.TaskLogs);
            db.Tasks.RemoveRange(db.Tasks);
            db.Milestones.RemoveRange(db.Milestones);
            db.Projects.RemoveRange(db.Projects);
            db.LeadActivities.RemoveRange(db.LeadActivities);
            db.Leads.RemoveRange(db.Leads);
            db.LeadStages.RemoveRange(db.LeadStages);
            db.Payments.RemoveRange(db.Payments);
            db.Expenses.RemoveRange(db.Expenses);
            db.MarketingChannels.RemoveRange(db.MarketingChannels);
            db.QuotationItems.RemoveRange(db.QuotationItems);
            db.Quotations.RemoveRange(db.Quotations);
            db.Proposals.RemoveRange(db.Proposals);
            db.Goals.RemoveRange(db.Goals);
            db.ActivityLogs.RemoveRange(db.ActivityLogs);
            db.Products.RemoveRange(db.Products);
            db.TeamMembers.RemoveRange(db.TeamMembers);
            db.Settings.RemoveRange(db.Settings);
            await db.SaveChangesAsync();
        }

        if (await db.TeamMembers.AnyAsync())
            return;

        var today = DateTime.Today;
        string Rel(int offsetDays) => today.AddDays(offsetDays).ToString("yyyy-MM-dd");
        string Mon(int monthsAgo, int day)
        {
            var d = new DateTime(today.Year, today.Month, 1).AddMonths(-monthsAgo);
            var clampedDay = Math.Min(day, DateTime.DaysInMonth(d.Year, d.Month));
            return new DateTime(d.Year, d.Month, clampedDay).ToString("yyyy-MM-dd");
        }

        db.Settings.Add(new WorkspaceSettings
        {
            Id = 1,
            CompanyName = "ZarsTech (Pvt) Ltd",
            CompanyAddress = "Gulberg III, Lahore",
            CurrencySymbol = "Rs",
            DefaultUserId = "u1",
            NextQuoteNumber = 1044,
            NextProposalNumber = 210
        });

        var adminHash = PasswordHasher.Hash("welcome@13055.");
        var memberHash = PasswordHasher.Hash("user123");

        var team = new List<TeamMember>
        {
            new() { Id = "u1", Name = "Ayesha Khan", Role = "CEO", Color = "#0071e3", Email = "ceo@zarstech.com", Username = "admin", PasswordHash = adminHash, SystemRole = "Admin", IsActive = true, ModuleAccess = DefaultModuleAccess("Admin") },
            new() { Id = "u2", Name = "Bilal Ahmed", Role = "Engineer", Color = "#28b14c", Email = "bilal@zarstech.com", Username = "bilal", PasswordHash = memberHash, SystemRole = "Member", IsActive = true, ModuleAccess = DefaultModuleAccess("Member") },
            new() { Id = "u3", Name = "Sara Malik", Role = "Designer", Color = "#af52de", Email = "sara@zarstech.com", Username = "sara", PasswordHash = memberHash, SystemRole = "Member", IsActive = true, ModuleAccess = DefaultModuleAccess("Member") },
            new() { Id = "u4", Name = "Usman Tariq", Role = "Sales lead", Color = "#f08c00", Email = "usman@zarstech.com", Username = "usman", PasswordHash = memberHash, SystemRole = "Manager", IsActive = true, ModuleAccess = DefaultModuleAccess("Manager") },
            new() { Id = "u5", Name = "Hina Raza", Role = "Installation lead", Color = "#ff2d55", Email = "hina@zarstech.com", Username = "hina", PasswordHash = memberHash, SystemRole = "Manager", IsActive = true, ModuleAccess = DefaultModuleAccess("Manager") },
            new() { Id = "u6", Name = "Omar Farooq", Role = "Support", Color = "#2aa5bd", Email = "omar@zarstech.com", Username = "omar", PasswordHash = memberHash, SystemRole = "Member", IsActive = true, ModuleAccess = DefaultModuleAccess("Member") }
        };
        db.TeamMembers.AddRange(team);

        var projects = new List<Project>
        {
            new()
            {
                Id = "p1", Name = "ERP rollout — Lahore phase 2", Client = "Packages Mall", Color = "#0a84ff",
                StartDate = Rel(-57), DueDate = Rel(34), Members = new() { "u1", "u2", "u5" },
                Milestones = new()
                {
                    new() { Id = "m1", ProjectId = "p1", Name = "Site survey complete", DueDate = Rel(-38), Done = true },
                    new() { Id = "m2", ProjectId = "p1", Name = "Hardware delivered", DueDate = Rel(-12), Done = true },
                    new() { Id = "m3", ProjectId = "p1", Name = "Server & POS install", DueDate = Rel(8), Done = false },
                    new() { Id = "m4", ProjectId = "p1", Name = "Go-live & handover", DueDate = Rel(31), Done = false }
                }
            },
            new()
            {
                Id = "p2", Name = "Customer portal redesign", Client = "Internal", Color = "#af52de",
                StartDate = Rel(-26), DueDate = Rel(54), Members = new() { "u1", "u3", "u2" },
                Milestones = new()
                {
                    new() { Id = "m5", ProjectId = "p2", Name = "Wireframes", DueDate = Rel(-12), Done = true },
                    new() { Id = "m6", ProjectId = "p2", Name = "Visual design", DueDate = Rel(13), Done = false },
                    new() { Id = "m7", ProjectId = "p2", Name = "Beta release", DueDate = Rel(39), Done = false },
                    new() { Id = "m8", ProjectId = "p2", Name = "Launch", DueDate = Rel(54), Done = false }
                }
            },
            new()
            {
                Id = "p3", Name = "Q4 marketing campaign", Client = "Internal", Color = "#ff9f0a",
                StartDate = Rel(-43), DueDate = Rel(23), Members = new() { "u4", "u3" },
                Milestones = new()
                {
                    new() { Id = "m9", ProjectId = "p3", Name = "Creative brief", DueDate = Rel(-33), Done = true },
                    new() { Id = "m10", ProjectId = "p3", Name = "Ads live", DueDate = Rel(-17), Done = true },
                    new() { Id = "m11", ProjectId = "p3", Name = "Mid-campaign review", DueDate = Rel(4), Done = false },
                    new() { Id = "m12", ProjectId = "p3", Name = "Wrap report", DueDate = Rel(23), Done = false }
                }
            },
            new()
            {
                Id = "p4", Name = "Support desk setup", Client = "Internal", Color = "#30b0c7",
                StartDate = Rel(-17), DueDate = Rel(44), Members = new() { "u6", "u2" },
                Milestones = new()
                {
                    new() { Id = "m13", ProjectId = "p4", Name = "Tool selected", DueDate = Rel(-7), Done = true },
                    new() { Id = "m14", ProjectId = "p4", Name = "Knowledge base", DueDate = Rel(18), Done = false },
                    new() { Id = "m15", ProjectId = "p4", Name = "Go live", DueDate = Rel(44), Done = false }
                }
            }
        };
        db.Projects.AddRange(projects);

        var tasks = new List<ProjectTask>
        {
            new() { Id = "t1", ProjectId = "p1", Title = "Finalize hardware vendor", AssignedToId = "u2", Status = "done", Priority = "High", DueDate = Rel(-17), ProgressPct = 100, Description = "Compare three vendors on price, warranty and lead time." },
            new()
            {
                Id = "t2", ProjectId = "p1", Title = "Install terminals — Block A", AssignedToId = "u5", Status = "doing", Priority = "High", DueDate = Rel(5), ProgressPct = 60,
                Description = "Mount and configure 4 main terminals in Block A.",
                Subtasks = new()
                {
                    new() { Title = "Mount brackets", Done = true, SortOrder = 0 },
                    new() { Title = "Run network cabling", Done = true, SortOrder = 1 },
                    new() { Title = "Power & UPS check", Done = false, SortOrder = 2 },
                    new() { Title = "Commission", Done = false, SortOrder = 3 }
                },
                Logs = new()
                {
                    new() { Date = Rel(-2), EnteredById = "u1", ForMemberId = "u5", ProgressPct = 60, Note = "Brackets and network cabling done. Power check tomorrow." },
                    new() { Date = Rel(-6), EnteredById = "u5", ForMemberId = "u5", ProgressPct = 30, Note = "Started mounting." }
                }
            },
            new() { Id = "t3", ProjectId = "p1", Title = "Install terminals — Block B", AssignedToId = "u5", Status = "todo", Priority = "Medium", DueDate = Rel(9), ProgressPct = 0 },
            new() { Id = "t4", ProjectId = "p1", Title = "Network & security inspection", AssignedToId = "u2", Status = "review", Priority = "High", DueDate = Rel(2), ProgressPct = 90, Description = "Pre-launch security audit before client handover." },
            new() { Id = "t5", ProjectId = "p1", Title = "Prepare handover documents", AssignedToId = "u1", Status = "todo", Priority = "Low", DueDate = Rel(27), ProgressPct = 10 },
            new() { Id = "t6", ProjectId = "p2", Title = "User interviews synthesis", AssignedToId = "u3", Status = "done", Priority = "Medium", DueDate = Rel(-15), ProgressPct = 100 },
            new()
            {
                Id = "t7", ProjectId = "p2", Title = "High-fidelity dashboard screens", AssignedToId = "u3", Status = "doing", Priority = "High", DueDate = Rel(11), ProgressPct = 45,
                Description = "Key screens for the customer portal in light and dark.",
                Subtasks = new()
                {
                    new() { Title = "Home", Done = true, SortOrder = 0 },
                    new() { Title = "Billing", Done = true, SortOrder = 1 },
                    new() { Title = "Usage graphs", Done = false, SortOrder = 2 },
                    new() { Title = "Support", Done = false, SortOrder = 3 }
                },
                Logs = new()
                {
                    new() { Date = Rel(-1), EnteredById = "u3", ForMemberId = "u3", ProgressPct = 45, Note = "Home and billing screens ready for review." }
                }
            },
            new() { Id = "t8", ProjectId = "p2", Title = "Design tokens & components", AssignedToId = "u3", Status = "doing", Priority = "Medium", DueDate = Rel(13), ProgressPct = 30 },
            new() { Id = "t9", ProjectId = "p2", Title = "Auth API for mobile & portal", AssignedToId = "u2", Status = "todo", Priority = "High", DueDate = Rel(18), ProgressPct = 0 },
            new() { Id = "t10", ProjectId = "p2", Title = "Beta test plan", AssignedToId = "u1", Status = "todo", Priority = "Low", DueDate = Rel(36), ProgressPct = 0 },
            new() { Id = "t11", ProjectId = "p3", Title = "Facebook lead-gen ads", AssignedToId = "u4", Status = "done", Priority = "High", DueDate = Rel(-17), ProgressPct = 100 },
            new() { Id = "t12", ProjectId = "p3", Title = "Exhibition booth — Expo Centre", AssignedToId = "u4", Status = "doing", Priority = "Medium", DueDate = Rel(3), ProgressPct = 70 },
            new() { Id = "t13", ProjectId = "p3", Title = "Case study videos", AssignedToId = "u3", Status = "review", Priority = "Medium", DueDate = Rel(-1), ProgressPct = 85 },
            new() { Id = "t14", ProjectId = "p3", Title = "Campaign wrap report", AssignedToId = "u4", Status = "todo", Priority = "Low", DueDate = Rel(23), ProgressPct = 0 },
            new() { Id = "t15", ProjectId = "p4", Title = "Pick help-desk tool", AssignedToId = "u6", Status = "done", Priority = "Medium", DueDate = Rel(-7), ProgressPct = 100 },
            new() { Id = "t16", ProjectId = "p4", Title = "Write 30 knowledge-base articles", AssignedToId = "u6", Status = "doing", Priority = "Medium", DueDate = Rel(18), ProgressPct = 40 },
            new() { Id = "t17", ProjectId = "p4", Title = "Connect WhatsApp channel", AssignedToId = "u2", Status = "todo", Priority = "High", DueDate = Rel(7), ProgressPct = 0 },
            new() { Id = "t18", ProjectId = "p4", Title = "Train support staff", AssignedToId = "u6", Status = "todo", Priority = "Low", DueDate = Rel(39), ProgressPct = 0 }
        };
        db.Tasks.AddRange(tasks);

        var stages = new List<LeadStage>
        {
            new() { Id = "s1", Name = "New lead", Probability = 10, Kind = "open", Color = "#8e8e93", Tag = "", SortOrder = 0 },
            new() { Id = "s2", Name = "Contacted", Probability = 20, Kind = "open", Color = "#30b0c7", Tag = "", SortOrder = 1 },
            new() { Id = "s3", Name = "Quotation shared", Probability = 40, Kind = "open", Color = "#5856d6", Tag = "quote", SortOrder = 2 },
            new() { Id = "s4", Name = "Near closing", Probability = 70, Kind = "open", Color = "#ff9f0a", Tag = "", SortOrder = 3 },
            new() { Id = "s5", Name = "Closed won", Probability = 100, Kind = "won", Color = "#34c759", Tag = "won", SortOrder = 4 },
            new() { Id = "s6", Name = "Installation done", Probability = 100, Kind = "won", Color = "#0a84ff", Tag = "install", SortOrder = 5 },
            new() { Id = "s7", Name = "Payment received", Probability = 100, Kind = "won", Color = "#28a745", Tag = "paid", SortOrder = 6 },
            new() { Id = "s8", Name = "Support", Probability = 100, Kind = "won", Color = "#af52de", Tag = "", SortOrder = 7 },
            new() { Id = "s9", Name = "Lost", Probability = 0, Kind = "lost", Color = "#ff3b30", Tag = "", SortOrder = 8 }
        };
        db.LeadStages.AddRange(stages);

        Lead MkLead(string id, string name, string company, decimal val, string stageId, string owner, string src, int createdOff, int? nextOff) => new()
        {
            Id = id, ContactName = name, Company = company, Value = val, StageId = stageId, OwnerId = owner, Source = src,
            Phone = "+92 321 " + (Math.Abs(company.GetHashCode() % 8000000) + 1000000).ToString(),
            Email = $"{name.Split(' ')[0].ToLower()}@{company.Split(' ')[0].ToLower()}.pk",
            CreatedDate = Rel(createdOff), NextFollowUp = nextOff.HasValue ? Rel(nextOff.Value) : "", Notes = "",
            Activities = new() { new() { Date = Rel(createdOff), Text = "Lead created from " + src } }
        };

        var leads = new List<Lead>
        {
            MkLead("l1", "Imran Siddiqui", "Gourmet Foods", 4200000, "s4", "u4", "Referral", -40, 1),
            MkLead("l2", "Nadia Hussain", "Beaconhouse Campus", 6800000, "s3", "u4", "Exhibition", -30, 2),
            MkLead("l3", "Kamran Ali", "Kamran Textiles", 12500000, "s5", "u4", "Google ads", -70, 6),
            MkLead("l4", "Fatima Zahra", "Zahra Retail", 950000, "s7", "u1", "Facebook ads", -110, null),
            MkLead("l5", "Asad Mehmood", "Mehmood Cold Storage", 8200000, "s6", "u4", "Referral", -80, 4),
            MkLead("l6", "Rabia Qureshi", "Qureshi Clinic", 1800000, "s2", "u4", "Facebook ads", -12, 0),
            MkLead("l7", "Hamza Sheikh", "Sheikh Flour Mills", 15600000, "s4", "u4", "Exhibition", -35, 3),
            MkLead("l8", "Zainab Iqbal", "Iqbal Apartments", 3400000, "s1", "u1", "Google ads", -3, 1),
            MkLead("l9", "Tariq Jamil", "Jamil Motors", 5100000, "s8", "u4", "Referral", -150, 12),
            MkLead("l10", "Saima Akhtar", "Akhtar School System", 7300000, "s3", "u4", "Exhibition", -22, 5),
            MkLead("l11", "Faisal Rana", "Rana Farms", 2600000, "s1", "u1", "Facebook ads", -2, 2),
            MkLead("l12", "Mehwish Javed", "Javed Pharmacy", 1200000, "s2", "u4", "Print", -9, -1),
            MkLead("l13", "Adeel Butt", "Butt Steel", 9800000, "s7", "u4", "Google ads", -120, null),
            MkLead("l14", "Sana Chaudhry", "Chaudhry Hospital", 11000000, "s9", "u4", "Referral", -60, null),
            MkLead("l15", "Waqar Younis", "Younis Hotel", 6400000, "s4", "u4", "Google ads", -28, 0),
            MkLead("l16", "Ali Raza", "Raza Logistics", 4700000, "s6", "u1", "Exhibition", -65, 7)
        };
        db.Leads.AddRange(leads);

        var payments = new List<Payment>
        {
            new() { Id = "y1", LeadId = null, Amount = 1800000, Date = Mon(5, 12), Method = "Bank transfer", ClientName = "Maintenance contracts" },
            new() { Id = "y2", LeadId = null, Amount = 900000, Date = Mon(4, 9), Method = "Cheque", ClientName = "Maintenance contracts" },
            new() { Id = "y3", LeadId = "l9", Amount = 2500000, Date = Mon(4, 20), Method = "Bank transfer" },
            new() { Id = "y4", LeadId = "l9", Amount = 2600000, Date = Mon(3, 18), Method = "Bank transfer" },
            new() { Id = "y5", LeadId = "l13", Amount = 3000000, Date = Mon(3, 25), Method = "Bank transfer" },
            new() { Id = "y6", LeadId = "l13", Amount = 3000000, Date = Mon(2, 24), Method = "Bank transfer" },
            new() { Id = "y7", LeadId = "l4", Amount = 500000, Date = Mon(2, 10), Method = "Cash" },
            new() { Id = "y8", LeadId = "l4", Amount = 450000, Date = Mon(1, 8), Method = "Cash" },
            new() { Id = "y9", LeadId = "l5", Amount = 4000000, Date = Mon(1, 22), Method = "Bank transfer" },
            new() { Id = "y10", LeadId = "l13", Amount = 3800000, Date = Mon(0, 5), Method = "Bank transfer" },
            new() { Id = "y11", LeadId = "l5", Amount = 2000000, Date = Mon(0, 14), Method = "Bank transfer" },
            new() { Id = "y12", LeadId = "l16", Amount = 2350000, Date = Mon(0, 19), Method = "Bank transfer" },
            new() { Id = "y13", LeadId = "l3", Amount = 3000000, Date = Mon(0, 24), Method = "Cheque" }
        };
        db.Payments.AddRange(payments);

        var eqVals = new[] { 1600000m, 1100000m, 2200000m, 1900000m, 2600000m, 2000000m };
        var mkVals = new[] { 350000m, 400000m, 450000m, 600000m, 850000m, 900000m };
        var expIdx = 1;
        for (int i = 0; i < 6; i++)
        {
            int mAgo = 5 - i;
            db.Expenses.AddRange(
                new Expense { Id = $"e{expIdx++}", Category = "Salaries", Description = "Payroll", Amount = 1650000, Date = Mon(mAgo, 1) },
                new Expense { Id = $"e{expIdx++}", Category = "Equipment", Description = "Hardware & stock", Amount = eqVals[i], Date = Mon(mAgo, 8) },
                new Expense { Id = $"e{expIdx++}", Category = "Marketing", Description = "Ads & events", Amount = mkVals[i], Date = Mon(mAgo, 12) },
                new Expense { Id = $"e{expIdx++}", Category = "Travel", Description = "Site visits", Amount = 110000 + i * 9000, Date = Mon(mAgo, 16) },
                new Expense { Id = $"e{expIdx++}", Category = "Office", Description = "Rent & utilities", Amount = 180000, Date = Mon(mAgo, 3) },
                new Expense { Id = $"e{expIdx++}", Category = "Software", Description = "Cloud & subscriptions", Amount = 62000, Date = Mon(mAgo, 5) }
            );
        }

        db.MarketingChannels.AddRange(
            new MarketingChannel { Id = "c1", Name = "Facebook ads", Budget = 800000, Spent = 640000, LeadsGenerated = 46 },
            new MarketingChannel { Id = "c2", Name = "Google ads", Budget = 700000, Spent = 590000, LeadsGenerated = 31 },
            new MarketingChannel { Id = "c3", Name = "Exhibitions", Budget = 600000, Spent = 420000, LeadsGenerated = 22 },
            new MarketingChannel { Id = "c4", Name = "Referral program", Budget = 250000, Spent = 90000, LeadsGenerated = 18 },
            new MarketingChannel { Id = "c5", Name = "Print & outdoor", Budget = 150000, Spent = 110000, LeadsGenerated = 6 }
        );

        db.Quotations.AddRange(
            new Quotation
            {
                Id = "q1", Number = "Q-1040", LeadId = "l3", Date = Rel(-20), ValidUntil = Rel(10), Status = "Accepted", DiscountPct = 5, TaxPct = 0,
                Notes = "Includes 12-month priority SLA and staff training.",
                Items = new()
                {
                    new() { Description = "Enterprise ERP Suite License", Quantity = 1, Rate = 8500000, SortOrder = 0 },
                    new() { Description = "POS & Inventory Terminals", Quantity = 4, Rate = 650000, SortOrder = 1 },
                    new() { Description = "On-site Deployment & Commissioning", Quantity = 1, Rate = 1400000, SortOrder = 2 }
                }
            },
            new Quotation
            {
                Id = "q2", Number = "Q-1041", LeadId = "l2", Date = Rel(-8), ValidUntil = Rel(22), Status = "Sent", DiscountPct = 3, TaxPct = 0,
                Notes = "Payment: 50% advance, 40% on installation, 10% on handover.",
                Items = new()
                {
                    new() { Description = "Campus Management ERP", Quantity = 1, Rate = 4800000, SortOrder = 0 },
                    new() { Description = "Mobile Parent & Staff Portal", Quantity = 1, Rate = 1500000, SortOrder = 1 },
                    new() { Description = "Data Migration & Training", Quantity = 1, Rate = 700000, SortOrder = 2 }
                }
            },
            new Quotation
            {
                Id = "q3", Number = "Q-1042", LeadId = "l10", Date = Rel(-4), ValidUntil = Rel(26), Status = "Sent", DiscountPct = 0, TaxPct = 0,
                Notes = "",
                Items = new()
                {
                    new() { Description = "Multi-Branch ERP License", Quantity = 1, Rate = 5200000, SortOrder = 0 },
                    new() { Description = "Cloud Sync & Backup Setup", Quantity = 1, Rate = 1400000, SortOrder = 1 },
                    new() { Description = "Implementation & Training", Quantity = 1, Rate = 700000, SortOrder = 2 }
                }
            },
            new Quotation
            {
                Id = "q4", Number = "Q-1043", LeadId = "l7", Date = Rel(-1), ValidUntil = Rel(29), Status = "Draft", DiscountPct = 8, TaxPct = 0,
                Notes = "Volume discount pending approval.",
                Items = new()
                {
                    new() { Description = "Industrial ERP & Supply Chain Suite", Quantity = 1, Rate = 11500000, SortOrder = 0 },
                    new() { Description = "Weighbridge & Warehouse Automation", Quantity = 2, Rate = 2100000, SortOrder = 1 },
                    new() { Description = "Deployment & Commissioning", Quantity = 1, Rate = 1250000, SortOrder = 2 }
                }
            }
        );

        db.Proposals.AddRange(
            new Proposal
            {
                Id = "r1", Number = "P-207", Title = "Enterprise ERP Modernization Proposal", LeadId = "l3", QuotationId = "q1", Status = "Accepted", Date = Rel(-21),
                Summary = "Kamran Textiles seeks unified visibility across production, inventory, and finance. ZarsTech proposes a tailored ERP rollout with desktop speed and cloud/mobile readiness.",
                Scope = "Requirements & architecture audit\nCore ERP deployment & POS integration\nRole-based dashboards & financial reporting\nStaff training & 12-month priority support",
                Timeline = "Week 1: Discovery & architecture sign-off\nWeeks 2–3: Deployment & data migration\nWeek 4: UAT, go-live & handover",
                Terms = "50% advance, 40% on installation, 10% on handover.\nWarranty: 12 months SLA and continuous security updates."
            },
            new Proposal
            {
                Id = "r2", Number = "P-208", Title = "Campus Digital Operations Programme", LeadId = "l2", QuotationId = "q2", Status = "Sent", Date = Rel(-8),
                Summary = "Beaconhouse Campus aims to streamline administration, finance, and parent communications through one unified platform.",
                Scope = "Multi-campus ERP configuration\nFee & finance ledger automation\nMobile app integration for staff & parents\nOn-site training & launch support",
                Timeline = "Week 1: Campus audit & design sign-off\nWeeks 2–3: Core system & portal rollout\nWeek 4: Staff onboarding & launch",
                Terms = "50% advance, 40% on installation, 10% on handover."
            },
            new Proposal
            {
                Id = "r3", Number = "P-209", Title = "Mill ERP & Automation Proposal", LeadId = "l7", QuotationId = "q4", Status = "Draft", Date = Rel(-1),
                Summary = "Sheikh Flour Mills requires real-time grain inventory, weighbridge tracking, and automated dealer billing.",
                Scope = "Industrial ERP installation\nWeighbridge hardware integration\nAutomated invoicing & receivable alerts\nDedicated support desk",
                Timeline = "Week 1: Site survey & integration specs\nWeeks 2–4: Installation & parallel testing\nWeek 5: Full cutover & handover",
                Terms = "50% advance, 40% on installation, 10% on handover."
            }
        );

        var qStart = new DateTime(today.Year, ((today.Month - 1) / 3) * 3 + 1, 1);
        var qEnd = qStart.AddMonths(3).AddDays(-1);
        var qStartStr = qStart.ToString("yyyy-MM-dd");
        var qEndStr = qEnd.ToString("yyyy-MM-dd");

        db.Goals.AddRange(
            new Goal { Id = "g1", Name = "Quarterly revenue collected", Metric = "revenue", Target = 25000000, ManualAchieved = 0, StartDate = qStartStr, EndDate = qEndStr, Color = "#ff2d55", OwnerId = "u4" },
            new Goal { Id = "g2", Name = "Deals closed", Metric = "closings", Target = 12, ManualAchieved = 0, StartDate = qStartStr, EndDate = qEndStr, Color = "#34c759", OwnerId = "u4" },
            new Goal { Id = "g3", Name = "Installations completed", Metric = "installs", Target = 8, ManualAchieved = 0, StartDate = qStartStr, EndDate = qEndStr, Color = "#0a84ff", OwnerId = "u5" },
            new Goal { Id = "g4", Name = "Tasks delivered", Metric = "tasks", Target = 12, ManualAchieved = 0, StartDate = qStartStr, EndDate = qEndStr, Color = "#ff9f0a", OwnerId = "u1" },
            new Goal { Id = "g5", Name = "Knowledge-base articles", Metric = "manual", Target = 30, ManualAchieved = 12, StartDate = Rel(-20), EndDate = qEndStr, Color = "#af52de", OwnerId = "u6" }
        );

        db.ActivityLogs.AddRange(
            new ActivityLog { Date = Rel(-1), Text = "Sara Malik updated High-fidelity dashboard screens to 45%", CreatedAt = DateTime.UtcNow.AddHours(-4) },
            new ActivityLog { Date = Rel(-2), Text = "Ayesha Khan logged 60% on Install terminals — Block A for Hina Raza", CreatedAt = DateTime.UtcNow.AddDays(-1) },
            new ActivityLog { Date = Rel(-3), Text = "Payment of Rs 3,000,000 received from Kamran Textiles", CreatedAt = DateTime.UtcNow.AddDays(-2) },
            new ActivityLog { Date = Rel(-4), Text = "Quotation Q-1042 shared with Akhtar School System", CreatedAt = DateTime.UtcNow.AddDays(-3) }
        );

        await db.SaveChangesAsync();
        if (!await db.Products.AnyAsync())
            await SeedProductsAsync(db);
    }

    public static async Task ClearForFreshStartAsync(ZarsErpDbContext db)
    {
        db.UserSessions.RemoveRange(db.UserSessions);
        db.TaskSubtasks.RemoveRange(db.TaskSubtasks);
        db.TaskLogs.RemoveRange(db.TaskLogs);
        db.Tasks.RemoveRange(db.Tasks);
        db.Milestones.RemoveRange(db.Milestones);
        db.Projects.RemoveRange(db.Projects);
        db.LeadActivities.RemoveRange(db.LeadActivities);
        db.Leads.RemoveRange(db.Leads);
        db.Payments.RemoveRange(db.Payments);
        db.Expenses.RemoveRange(db.Expenses);
        db.MarketingChannels.RemoveRange(db.MarketingChannels);
        db.QuotationItems.RemoveRange(db.QuotationItems);
        db.Quotations.RemoveRange(db.Quotations);
        db.Proposals.RemoveRange(db.Proposals);
        db.Goals.RemoveRange(db.Goals);
        db.Products.RemoveRange(db.Products);
        db.ActivityLogs.RemoveRange(db.ActivityLogs);

        // Keep only the Admin account (u1) and reset non-admin sample users
        var nonAdmins = await db.TeamMembers.Where(u => u.Id != "u1").ToListAsync();
        db.TeamMembers.RemoveRange(nonAdmins);

        var admin = await db.TeamMembers.FindAsync("u1");
        if (admin == null)
        {
            db.TeamMembers.Add(new TeamMember
            {
                Id = "u1",
                Name = "CEO",
                Role = "CEO",
                Color = "#0071e3",
                Email = "ceo@zarstech.com",
                Username = "admin",
                PasswordHash = PasswordHasher.Hash("welcome@13055."),
                SystemRole = "Admin",
                IsActive = true,
                ModuleAccess = DefaultModuleAccess("Admin")
            });
        }
        else
        {
            admin.Email = "ceo@zarstech.com";
            admin.Username = "admin";
            admin.Role = "CEO";
            admin.SystemRole = "Admin";
            admin.IsActive = true;
            admin.PasswordHash = PasswordHasher.Hash("welcome@13055.");
            admin.ModuleAccess = DefaultModuleAccess("Admin");
        }

        // Reset counters cleanly
        var settings = await db.Settings.FirstOrDefaultAsync();
        if (settings != null)
        {
            settings.NextQuoteNumber = 1001;
            settings.NextProposalNumber = 101;
        }

        // Ensure default pipeline stages exist
        if (!await db.LeadStages.AnyAsync())
        {
            db.LeadStages.AddRange(
                new LeadStage { Id = "s1", Name = "New lead", Probability = 10, Kind = "open", Color = "#8e8e93", Tag = "", SortOrder = 0 },
                new LeadStage { Id = "s2", Name = "Contacted", Probability = 20, Kind = "open", Color = "#30b0c7", Tag = "", SortOrder = 1 },
                new LeadStage { Id = "s3", Name = "Quotation shared", Probability = 40, Kind = "open", Color = "#5856d6", Tag = "quote", SortOrder = 2 },
                new LeadStage { Id = "s4", Name = "Near closing", Probability = 70, Kind = "open", Color = "#ff9f0a", Tag = "", SortOrder = 3 },
                new LeadStage { Id = "s5", Name = "Closed won", Probability = 100, Kind = "won", Color = "#34c759", Tag = "won", SortOrder = 4 },
                new LeadStage { Id = "s6", Name = "Installation done", Probability = 100, Kind = "won", Color = "#0a84ff", Tag = "install", SortOrder = 5 },
                new LeadStage { Id = "s7", Name = "Payment received", Probability = 100, Kind = "won", Color = "#28a745", Tag = "paid", SortOrder = 6 },
                new LeadStage { Id = "s8", Name = "Support", Probability = 100, Kind = "won", Color = "#af52de", Tag = "", SortOrder = 7 },
                new LeadStage { Id = "s9", Name = "Lost", Probability = 0, Kind = "lost", Color = "#ff3b30", Tag = "", SortOrder = 8 }
            );
        }

        await db.SaveChangesAsync();
    }
}
