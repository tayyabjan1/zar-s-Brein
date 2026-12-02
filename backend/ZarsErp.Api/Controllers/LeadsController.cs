using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ZarsErp.Api.Data;
using ZarsErp.Api.Models;

namespace ZarsErp.Api.Controllers;

[ApiController]
[Route("api")]
public class LeadsController : ControllerBase
{
    private readonly ZarsErpDbContext _db;
    public LeadsController(ZarsErpDbContext db) => _db = db;

    private static string NewId(string prefix) => prefix + Guid.NewGuid().ToString("N")[..8];
    private static string TodayStr() => DateTime.Today.ToString("yyyy-MM-dd");

    // --- Stages ---
    [HttpGet("stages")]
    public async Task<IActionResult> GetStages() =>
        Ok(await _db.LeadStages.OrderBy(s => s.SortOrder).ToListAsync());

    [HttpPost("stages")]
    public async Task<IActionResult> CreateStage([FromBody] LeadStage stage)
    {
        var all = await _db.LeadStages.OrderBy(s => s.SortOrder).ToListAsync();
        stage.Id = NewId("s");
        stage.Probability = Math.Clamp(stage.Probability, 0, 100);
        stage.Tag ??= "";

        // Insert before Lost stage if not lost
        var lostIdx = all.FindIndex(s => s.Kind == "lost");
        if (lostIdx >= 0 && stage.Kind != "lost")
        {
            all.Insert(lostIdx, stage);
        }
        else
        {
            all.Add(stage);
        }

        for (int i = 0; i < all.Count; i++)
            all[i].SortOrder = i;

        _db.LeadStages.Add(stage);
        await _db.SaveChangesAsync();
        return Ok(stage);
    }

    [HttpPut("stages/{id}")]
    public async Task<IActionResult> UpdateStage(string id, [FromBody] LeadStage input)
    {
        var s = await _db.LeadStages.FindAsync(id);
        if (s == null) return NotFound();
        s.Name = input.Name;
        s.Probability = Math.Clamp(input.Probability, 0, 100);
        s.Kind = input.Kind;
        s.Color = input.Color;
        s.Tag = input.Tag ?? s.Tag;
        await _db.SaveChangesAsync();
        return Ok(s);
    }

    public record ReorderStagesDto(List<string> StageIds);

    [HttpPut("stages/reorder")]
    public async Task<IActionResult> ReorderStages([FromBody] ReorderStagesDto dto)
    {
        var all = await _db.LeadStages.ToListAsync();
        for (int i = 0; i < dto.StageIds.Count; i++)
        {
            var st = all.FirstOrDefault(x => x.Id == dto.StageIds[i]);
            if (st != null) st.SortOrder = i;
        }
        await _db.SaveChangesAsync();
        return Ok(all.OrderBy(s => s.SortOrder).ToList());
    }

    [HttpDelete("stages/{id}")]
    public async Task<IActionResult> DeleteStage(string id, [FromQuery] bool force = false, [FromQuery] string? moveToStageId = null)
    {
        var allStages = await _db.LeadStages.OrderBy(s => s.SortOrder).ToListAsync();
        var target = allStages.FirstOrDefault(s => s.Id == id);
        if (target == null) return NotFound();

        if (allStages.Count < 2)
            return BadRequest(new { error = "At least one stage is required." });

        var remaining = allStages.Where(s => s.Id != id).ToList();
        var leadsInStage = await _db.Leads.Where(l => l.StageId == id).ToListAsync();

        if (leadsInStage.Count > 0)
        {
            if (!force && string.IsNullOrWhiteSpace(moveToStageId))
                return BadRequest(new { error = $"Move its {leadsInStage.Count} lead(s) to another stage first." });

            LeadStage? dest;
            if (!string.IsNullOrWhiteSpace(moveToStageId))
            {
                dest = remaining.FirstOrDefault(s => s.Id == moveToStageId.Trim());
                if (dest == null)
                    return BadRequest(new { error = "Destination stage not found." });
            }
            else
            {
                dest = remaining[0];
            }

            var today = TodayStr();
            foreach (var lead in leadsInStage)
            {
                lead.StageId = dest.Id;
                _db.LeadActivities.Add(new LeadActivity
                {
                    LeadId = lead.Id,
                    Date = today,
                    Text = $"Moved to {dest.Name} (stage '{target.Name}' deleted)"
                });
            }
        }

        _db.LeadStages.Remove(target);
        for (int i = 0; i < remaining.Count; i++)
            remaining[i].SortOrder = i;

        await _db.SaveChangesAsync();
        return NoContent();
    }

    // --- Leads ---
    [HttpGet("leads")]
    public async Task<IActionResult> GetLeads()
    {
        var me = HttpContext.Items["CurrentUser"] as TeamMember;
        var isAdmin = me == null || string.Equals(me.SystemRole, "Admin", StringComparison.OrdinalIgnoreCase);
        var all = await _db.Leads.Include(l => l.Activities.OrderByDescending(a => a.Id)).ToListAsync();
        var visible = isAdmin ? all : all.Where(l => l.OwnerId == me!.Id || l.CreatedById == me!.Id).ToList();
        return Ok(visible);
    }

