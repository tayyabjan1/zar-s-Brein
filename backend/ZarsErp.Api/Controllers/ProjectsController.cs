using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ZarsErp.Api.Data;
using ZarsErp.Api.Models;

namespace ZarsErp.Api.Controllers;

[ApiController]
[Route("api")]
public class ProjectsController : ControllerBase
{
    private readonly ZarsErpDbContext _db;
    public ProjectsController(ZarsErpDbContext db) => _db = db;

    private static string NewId(string prefix) => prefix + Guid.NewGuid().ToString("N")[..8];
    private static string TodayStr() => DateTime.Today.ToString("yyyy-MM-dd");

    // --- Team Members ---
    [HttpGet("team")]
    public async Task<IActionResult> GetTeam() => Ok(await _db.TeamMembers.ToListAsync());

    [HttpPost("team")]
    public async Task<IActionResult> CreateTeamMember([FromBody] TeamMember member)
    {
        member.Id = string.IsNullOrWhiteSpace(member.Id) ? NewId("u") : member.Id;
        _db.TeamMembers.Add(member);
        await _db.SaveChangesAsync();
        return Ok(member);
    }

    // --- Projects ---
    [HttpGet("projects")]
    public async Task<IActionResult> GetProjects() =>
        Ok(await _db.Projects.Include(p => p.Milestones).ToListAsync());

    [HttpPost("projects")]
    public async Task<IActionResult> CreateProject([FromBody] Project project)
    {
        project.Id = NewId("p");
        project.Milestones ??= new();
        project.Members ??= new();
        _db.Projects.Add(project);
        _db.ActivityLogs.Add(new ActivityLog { Date = TodayStr(), Text = $"Project created: {project.Name}" });
        await _db.SaveChangesAsync();
        return Ok(project);
    }

    [HttpPut("projects/{id}")]
    public async Task<IActionResult> UpdateProject(string id, [FromBody] Project input)
    {
        var p = await _db.Projects.Include(x => x.Milestones).FirstOrDefaultAsync(x => x.Id == id);
        if (p == null) return NotFound();
        p.Name = input.Name;
        p.Client = input.Client;
        p.Color = input.Color;
        p.StartDate = input.StartDate;
        p.DueDate = input.DueDate;
        p.Members = input.Members ?? p.Members;
        await _db.SaveChangesAsync();
        return Ok(p);
    }

