using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ZarsErp.Api.Data;
using ZarsErp.Api.Models;

namespace ZarsErp.Api.Controllers;

[ApiController]
[Route("api")]
public class WorkspaceController : ControllerBase
{
    private readonly ZarsErpDbContext _db;

    public WorkspaceController(ZarsErpDbContext db) => _db = db;

    [HttpGet("health")]
    public IActionResult Health() => Ok(new { status = "ok", app = "Zar's ERP API", version = "1.1.0", time = DateTime.UtcNow });

    [HttpGet("app/version")]
    public async Task<IActionResult> GetAppVersion()
    {
        var settings = await _db.Settings.FirstOrDefaultAsync() ?? new WorkspaceSettings();
        return Ok(new
        {
            latestVersion = string.IsNullOrWhiteSpace(settings.AppLatestVersion) ? "1.1.0" : settings.AppLatestVersion,
            buildNumber = settings.AppBuildNumber > 0 ? settings.AppBuildNumber : 2,
            releaseNotes = settings.AppReleaseNotes ?? "",
            mandatory = settings.AppUpdateMandatory,
            apkUrl = string.IsNullOrWhiteSpace(settings.AppApkUrl) ? "https://zarsbrain.zarstech.com/zars-brain.apk" : settings.AppApkUrl,
            checkedAt = DateTime.UtcNow
        });
    }

    public record PushAppUpdateDto(string? Version, int? BuildNumber, string? ReleaseNotes, bool? Mandatory, string? ApkUrl);

    [HttpPost("app/push-update")]
    public async Task<IActionResult> PushAppUpdate([FromBody] PushAppUpdateDto dto)
    {
        var curUser = HttpContext.Items["CurrentUser"] as TeamMember;
        if (curUser == null || !string.Equals(curUser.SystemRole, "Admin", StringComparison.OrdinalIgnoreCase))
            return StatusCode(403, new { error = "Only Admin can push app update notifications." });

        var settings = await _db.Settings.FirstOrDefaultAsync();
        if (settings == null) { settings = new WorkspaceSettings { Id = 1 }; _db.Settings.Add(settings); }

        if (!string.IsNullOrWhiteSpace(dto.Version)) settings.AppLatestVersion = dto.Version.Trim();
        settings.AppBuildNumber = dto.BuildNumber.HasValue && dto.BuildNumber.Value > 0
            ? dto.BuildNumber.Value
            : settings.AppBuildNumber + 1;
        if (dto.ReleaseNotes != null) settings.AppReleaseNotes = dto.ReleaseNotes.Trim();
        if (dto.Mandatory.HasValue) settings.AppUpdateMandatory = dto.Mandatory.Value;
        if (!string.IsNullOrWhiteSpace(dto.ApkUrl)) settings.AppApkUrl = dto.ApkUrl.Trim();

        _db.ActivityLogs.Add(new ActivityLog
        {
            Date = DateTime.Today.ToString("yyyy-MM-dd"),
            Text = $"App update v{settings.AppLatestVersion} (build {settings.AppBuildNumber}) pushed to mobile users"
        });
        await _db.SaveChangesAsync();

        return Ok(new
        {
            latestVersion = settings.AppLatestVersion,
            buildNumber = settings.AppBuildNumber,
            releaseNotes = settings.AppReleaseNotes,
            mandatory = settings.AppUpdateMandatory,
            apkUrl = settings.AppApkUrl
        });
    }

    [HttpGet("workspace")]
    public async Task<IActionResult> GetWorkspace()
    {
        var me = HttpContext.Items["CurrentUser"] as TeamMember;
        var isAdmin = me == null || string.Equals(me.SystemRole, "Admin", StringComparison.OrdinalIgnoreCase);

        var settings = await _db.Settings.FirstOrDefaultAsync() ?? new WorkspaceSettings();
        var team = await _db.TeamMembers.ToListAsync();
        var projects = await _db.Projects.Include(p => p.Milestones).ToListAsync();
        var allTasks = await _db.Tasks
            .Include(t => t.Subtasks.OrderBy(s => s.SortOrder))
            .Include(t => t.Logs.OrderByDescending(l => l.Id))
            .ToListAsync();
        // Developers / non-admins only see tasks assigned to them; Admin sees all tasks
        var tasks = isAdmin ? allTasks : allTasks.Where(t => t.AssignedToId == me!.Id).ToList();

        var stages = await _db.LeadStages.OrderBy(s => s.SortOrder).ToListAsync();
        var allLeads = await _db.Leads
            .Include(l => l.Activities.OrderByDescending(a => a.Id))
            .ToListAsync();
        // Admin sees all leads; others only see leads assigned to them or created by them
        var leads = isAdmin
            ? allLeads
            : allLeads.Where(l => l.OwnerId == me!.Id || l.CreatedById == me!.Id).ToList();

        var payments = await _db.Payments.ToListAsync();
        var expenses = await _db.Expenses.ToListAsync();
        var channels = await _db.MarketingChannels.ToListAsync();
        var quotes = await _db.Quotations
            .Include(q => q.Items.OrderBy(i => i.SortOrder))
            .ToListAsync();
        var proposals = await _db.Proposals.ToListAsync();
        var goals = await _db.Goals.ToListAsync();
        var products = await _db.Products.ToListAsync();
        var activity = await _db.ActivityLogs
            .OrderByDescending(a => a.CreatedAt)
            .Take(40)
            .ToListAsync();

        return Ok(new
        {
            settings,
            team,
            projects,
            tasks,
            stages,
            leads,
            payments,
            expenses,
            channels,
            quotes,
            proposals,
            goals,
            products,
            activity
        });
    }

