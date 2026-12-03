using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ZarsErp.Api.Data;
using ZarsErp.Api.Models;

namespace ZarsErp.Api.Controllers;

[ApiController]
[Route("api")]
public class DocumentsController : ControllerBase
{
    private readonly ZarsErpDbContext _db;
    public DocumentsController(ZarsErpDbContext db) => _db = db;

    private static string NewId(string prefix) => prefix + Guid.NewGuid().ToString("N")[..8];
    private static string TodayStr() => DateTime.Today.ToString("yyyy-MM-dd");

    public const string DefaultQuoteTerms = """
1. Quotation Validity: This quotation is valid for 15 days from the date of issuance.
2. Payment: Payment shall be made according to the agreed payment schedule. Work will commence upon receipt of the advance payment, where applicable.
3. Scope of Work: Only the services and features mentioned in this quotation are included. Additional requirements will be charged separately.
4. Delivery: Project timelines are subject to timely payments, client approvals and provision of required information.
5. Software Ownership: All proprietary software, source code and intellectual property remain the property of Zarstech unless otherwise agreed in writing.
6. Support & Maintenance: Technical support and maintenance are subject to the agreed package or service plan.
7. Cancellation & Refunds: Payments for completed work and activated licenses are non-refundable, except where required by applicable law or agreed in writing.
8. Acceptance: Approval of this quotation confirms acceptance of the proposed scope, pricing and terms.
""";

    private static decimal CalcQuoteTotal(Quotation q)
    {
        var sub = q.Items.Sum(i => i.Quantity * i.Rate);
        var disc = sub * q.DiscountPct / 100m;
        var tax = (sub - disc) * q.TaxPct / 100m;
        return sub - disc + tax;
    }

    // --- Quotations ---
    [HttpGet("quotations")]
    public async Task<IActionResult> GetQuotations() =>
        Ok(await _db.Quotations.Include(q => q.Items.OrderBy(i => i.SortOrder)).ToListAsync());

    public record CreateQuotationDto(string? LeadId);

    [HttpPost("quotations")]
    public async Task<IActionResult> CreateQuotation([FromBody] CreateQuotationDto? dto)
    {
        var settings = await _db.Settings.FirstOrDefaultAsync();
        if (settings == null)
        {
            settings = new WorkspaceSettings { Id = 1 };
            _db.Settings.Add(settings);
        }

        var leadId = dto?.LeadId;
        if (string.IsNullOrWhiteSpace(leadId))
            leadId = (await _db.Leads.FirstOrDefaultAsync())?.Id ?? "";

        var q = new Quotation
        {
            Id = NewId("q"),
            Number = $"Q-{settings.NextQuoteNumber++}",
            LeadId = leadId,
            Date = TodayStr(),
            ValidUntil = DateTime.Today.AddDays(15).ToString("yyyy-MM-dd"),
            Status = "Draft",
            DiscountPct = 0,
            TaxPct = 0,
            Notes = !string.IsNullOrWhiteSpace(settings.DefaultQuoteTerms) ? settings.DefaultQuoteTerms : DefaultQuoteTerms,
            Items = new() { new QuotationItem { Description = "", Quantity = 1, Rate = 0, SortOrder = 0 } }
        };

        _db.Quotations.Add(q);
        await _db.SaveChangesAsync();
        return Ok(q);
    }

