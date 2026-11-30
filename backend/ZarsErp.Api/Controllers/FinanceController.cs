using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ZarsErp.Api.Data;
using ZarsErp.Api.Models;

namespace ZarsErp.Api.Controllers;

[ApiController]
[Route("api")]
public class FinanceController : ControllerBase
{
    private readonly ZarsErpDbContext _db;
    public FinanceController(ZarsErpDbContext db) => _db = db;

    private static string NewId(string prefix) => prefix + Guid.NewGuid().ToString("N")[..8];
    private static string TodayStr() => DateTime.Today.ToString("yyyy-MM-dd");

    // --- Payments ---
    [HttpGet("payments")]
    public async Task<IActionResult> GetPayments() => Ok(await _db.Payments.ToListAsync());

    [HttpPost("payments")]
    public async Task<IActionResult> CreatePayment([FromBody] Payment payment)
    {
        if (payment.Amount <= 0) return BadRequest(new { error = "Amount must be greater than zero." });
        if (!string.IsNullOrWhiteSpace(payment.AttachmentData))
        {
            if (payment.AttachmentData.Length > 7_000_000)
                return BadRequest(new { error = "Attachment exceeds maximum size of 5 MB." });
            var validMime =
                payment.AttachmentData.StartsWith("data:image/png;base64,", StringComparison.OrdinalIgnoreCase) ||
                payment.AttachmentData.StartsWith("data:image/jpeg;base64,", StringComparison.OrdinalIgnoreCase) ||
                payment.AttachmentData.StartsWith("data:image/jpg;base64,", StringComparison.OrdinalIgnoreCase) ||
                payment.AttachmentData.StartsWith("data:image/webp;base64,", StringComparison.OrdinalIgnoreCase) ||
                payment.AttachmentData.StartsWith("data:image/gif;base64,", StringComparison.OrdinalIgnoreCase) ||
                payment.AttachmentData.StartsWith("data:application/pdf;base64,", StringComparison.OrdinalIgnoreCase);
            if (!validMime)
                return BadRequest(new { error = "Only PNG, JPEG, WebP, GIF, and PDF receipts are allowed." });
        }
        payment.Id = NewId("y");
        payment.Date = string.IsNullOrWhiteSpace(payment.Date) ? TodayStr() : payment.Date;
        if (string.IsNullOrWhiteSpace(payment.LeadId)) payment.LeadId = null;

        _db.Payments.Add(payment);

        var settings = await _db.Settings.FirstOrDefaultAsync();
        var cur = settings?.CurrencySymbol ?? "Rs";
        var clientLabel = string.IsNullOrWhiteSpace(payment.ClientName) ? "client" : payment.ClientName;

        if (!string.IsNullOrWhiteSpace(payment.LeadId))
        {
            var lead = await _db.Leads.FindAsync(payment.LeadId);
            if (lead != null)
            {
                clientLabel = lead.Company;
                _db.LeadActivities.Add(new LeadActivity
                {
                    LeadId = lead.Id,
                    Date = TodayStr(),
                    Text = $"Payment received: {cur} {payment.Amount:N0}"
                });

                // Auto-advance lead to "Payment received" stage if fully paid and already won
                var stages = await _db.LeadStages.OrderBy(s => s.SortOrder).ToListAsync();
                var paidStage = stages.FirstOrDefault(s => s.Tag == "paid");
                var currentStage = stages.FirstOrDefault(s => s.Id == lead.StageId);
                if (paidStage != null && currentStage != null && currentStage.Kind == "won" && currentStage.SortOrder < paidStage.SortOrder)
                {
                    var prevPaid = await _db.Payments.Where(p => p.LeadId == lead.Id).SumAsync(p => p.Amount);
                    if (prevPaid + payment.Amount >= lead.Value)
                    {
                        lead.StageId = paidStage.Id;
                        _db.LeadActivities.Add(new LeadActivity { LeadId = lead.Id, Date = TodayStr(), Text = $"Moved to {paidStage.Name}" });
                    }
                }
            }
        }

        _db.ActivityLogs.Add(new ActivityLog
        {
            Date = TodayStr(),
            Text = $"Payment of {cur} {payment.Amount:N0} received from {clientLabel}"
        });

        await _db.SaveChangesAsync();
        return Ok(payment);
    }

    [HttpDelete("payments/{id}")]
    public async Task<IActionResult> DeletePayment(string id)
    {
        var p = await _db.Payments.FindAsync(id);
        if (p == null) return NotFound();
        _db.Payments.Remove(p);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // --- Expenses ---
    [HttpGet("expenses")]
    public async Task<IActionResult> GetExpenses() => Ok(await _db.Expenses.ToListAsync());

    [HttpPost("expenses")]
    public async Task<IActionResult> CreateExpense([FromBody] Expense exp)
    {
        exp.Id = NewId("e");
        exp.Date = string.IsNullOrWhiteSpace(exp.Date) ? TodayStr() : exp.Date;
        _db.Expenses.Add(exp);
        await _db.SaveChangesAsync();
        return Ok(exp);
    }

    [HttpPut("expenses/{id}")]
    public async Task<IActionResult> UpdateExpense(string id, [FromBody] Expense input)
    {
        var e = await _db.Expenses.FindAsync(id);
        if (e == null) return NotFound();
        e.Category = input.Category;
        e.Description = input.Description;
        e.Amount = input.Amount;
        e.Date = input.Date;
        await _db.SaveChangesAsync();
        return Ok(e);
    }

    [HttpDelete("expenses/{id}")]
    public async Task<IActionResult> DeleteExpense(string id)
    {
        var e = await _db.Expenses.FindAsync(id);
        if (e == null) return NotFound();
        _db.Expenses.Remove(e);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // --- Marketing Channels ---
    [HttpGet("channels")]
    public async Task<IActionResult> GetChannels() => Ok(await _db.MarketingChannels.ToListAsync());

    [HttpPost("channels")]
    public async Task<IActionResult> CreateChannel([FromBody] MarketingChannel ch)
    {
        ch.Id = NewId("c");
        _db.MarketingChannels.Add(ch);
        await _db.SaveChangesAsync();
        return Ok(ch);
    }

    [HttpPut("channels/{id}")]
    public async Task<IActionResult> UpdateChannel(string id, [FromBody] MarketingChannel input)
    {
        var c = await _db.MarketingChannels.FindAsync(id);
        if (c == null) return NotFound();
        c.Name = input.Name;
        c.Budget = input.Budget;
        c.Spent = input.Spent;
        c.LeadsGenerated = input.LeadsGenerated;
        await _db.SaveChangesAsync();
        return Ok(c);
    }

    [HttpDelete("channels/{id}")]
    public async Task<IActionResult> DeleteChannel(string id)
    {
        var c = await _db.MarketingChannels.FindAsync(id);
        if (c == null) return NotFound();
        _db.MarketingChannels.Remove(c);
        await _db.SaveChangesAsync();
        return NoContent();
    }
}