    [HttpPut("workspace/settings")]
    public async Task<IActionResult> UpdateSettings([FromBody] WorkspaceSettings input)
    {
        var curUser = HttpContext.Items["CurrentUser"] as TeamMember;
        if (curUser == null || !string.Equals(curUser.SystemRole, "Admin", StringComparison.OrdinalIgnoreCase))
            return StatusCode(403, new { error = "Only Admin can update Company Profile & settings." });

        if (!string.IsNullOrEmpty(input.CompanyLogo))
        {
            if (input.CompanyLogo.Length > 3_000_000)
                return BadRequest(new { error = "Company logo file is too large (max 2MB)." });
            if (input.CompanyLogo.StartsWith("data:", StringComparison.OrdinalIgnoreCase) &&
                !input.CompanyLogo.StartsWith("data:image/", StringComparison.OrdinalIgnoreCase))
                return BadRequest(new { error = "Company logo must be an image file." });
        }

        var settings = await _db.Settings.FirstOrDefaultAsync();
        if (settings == null)
        {
            settings = new WorkspaceSettings { Id = 1 };
            _db.Settings.Add(settings);
        }

        if (!string.IsNullOrWhiteSpace(input.CompanyName)) settings.CompanyName = input.CompanyName.Trim();
        if (input.CompanyTagline != null) settings.CompanyTagline = input.CompanyTagline.Trim();
        if (input.CompanyAddress != null) settings.CompanyAddress = input.CompanyAddress.Trim();
        if (input.CompanyPhone != null) settings.CompanyPhone = input.CompanyPhone.Trim();
        if (input.CompanyEmail != null) settings.CompanyEmail = input.CompanyEmail.Trim();
        if (input.CompanyWebsite != null) settings.CompanyWebsite = input.CompanyWebsite.Trim();
        if (input.CompanyTaxId != null) settings.CompanyTaxId = input.CompanyTaxId.Trim();
        if (input.CompanyLogo != null) settings.CompanyLogo = input.CompanyLogo;
        if (input.BankDetails != null) settings.BankDetails = input.BankDetails.Trim();
        if (input.DefaultQuoteTerms != null) settings.DefaultQuoteTerms = input.DefaultQuoteTerms;
        settings.CurrencySymbol = string.IsNullOrWhiteSpace(input.CurrencySymbol) ? settings.CurrencySymbol : input.CurrencySymbol.Trim();
        settings.DefaultUserId = string.IsNullOrWhiteSpace(input.DefaultUserId) ? settings.DefaultUserId : input.DefaultUserId;
        if (input.NextQuoteNumber > 0) settings.NextQuoteNumber = input.NextQuoteNumber;
        if (input.NextProposalNumber > 0) settings.NextProposalNumber = input.NextProposalNumber;
        if (!string.IsNullOrWhiteSpace(input.Departments)) settings.Departments = input.Departments.Trim();
        if (!string.IsNullOrWhiteSpace(input.AppLatestVersion)) settings.AppLatestVersion = input.AppLatestVersion.Trim();
        if (input.AppBuildNumber > 0) settings.AppBuildNumber = input.AppBuildNumber;
        if (input.AppReleaseNotes != null) settings.AppReleaseNotes = input.AppReleaseNotes.Trim();
        settings.AppUpdateMandatory = input.AppUpdateMandatory;
        if (!string.IsNullOrWhiteSpace(input.AppApkUrl)) settings.AppApkUrl = input.AppApkUrl.Trim();

        _db.ActivityLogs.Add(new ActivityLog { Date = DateTime.Today.ToString("yyyy-MM-dd"), Text = $"Company profile updated ({settings.CompanyName})" });
        await _db.SaveChangesAsync();
        return Ok(settings);
    }

    [HttpPost("workspace/reset")]
    public async Task<IActionResult> ResetSampleData()
    {
        await DbSeeder.SeedAsync(_db, forceReset: true);
        return await GetWorkspace();
    }

    [HttpPost("workspace/clear")]
    public async Task<IActionResult> ClearForFreshStart()
    {
        await DbSeeder.ClearForFreshStartAsync(_db);
        return await GetWorkspace();
    }
}
