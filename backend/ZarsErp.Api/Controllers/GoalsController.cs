using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ZarsErp.Api.Data;
using ZarsErp.Api.Models;

namespace ZarsErp.Api.Controllers;

[ApiController]
[Route("api/goals")]
public class GoalsController : ControllerBase
{
    private readonly ZarsErpDbContext _db;
    public GoalsController(ZarsErpDbContext db) => _db = db;

    private static string NewId(string prefix) => prefix + Guid.NewGuid().ToString("N")[..8];

    [HttpGet]
    public async Task<IActionResult> GetGoals() => Ok(await _db.Goals.ToListAsync());

    [HttpPost]
    public async Task<IActionResult> CreateGoal([FromBody] Goal goal)
    {
        goal.Id = NewId("g");
        _db.Goals.Add(goal);
        await _db.SaveChangesAsync();
        return Ok(goal);
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateGoal(string id, [FromBody] Goal input)
    {
        var g = await _db.Goals.FindAsync(id);
        if (g == null) return NotFound();
        g.Name = input.Name;
        g.Metric = input.Metric;
        g.Target = input.Target;
        g.ManualAchieved = input.ManualAchieved;
        g.StartDate = input.StartDate;
        g.EndDate = input.EndDate;
        g.Color = input.Color;
        g.OwnerId = input.OwnerId;
        await _db.SaveChangesAsync();
        return Ok(g);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteGoal(string id)
    {
        var g = await _db.Goals.FindAsync(id);
        if (g == null) return NotFound();
        _db.Goals.Remove(g);
        await _db.SaveChangesAsync();
        return NoContent();
    }
}
