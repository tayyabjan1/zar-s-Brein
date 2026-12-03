using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace ZarsErp.Api.Models;

public class WorkspaceSettings
{
    [Key]
    public int Id { get; set; } = 1;
    public string CompanyName { get; set; } = "ZarsTech (Pvt) Ltd";
    public string CompanyTagline { get; set; } = "Enterprise POS, ERP & Cloud Solutions";
    public string CompanyAddress { get; set; } = "Gulberg III, Lahore";
    public string CompanyPhone { get; set; } = "";
    public string CompanyEmail { get; set; } = "ceo@zarstech.com";
    public string CompanyWebsite { get; set; } = "https://zarstech.com";
    public string CompanyTaxId { get; set; } = "";
    public string CompanyLogo { get; set; } = "";
    public string BankDetails { get; set; } = "";
    public string DefaultQuoteTerms { get; set; } = "";
    public string CurrencySymbol { get; set; } = "Rs";
    public string DefaultUserId { get; set; } = "u1";
    public int NextQuoteNumber { get; set; } = 1044;
    public int NextProposalNumber { get; set; } = 210;
    public string Departments { get; set; } = "Management,Sales,Development,Support,Design";
    public string AppLatestVersion { get; set; } = "1.1.0";
    public int AppBuildNumber { get; set; } = 2;
    public string AppReleaseNotes { get; set; } = "New Product Hub (Light & Dark mode), Company Profile setup, Quotation Terms & Conditions, and ERP workflow updates.";
    public bool AppUpdateMandatory { get; set; } = false;
    public string AppApkUrl { get; set; } = "https://zarsbrain.zarstech.com/zars-brain.apk";
}

public class TeamMember
{
    [Key]
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public string Department { get; set; } = "General";
    public string Color { get; set; } = "#0071e3";
    public string Email { get; set; } = string.Empty;
    public string Username { get; set; } = string.Empty;
    [JsonIgnore]
    public string PasswordHash { get; set; } = string.Empty;
    public string SystemRole { get; set; } = "Member"; // Admin, Manager, Member
    public bool IsActive { get; set; } = true;
    public DateTime? LastLoginAt { get; set; }
    public Dictionary<string, string> ModuleAccess { get; set; } = new(); // module -> none | view | full
}

public class UserSession
{
    [Key]
    public string Token { get; set; } = string.Empty;
    public string UserId { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime ExpiresAt { get; set; } = DateTime.UtcNow.AddDays(30);
}

public class Project
{
    [Key]
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Client { get; set; } = "Internal";
    public string Color { get; set; } = "#0a84ff";
    public string StartDate { get; set; } = string.Empty;
    public string DueDate { get; set; } = string.Empty;
    public List<string> Members { get; set; } = new();
    public List<Milestone> Milestones { get; set; } = new();
}

public class Milestone
{
    [Key]
    public string Id { get; set; } = string.Empty;
    public string ProjectId { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string DueDate { get; set; } = string.Empty;
    public bool Done { get; set; }

    [JsonIgnore]
    public Project? Project { get; set; }
}

public class ProjectTask
{
    [Key]
    public string Id { get; set; } = string.Empty;
    public string ProjectId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string AssignedToId { get; set; } = string.Empty;
    public string Status { get; set; } = "todo"; // todo, doing, review, done
    public string Priority { get; set; } = "Medium"; // High, Medium, Low
    public string DueDate { get; set; } = string.Empty;
    public int ProgressPct { get; set; }
    public string Description { get; set; } = string.Empty;
    public string LeadId { get; set; } = string.Empty;
    public string ClientName { get; set; } = string.Empty;
    public List<TaskSubtask> Subtasks { get; set; } = new();
    public List<TaskLog> Logs { get; set; } = new();
}

public class TaskSubtask
{
    [Key]
    public int Id { get; set; }
    public string TaskId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public bool Done { get; set; }
    public int SortOrder { get; set; }

    [JsonIgnore]
    public ProjectTask? Task { get; set; }
}

public class TaskLog
{
    [Key]
    public int Id { get; set; }
    public string TaskId { get; set; } = string.Empty;
    public string Date { get; set; } = string.Empty;
    public string EnteredById { get; set; } = string.Empty;
    public string ForMemberId { get; set; } = string.Empty;
    public int ProgressPct { get; set; }
    public string Note { get; set; } = string.Empty;