    [HttpPost("leads")]
    public async Task<IActionResult> CreateLead([FromBody] Lead lead)
    {
        lead.Id = NewId("l");
        lead.RecurringCycle = string.IsNullOrWhiteSpace(lead.RecurringCycle) ? "Monthly" : lead.RecurringCycle;
        lead.CreatedDate = string.IsNullOrWhiteSpace(lead.CreatedDate) ? TodayStr() : lead.CreatedDate;

        if (string.IsNullOrWhiteSpace(lead.CreatedById))
        {
            var authHeader = Request.Headers["Authorization"].FirstOrDefault();
            if (!string.IsNullOrWhiteSpace(authHeader) && authHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
            {
                var tok = authHeader["Bearer ".Length..].Trim();
                var sess = await _db.UserSessions.FirstOrDefaultAsync(s => s.Token == tok);
                if (sess != null) lead.CreatedById = sess.UserId;
            }
        }
        if (string.IsNullOrWhiteSpace(lead.CreatedById))
            lead.CreatedById = lead.OwnerId;

        var creator = await _db.TeamMembers.FindAsync(lead.CreatedById);
        var assignee = await _db.TeamMembers.FindAsync(lead.OwnerId);
        var byTxt = creator != null ? $" by {creator.Name}" : "";
        var assignTxt = assignee != null ? $" · Assigned to {assignee.Name}" : "";

        lead.Activities = new List<LeadActivity>
        {
            new() { LeadId = lead.Id, Date = TodayStr(), Text = $"Lead created{byTxt} from {lead.Source}{assignTxt}" }
        };
        _db.Leads.Add(lead);
        _db.ActivityLogs.Add(new ActivityLog { Date = TodayStr(), Text = $"New lead: {lead.Company}{byTxt}" });
        await _db.SaveChangesAsync();
        return Ok(lead);
    }

    [HttpPut("leads/{id}")]
    public async Task<IActionResult> UpdateLead(string id, [FromBody] Lead input)
    {
        var l = await _db.Leads.Include(x => x.Activities).FirstOrDefaultAsync(x => x.Id == id);
        if (l == null) return NotFound();

        var oldStage = l.StageId;
        var oldOwner = l.OwnerId;
        l.Company = input.Company;
        l.ContactName = input.ContactName;
        l.Value = input.Value;
        l.RecurringValue = input.RecurringValue;
        l.RecurringCycle = string.IsNullOrWhiteSpace(input.RecurringCycle) ? "Monthly" : input.RecurringCycle;
        l.StageId = input.StageId;
        l.OwnerId = input.OwnerId;
        if (string.IsNullOrWhiteSpace(l.CreatedById) && !string.IsNullOrWhiteSpace(input.CreatedById))
            l.CreatedById = input.CreatedById;
        l.Source = input.Source;
        l.Phone = input.Phone ?? "";
        l.Email = input.Email ?? "";
        l.NextFollowUp = input.NextFollowUp ?? "";
        l.Notes = input.Notes ?? "";
        l.InstallationDate = input.InstallationDate ?? "";
        l.SslAllotted = input.SslAllotted;
        l.SslDomain = input.SslDomain ?? "";
        l.SslExpiryDate = input.SslExpiryDate ?? "";
        l.TrialStartDate = input.TrialStartDate ?? "";
        l.TrialEndDate = input.TrialEndDate ?? "";
        l.SupportDate = input.SupportDate ?? "";
        l.SupportEndDate = input.SupportEndDate ?? "";
        l.SupportTimeFrom = input.SupportTimeFrom ?? "";
        l.SupportTimeTo = input.SupportTimeTo ?? "";
        l.DevDueDate = input.DevDueDate ?? "";
        l.DevAssignedToId = input.DevAssignedToId ?? "";
        l.DevRequirements = input.DevRequirements ?? "";

        if (oldStage != l.StageId)
        {
            var st = await _db.LeadStages.FindAsync(l.StageId);
            var stName = st?.Name ?? l.StageId;
            _db.LeadActivities.Add(new LeadActivity { LeadId = l.Id, Date = TodayStr(), Text = $"Moved to {stName}" });
            _db.ActivityLogs.Add(new ActivityLog { Date = TodayStr(), Text = $"{l.Company} moved to {stName}" });
        }

        if (oldOwner != l.OwnerId)
        {
            var assignee = await _db.TeamMembers.FindAsync(l.OwnerId);
            var aName = assignee?.Name ?? l.OwnerId;
            _db.LeadActivities.Add(new LeadActivity { LeadId = l.Id, Date = TodayStr(), Text = $"Assigned to {aName}" });
            _db.ActivityLogs.Add(new ActivityLog { Date = TodayStr(), Text = $"{l.Company} assigned to {aName}" });
        }

        await _db.SaveChangesAsync();
        return Ok(l);
    }

    public record LeadNoteDto(string Text);

    [HttpPost("leads/{id}/notes")]
    public async Task<IActionResult> AddLeadNote(string id, [FromBody] LeadNoteDto dto)
    {
        var l = await _db.Leads.FindAsync(id);
        if (l == null) return NotFound();
        var act = new LeadActivity { LeadId = id, Date = TodayStr(), Text = dto.Text.Trim() };
        _db.LeadActivities.Add(act);
        await _db.SaveChangesAsync();
        return Ok(act);
    }

    [HttpDelete("leads/{id}")]
    public async Task<IActionResult> DeleteLead(string id)
    {
        var l = await _db.Leads.FindAsync(id);
        if (l == null) return NotFound();
        _db.Leads.Remove(l);
        await _db.SaveChangesAsync();
        return NoContent();
    }
}
