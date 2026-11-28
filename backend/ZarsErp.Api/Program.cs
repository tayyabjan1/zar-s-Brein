using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using ZarsErp.Api.Data;

var builder = WebApplication.CreateBuilder(args);

// Ensure local SQLite data directory exists
var dbPath = Path.Combine(AppContext.BaseDirectory, "data", "zarserp.db");
var connStr = builder.Configuration.GetConnectionString("DefaultConnection");
if (string.IsNullOrWhiteSpace(connStr))
{
    Directory.CreateDirectory(Path.GetDirectoryName(dbPath)!);
    connStr = $"Data Source={dbPath}";
}
else if (connStr.StartsWith("Data Source=", StringComparison.OrdinalIgnoreCase))
{
    var filePart = connStr["Data Source=".Length..].Trim();
    if (!Path.IsPathRooted(filePart))
    {
        var full = Path.Combine(builder.Environment.ContentRootPath, filePart);
        Directory.CreateDirectory(Path.GetDirectoryName(full)!);
        connStr = $"Data Source={full}";
    }
}

builder.Services.AddDbContext<ZarsErpDbContext>(opt => opt.UseSqlite(connStr));

builder.Services.AddControllers()
    .AddJsonOptions(o =>
    {
        o.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    });

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// Open CORS for desktop Electron shell, local dev, and future mobile/web clients
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy.AllowAnyOrigin()
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});

var app = builder.Build();

// Initialize DB & seed sample ZarsTech data if empty
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<ZarsErpDbContext>();
    await db.Database.EnsureCreatedAsync();
    await DbSeeder.EnsureAuthSchemaAsync(db);
    await DbSeeder.SeedAsync(db);
}

app.UseCors();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

// Serve static frontend build if bundled in wwwroot (including .apk downloads)
var contentTypes = new Microsoft.AspNetCore.StaticFiles.FileExtensionContentTypeProvider();
contentTypes.Mappings[".apk"] = "application/vnd.android.package-archive";
app.UseDefaultFiles();
app.UseStaticFiles(new StaticFileOptions { ContentTypeProvider = contentTypes });

app.MapControllers();

app.Run();
