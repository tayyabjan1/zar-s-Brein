using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ZarsErp.Api.Data;
using ZarsErp.Api.Models;

namespace ZarsErp.Api.Controllers;

[ApiController]
[Route("api/products")]
public class ProductsController : ControllerBase
{
    private readonly ZarsErpDbContext _db;
    public ProductsController(ZarsErpDbContext db) => _db = db;

    private static string NewId() => "prd" + Guid.NewGuid().ToString("N")[..7];
    private static string TodayStr() => DateTime.Today.ToString("yyyy-MM-dd");

    [HttpGet]
    public async Task<IActionResult> GetProducts() => Ok(await _db.Products.ToListAsync());

    [HttpPost]
    public async Task<IActionResult> CreateProduct([FromBody] Product product)
    {
        if (string.IsNullOrWhiteSpace(product.Name))
            return BadRequest(new { error = "Product name is required." });

        product.Id = NewId();
        product.CreatedDate = string.IsNullOrWhiteSpace(product.CreatedDate) ? TodayStr() : product.CreatedDate;
        product.Features ??= new();
        product.Images ??= new();
        product.Status = string.IsNullOrWhiteSpace(product.Status) ? "Active" : product.Status;

        _db.Products.Add(product);
        _db.ActivityLogs.Add(new ActivityLog { Date = TodayStr(), Text = $"Product added: {product.Name}" });
        await _db.SaveChangesAsync();
        return Ok(product);
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateProduct(string id, [FromBody] Product input)
    {
        var p = await _db.Products.FindAsync(id);
        if (p == null) return NotFound();

        p.Name = input.Name.Trim();
        p.Category = input.Category ?? "Software";
        p.Price = input.Price;
        p.Status = input.Status ?? "Active";
        p.Tagline = input.Tagline ?? "";
        p.Description = input.Description ?? "";
        p.Features = input.Features ?? new();
        p.Images = input.Images ?? new();
        p.VideoUrl = input.VideoUrl ?? "";

        await _db.SaveChangesAsync();
        return Ok(p);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteProduct(string id)
    {
        var p = await _db.Products.FindAsync(id);
        if (p == null) return NotFound();
        _db.Products.Remove(p);
        await _db.SaveChangesAsync();
        return NoContent();
    }
}