    [HttpPut("quotations/{id}")]
    public async Task<IActionResult> UpdateQuotation(string id, [FromBody] Quotation input)
    {
        var q = await _db.Quotations.Include(x => x.Items).FirstOrDefaultAsync(x => x.Id == id);
        if (q == null) return NotFound();

        var oldStatus = q.Status;
        q.LeadId = input.LeadId;
        q.Date = input.Date;
        q.ValidUntil = input.ValidUntil;
        q.Status = input.Status;
        q.DiscountPct = input.DiscountPct;
        q.TaxPct = input.TaxPct;
        q.Notes = input.Notes ?? "";

        // Replace items cleanly
        _db.QuotationItems.RemoveRange(q.Items);
        q.Items = (input.Items ?? new()).Select((it, idx) => new QuotationItem
        {
            QuotationId = q.Id,
            Description = it.Description ?? "",
            Quantity = it.Quantity,
            Rate = it.Rate,
            Unit = it.Unit ?? "",
            SortOrder = idx
        }).ToList();

        string? stageMsg = null;
        if (oldStatus != q.Status && !string.IsNullOrWhiteSpace(q.LeadId))
        {
            var lead = await _db.Leads.FindAsync(q.LeadId);
            if (lead != null)
            {
                var stages = await _db.LeadStages.OrderBy(s => s.SortOrder).ToListAsync();
                var curStage = stages.FirstOrDefault(s => s.Id == lead.StageId);

                if (q.Status == "Sent")
                {
                    var quoteStage = stages.FirstOrDefault(s => s.Tag == "quote");
                    if (quoteStage != null && curStage != null && curStage.Kind == "open" && curStage.SortOrder < quoteStage.SortOrder)
                    {
                        lead.StageId = quoteStage.Id;
                        _db.LeadActivities.Add(new LeadActivity { LeadId = lead.Id, Date = TodayStr(), Text = $"Moved to {quoteStage.Name}" });
                        stageMsg = $"lead moved to {quoteStage.Name}";
                    }
                    _db.LeadActivities.Add(new LeadActivity { LeadId = lead.Id, Date = TodayStr(), Text = $"Quotation {q.Number} shared" });
                    _db.ActivityLogs.Add(new ActivityLog { Date = TodayStr(), Text = $"Quotation {q.Number} shared with {lead.Company}" });
                }
                else if (q.Status == "Accepted")
                {
                    lead.Value = Math.Round(CalcQuoteTotal(q));
                    var wonStage = stages.FirstOrDefault(s => s.Tag == "won");
                    if (wonStage != null && curStage != null && curStage.Kind != "won")
                    {
                        lead.StageId = wonStage.Id;
                        _db.LeadActivities.Add(new LeadActivity { LeadId = lead.Id, Date = TodayStr(), Text = $"Moved to {wonStage.Name}" });
                        stageMsg = $"deal marked {wonStage.Name}";
                    }
                    _db.ActivityLogs.Add(new ActivityLog { Date = TodayStr(), Text = $"{lead.Company} accepted {q.Number}" });
                }
            }
        }

        await _db.SaveChangesAsync();
        return Ok(new { quotation = q, stageMessage = stageMsg });
    }

    [HttpPost("quotations/{id}/duplicate")]
    public async Task<IActionResult> DuplicateQuotation(string id)
    {
        var orig = await _db.Quotations.Include(x => x.Items).FirstOrDefaultAsync(x => x.Id == id);
        if (orig == null) return NotFound();
        var settings = await _db.Settings.FirstOrDefaultAsync();
        if (settings == null) { settings = new WorkspaceSettings { Id = 1 }; _db.Settings.Add(settings); }

        var copy = new Quotation
        {
            Id = NewId("q"),
            Number = $"Q-{settings.NextQuoteNumber++}",
            LeadId = orig.LeadId,
            Date = TodayStr(),
            ValidUntil = DateTime.Today.AddDays(15).ToString("yyyy-MM-dd"),
            Status = "Draft",
            DiscountPct = orig.DiscountPct,
            TaxPct = orig.TaxPct,
            Notes = string.IsNullOrWhiteSpace(orig.Notes) ? DefaultQuoteTerms : orig.Notes,
            Items = orig.Items.OrderBy(i => i.SortOrder).Select((i, idx) => new QuotationItem
            {
                Description = i.Description,
                Quantity = i.Quantity,
                Rate = i.Rate,
                Unit = i.Unit,
                SortOrder = idx
            }).ToList()
        };
        _db.Quotations.Add(copy);
        await _db.SaveChangesAsync();
        return Ok(copy);
    }