    [JsonIgnore]
    public ProjectTask? Task { get; set; }
}

public class LeadStage
{
    [Key]
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int Probability { get; set; }
    public string Kind { get; set; } = "open"; // open, won, lost
    public string Color { get; set; } = "#8e8e93";
    public string Tag { get; set; } = string.Empty; // quote, won, install, paid, ""
    public int SortOrder { get; set; }
}

public class Lead
{
    [Key]
    public string Id { get; set; } = string.Empty;
    public string ContactName { get; set; } = string.Empty;
    public string Company { get; set; } = string.Empty;
    public decimal Value { get; set; } // Installation / Implementation charges (One-time)
    public decimal RecurringValue { get; set; } // Recurring revenue (counted while lead is not Lost)
    public string RecurringCycle { get; set; } = "Monthly"; // Monthly, Quarterly, Yearly
    public string StageId { get; set; } = string.Empty;
    public string OwnerId { get; set; } = string.Empty; // Assigned to
    public string CreatedById { get; set; } = string.Empty; // Created by
    public string Source { get; set; } = "Referral";
    public string Phone { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string CreatedDate { get; set; } = string.Empty;
    public string NextFollowUp { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
    public string InstallationDate { get; set; } = string.Empty;
    public bool SslAllotted { get; set; }
    public string SslDomain { get; set; } = string.Empty;
    public string SslExpiryDate { get; set; } = string.Empty;
    public string TrialStartDate { get; set; } = string.Empty;
    public string TrialEndDate { get; set; } = string.Empty;
    public string SupportDate { get; set; } = string.Empty; // Support start date
    public string SupportEndDate { get; set; } = string.Empty; // Support end date
    public string SupportTimeFrom { get; set; } = string.Empty;
    public string SupportTimeTo { get; set; } = string.Empty;
    public string DevDueDate { get; set; } = string.Empty;
    public string DevAssignedToId { get; set; } = string.Empty;
    public string DevRequirements { get; set; } = string.Empty;
    public List<LeadActivity> Activities { get; set; } = new();
}

public class LeadActivity
{
    [Key]
    public int Id { get; set; }
    public string LeadId { get; set; } = string.Empty;
    public string Date { get; set; } = string.Empty;
    public string Text { get; set; } = string.Empty;

    [JsonIgnore]
    public Lead? Lead { get; set; }
}

public class Payment
{
    [Key]
    public string Id { get; set; } = string.Empty;
    public string? LeadId { get; set; }
    public decimal Amount { get; set; }
    public string Date { get; set; } = string.Empty;
    public string Method { get; set; } = "Bank transfer";
    public string ClientName { get; set; } = string.Empty;
    public string PaymentType { get; set; } = "One-time"; // One-time, Recurring
    public string BillingCycle { get; set; } = string.Empty; // Monthly, Quarterly, Yearly
    public string BillingMonth { get; set; } = string.Empty; // e.g. "2026-11" for monthly hisab
    public string AttachmentName { get; set; } = string.Empty;
    public string AttachmentData { get; set; } = string.Empty;
}

public class Expense
{
    [Key]
    public string Id { get; set; } = string.Empty;
    public string Category { get; set; } = "Equipment";
    public string Description { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string Date { get; set; } = string.Empty;
}

public class MarketingChannel
{
    [Key]
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public decimal Budget { get; set; }
    public decimal Spent { get; set; }
    public int LeadsGenerated { get; set; }
}

public class Quotation
{
    [Key]
    public string Id { get; set; } = string.Empty;
    public string Number { get; set; } = string.Empty;
    public string LeadId { get; set; } = string.Empty;
    public string Date { get; set; } = string.Empty;
    public string ValidUntil { get; set; } = string.Empty;
    public string Status { get; set; } = "Draft"; // Draft, Sent, Accepted, Rejected
    public decimal DiscountPct { get; set; }
    public decimal TaxPct { get; set; }
    public string Notes { get; set; } = string.Empty;
    public List<QuotationItem> Items { get; set; } = new();
}

public class QuotationItem
{
    [Key]
    public int Id { get; set; }
    public string QuotationId { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public decimal Quantity { get; set; } = 1;
    public decimal Rate { get; set; }
    public string Unit { get; set; } = string.Empty; // e.g. per branch, per month, per day, one-time
    public int SortOrder { get; set; }

    [JsonIgnore]
    public Quotation? Quotation { get; set; }
}

public class Proposal
{
    [Key]
    public string Id { get; set; } = string.Empty;
    public string Number { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string LeadId { get; set; } = string.Empty;
    public string? QuotationId { get; set; }
    public string Status { get; set; } = "Draft"; // Draft, Sent, Accepted, Declined
    public string Date { get; set; } = string.Empty;
    public string Summary { get; set; } = string.Empty;
    public string Scope { get; set; } = string.Empty;
    public string Timeline { get; set; } = string.Empty;
    public string Terms { get; set; } = string.Empty;
}

public class Goal
{
    [Key]
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Metric { get; set; } = "revenue"; // revenue, closings, installs, tasks, manual
    public decimal Target { get; set; }
    public decimal ManualAchieved { get; set; }
    public string StartDate { get; set; } = string.Empty;
    public string EndDate { get; set; } = string.Empty;
    public string Color { get; set; } = "#0a84ff";
    public string OwnerId { get; set; } = string.Empty;
}

public class ActivityLog
{
    [Key]
    public int Id { get; set; }
    public string Date { get; set; } = string.Empty;
    public string Text { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class Product
{
    [Key]
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Category { get; set; } = "Software";
    public decimal Price { get; set; }
    public string Status { get; set; } = "Active"; // Active, Draft, Archived
    public string Tagline { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public List<string> Features { get; set; } = new();
    public List<string> Images { get; set; } = new();
    public string VideoUrl { get; set; } = string.Empty;
    public string CreatedDate { get; set; } = string.Empty;
}