    [HttpDelete("projects/{id}")]
    public async Task<IActionResult> DeleteProject(string id)
    {
        var p = await _db.Projects.FindAsync(id);
        if (p == null) return NotFound();
        _db.Projects.Remove(p);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // --- Milestones ---
    [HttpPost("projects/{projectId}/milestones")]
    public async Task<IActionResult> AddMilestone(string projectId, [FromBody] Milestone ms)
    {
        var p = await _db.Projects.FindAsync(projectId);
        if (p == null) return NotFound();
        ms.Id = NewId("m");
        ms.ProjectId = projectId;
        _db.Milestones.Add(ms);
        await _db.SaveChangesAsync();
        return Ok(ms);
    }

    [HttpPatch("milestones/{id}/toggle")]
    public async Task<IActionResult> ToggleMilestone(string id)
    {
        var m = await _db.Milestones.FindAsync(id);
        if (m == null) return NotFound();
        m.Done = !m.Done;
        if (m.Done)
            _db.ActivityLogs.Add(new ActivityLog { Date = TodayStr(), Text = $"Milestone reached: {m.Name}" });
        await _db.SaveChangesAsync();
        return Ok(m);
    }

    [HttpDelete("milestones/{id}")]
    public async Task<IActionResult> DeleteMilestone(string id)
    {
        var m = await _db.Milestones.FindAsync(id);
        if (m == null) return NotFound();
        _db.Milestones.Remove(m);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // --- Tasks ---
    [HttpGet("tasks")]
    public async Task<IActionResult> GetTasks()
    {
        var me = HttpContext.Items["CurrentUser"] as TeamMember;
        var isAdmin = me == null || string.Equals(me.SystemRole, "Admin", StringComparison.OrdinalIgnoreCase);
        var all = await _db.Tasks
            .Include(t => t.Subtasks.OrderBy(s => s.SortOrder))
            .Include(t => t.Logs.OrderByDescending(l => l.Id))
            .ToListAsync();
        return Ok(isAdmin ? all : all.Where(t => t.AssignedToId == me!.Id).ToList());
    }

    [HttpPost("tasks")]
    public async Task<IActionResult> CreateTask([FromBody] ProjectTask task)
    {
        task.Id = NewId("t");
        task.ProgressPct = Math.Clamp(task.ProgressPct, 0, 100);
        if (task.Status == "done") task.ProgressPct = 100;
        task.Subtasks ??= new();
        task.Logs ??= new();
        _db.Tasks.Add(task);
        _db.ActivityLogs.Add(new ActivityLog { Date = TodayStr(), Text = $"Task created: {task.Title}" });
        await _db.SaveChangesAsync();
        return Ok(task);
    }

    [HttpPut("tasks/{id}")]
    public async Task<IActionResult> UpdateTask(string id, [FromBody] ProjectTask input)
    {
        var t = await _db.Tasks
            .Include(x => x.Subtasks)
            .Include(x => x.Logs)
            .FirstOrDefaultAsync(x => x.Id == id);
        if (t == null) return NotFound();

        var oldStatus = t.Status;
        t.Title = input.Title;
        t.ProjectId = input.ProjectId;
        t.AssignedToId = input.AssignedToId;
        t.Status = input.Status;
        t.Priority = input.Priority;
        t.DueDate = input.DueDate;
        t.ProgressPct = Math.Clamp(input.ProgressPct, 0, 100);
        t.Description = input.Description ?? "";

        if (t.Status == "done" && oldStatus != "done") t.ProgressPct = 100;
        else if (t.ProgressPct == 100 && t.Status != "done") t.Status = "done";

        if (oldStatus != t.Status)
            _db.ActivityLogs.Add(new ActivityLog { Date = TodayStr(), Text = $"{t.Title} moved to {t.Status}" });

        await _db.SaveChangesAsync();
        return Ok(t);
    }

    [HttpDelete("tasks/{id}")]
    public async Task<IActionResult> DeleteTask(string id)
    {
        var t = await _db.Tasks.FindAsync(id);
        if (t == null) return NotFound();
        _db.Tasks.Remove(t);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // --- Subtasks ---
    public record SubtaskCreateDto(string Title);

    [HttpPost("tasks/{taskId}/subtasks")]
    public async Task<IActionResult> AddSubtask(string taskId, [FromBody] SubtaskCreateDto dto)
    {
        var t = await _db.Tasks.Include(x => x.Subtasks).FirstOrDefaultAsync(x => x.Id == taskId);
        if (t == null) return NotFound();
        var sub = new TaskSubtask
        {
            TaskId = taskId,
            Title = dto.Title.Trim(),
            Done = false,
            SortOrder = t.Subtasks.Count
        };
        _db.TaskSubtasks.Add(sub);
        await _db.SaveChangesAsync();
        return Ok(sub);
    }

    [HttpPatch("subtasks/{id}/toggle")]
    public async Task<IActionResult> ToggleSubtask(int id)
    {
        var s = await _db.TaskSubtasks.FindAsync(id);
        if (s == null) return NotFound();
        s.Done = !s.Done;
        await _db.SaveChangesAsync();
        return Ok(s);
    }

    [HttpDelete("subtasks/{id}")]
    public async Task<IActionResult> DeleteSubtask(int id)
    {
        var s = await _db.TaskSubtasks.FindAsync(id);
        if (s == null) return NotFound();
        _db.TaskSubtasks.Remove(s);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // --- Task Progress Log (Self or On Behalf Of) ---
    public record TaskLogDto(string EnteredById, string ForMemberId, int ProgressPct, string Note);

    [HttpPost("tasks/{taskId}/logs")]
    public async Task<IActionResult> AddTaskLog(string taskId, [FromBody] TaskLogDto dto)
    {
        var t = await _db.Tasks.Include(x => x.Logs).FirstOrDefaultAsync(x => x.Id == taskId);
        if (t == null) return NotFound();

        var pct = Math.Clamp(dto.ProgressPct, 0, 100);
        var log = new TaskLog
        {
            TaskId = taskId,
            Date = TodayStr(),
            EnteredById = dto.EnteredById,
            ForMemberId = dto.ForMemberId,
            ProgressPct = pct,
            Note = dto.Note?.Trim() ?? ""
        };
        _db.TaskLogs.Add(log);

        t.ProgressPct = pct;
        if (pct == 100) t.Status = "done";
        else if (t.Status == "todo" && pct > 0) t.Status = "doing";
        else if (t.Status == "done" && pct < 100) t.Status = "doing";

        var byName = (await _db.TeamMembers.FindAsync(dto.EnteredById))?.Name ?? "Manager";
        var forName = (await _db.TeamMembers.FindAsync(dto.ForMemberId))?.Name ?? "Team";
        var msg = dto.EnteredById != dto.ForMemberId
            ? $"{byName} logged {pct}% for {forName} on {t.Title}"
            : $"{byName} updated {t.Title} to {pct}%";
        _db.ActivityLogs.Add(new ActivityLog { Date = TodayStr(), Text = msg });

        await _db.SaveChangesAsync();
        return Ok(new { task = t, log });
    }
}