    [HttpPost("quotations/{id}/to-proposal")]
    public async Task<IActionResult> QuotationToProposal(string id)
    {
        var q = await _db.Quotations.Include(x => x.Items).FirstOrDefaultAsync(x => x.Id == id);
        if (q == null) return NotFound();
        var settings = await _db.Settings.FirstOrDefaultAsync();
        if (settings == null) { settings = new WorkspaceSettings { Id = 1 }; _db.Settings.Add(settings); }

        var lead = await _db.Leads.FindAsync(q.LeadId);
        var company = lead?.Company ?? "The client";

        var p = new Proposal
        {
            Id = NewId("r"),
            Number = $"P-{settings.NextProposalNumber++}",
            Title = $"{company} — Solution Proposal",
            LeadId = q.LeadId,
            QuotationId = q.Id,
            Status = "Draft",
            Date = TodayStr(),
            Summary = $"{company} wants streamlined operations and real-time visibility. This proposal sets out the solution, schedule, and investment.",
            Scope = string.Join("\n", q.Items.OrderBy(i => i.SortOrder).Select(i => i.Description).Where(d => !string.IsNullOrWhiteSpace(d))),
            Timeline = "Week 1: Discovery & architecture sign-off\nWeeks 2–3: Implementation & installation\nWeek 4: Testing, training & handover",
            Terms = string.IsNullOrWhiteSpace(q.Notes) ? "50% advance, 40% on installation, 10% on handover." : q.Notes
        };
        _db.Proposals.Add(p);
        await _db.SaveChangesAsync();
        return Ok(p);
    }

    [HttpDelete("quotations/{id}")]
    public async Task<IActionResult> DeleteQuotation(string id)
    {
        var q = await _db.Quotations.FindAsync(id);
        if (q == null) return NotFound();
        _db.Quotations.Remove(q);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // --- Proposals ---
    [HttpGet("proposals")]
    public async Task<IActionResult> GetProposals() => Ok(await _db.Proposals.ToListAsync());

    [HttpPost("proposals")]
    public async Task<IActionResult> CreateProposal([FromBody] CreateQuotationDto? dto)
    {
        var settings = await _db.Settings.FirstOrDefaultAsync();
        if (settings == null) { settings = new WorkspaceSettings { Id = 1 }; _db.Settings.Add(settings); }

        var leadId = dto?.LeadId;
        if (string.IsNullOrWhiteSpace(leadId))
            leadId = (await _db.Leads.FirstOrDefaultAsync())?.Id ?? "";

        var p = new Proposal
        {
            Id = NewId("r"),
            Number = $"P-{settings.NextProposalNumber++}",
            Title = "New proposal",
            LeadId = leadId,
            QuotationId = null,
            Status = "Draft",
            Date = TodayStr(),
            Summary = "",
            Scope = "",
            Timeline = "",
            Terms = ""
        };
        _db.Proposals.Add(p);
        await _db.SaveChangesAsync();
        return Ok(p);
    }

    [HttpPut("proposals/{id}")]
    public async Task<IActionResult> UpdateProposal(string id, [FromBody] Proposal input)
    {
        var p = await _db.Proposals.FindAsync(id);
        if (p == null) return NotFound();

        var oldStatus = p.Status;
        p.Title = input.Title;
        p.LeadId = input.LeadId;
        p.QuotationId = string.IsNullOrWhiteSpace(input.QuotationId) ? null : input.QuotationId;
        p.Status = input.Status;
        p.Date = input.Date;
        p.Summary = input.Summary ?? "";
        p.Scope = input.Scope ?? "";
        p.Timeline = input.Timeline ?? "";
        p.Terms = input.Terms ?? "";

        if (oldStatus != p.Status && p.Status == "Sent" && !string.IsNullOrWhiteSpace(p.LeadId))
        {
            var lead = await _db.Leads.FindAsync(p.LeadId);
            if (lead != null)
            {
                _db.LeadActivities.Add(new LeadActivity { LeadId = lead.Id, Date = TodayStr(), Text = $"Proposal {p.Number} sent" });
                _db.ActivityLogs.Add(new ActivityLog { Date = TodayStr(), Text = $"Proposal {p.Number} sent to {lead.Company}" });
            }
        }

        await _db.SaveChangesAsync();
        return Ok(p);
    }

    [HttpDelete("proposals/{id}")]
    public async Task<IActionResult> DeleteProposal(string id)
    {
        var p = await _db.Proposals.FindAsync(id);
        if (p == null) return NotFound();
        _db.Proposals.Remove(p);
        await _db.SaveChangesAsync();
        return NoContent();
    }
}
