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
    public IActionResult Health() => Ok(new { status = "ok", app = "Zar's ERP API", version = "1.0.0", time = DateTime.UtcNow });

    [HttpGet("workspace")]
    public async Task<IActionResult> GetWorkspace()
    {
        var settings = await _db.Settings.FirstOrDefaultAsync() ?? new WorkspaceSettings();
        var team = await _db.TeamMembers.ToListAsync();
        var projects = await _db.Projects.Include(p => p.Milestones).ToListAsync();
        var tasks = await _db.Tasks
            .Include(t => t.Subtasks.OrderBy(s => s.SortOrder))
            .Include(t => t.Logs.OrderByDescending(l => l.Id))
            .ToListAsync();
        var stages = await _db.LeadStages.OrderBy(s => s.SortOrder).ToListAsync();
        var leads = await _db.Leads
            .Include(l => l.Activities.OrderByDescending(a => a.Id))
            .ToListAsync();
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
        var settings = await _db.Settings.FirstOrDefaultAsync();
        if (settings == null)
        {
            settings = new WorkspaceSettings { Id = 1 };
            _db.Settings.Add(settings);
        }

        settings.CompanyName = input.CompanyName;
        settings.CompanyAddress = input.CompanyAddress;
        settings.CurrencySymbol = string.IsNullOrWhiteSpace(input.CurrencySymbol) ? "Rs" : input.CurrencySymbol.Trim();
        settings.DefaultUserId = string.IsNullOrWhiteSpace(input.DefaultUserId) ? settings.DefaultUserId : input.DefaultUserId;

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
