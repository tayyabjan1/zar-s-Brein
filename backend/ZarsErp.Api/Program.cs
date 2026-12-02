using System.Text.Json;
using System.Threading.RateLimiting;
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

// SEC-12: Rate limiting per IP (strict on login, standard on general API)
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(ctx =>
    {
        var path = ctx.Request.Path.Value ?? "";
        var ip = ctx.Request.Headers["X-Forwarded-For"].FirstOrDefault()?.Split(',')[0].Trim()
                 ?? ctx.Connection.RemoteIpAddress?.ToString()
                 ?? "unknown";

        if (path.Equals("/api/auth/login", StringComparison.OrdinalIgnoreCase))
        {
            return RateLimitPartition.GetFixedWindowLimiter(
                $"login:{ip}",
                _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = 10,
                    Window = TimeSpan.FromMinutes(1),
                    QueueLimit = 0,
                });
        }

        if (path.StartsWith("/api/", StringComparison.OrdinalIgnoreCase))
        {
            return RateLimitPartition.GetFixedWindowLimiter(
                $"api:{ip}",
                _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = 180,
                    Window = TimeSpan.FromMinutes(1),
                    QueueLimit = 0,
                });
        }

        return RateLimitPartition.GetNoLimiter("static");
    });
});

// SEC-23: Explicit CORS allowlist (no wildcard * on authenticated APIs)
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy.WithOrigins(
                "https://zarsbrain.zarstech.com",
                "http://localhost:5270",
                "http://127.0.0.1:5270",
                "http://localhost:5173",
                "http://localhost:8080")
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});

var app = builder.Build();

// Initialize DB & seed data if empty
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<ZarsErpDbContext>();
    await db.Database.EnsureCreatedAsync();
    await DbSeeder.EnsureAuthSchemaAsync(db);
    await DbSeeder.SeedAsync(db);
}

// SEC-26: Hide stack traces & SQL details in production error responses
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler(errApp =>
    {
        errApp.Run(async ctx =>
        {
            ctx.Response.StatusCode = StatusCodes.Status500InternalServerError;
            ctx.Response.ContentType = "application/json";
            await ctx.Response.WriteAsync("{\"error\":\"An internal server error occurred.\"}");
        });
    });
}

// SEC-24: Essential HTTP security headers
app.Use(async (ctx, next) =>
{
    ctx.Response.Headers["X-Content-Type-Options"] = "nosniff";
    ctx.Response.Headers["X-Frame-Options"] = "SAMEORIGIN";
    ctx.Response.Headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
    ctx.Response.Headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";
    await next();
});

app.UseCors();
app.UseRateLimiter();

// SEC-07, SEC-10, SEC-11: Server-side authentication & per-module RBAC enforcement on all /api/* routes
app.Use(async (ctx, next) =>
{
    var path = ctx.Request.Path.Value ?? "";
    if (!path.StartsWith("/api/", StringComparison.OrdinalIgnoreCase) ||
        HttpMethods.IsOptions(ctx.Request.Method) ||
        path.Equals("/api/health", StringComparison.OrdinalIgnoreCase) ||
        path.Equals("/api/app/version", StringComparison.OrdinalIgnoreCase) ||
        path.Equals("/api/auth/login", StringComparison.OrdinalIgnoreCase))
    {
        await next();
        return;
    }

    var authHeader = ctx.Request.Headers["Authorization"].FirstOrDefault();
    if (string.IsNullOrWhiteSpace(authHeader) || !authHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
    {
        ctx.Response.StatusCode = StatusCodes.Status401Unauthorized;
        ctx.Response.ContentType = "application/json";
        await ctx.Response.WriteAsync("{\"error\":\"Authentication required.\"}");
        return;
    }

    var token = authHeader["Bearer ".Length..].Trim();
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<ZarsErpDbContext>();
    var session = await db.UserSessions.FirstOrDefaultAsync(s => s.Token == token);
    if (session == null || session.ExpiresAt < DateTime.UtcNow)
    {
        ctx.Response.StatusCode = StatusCodes.Status401Unauthorized;
        ctx.Response.ContentType = "application/json";
        await ctx.Response.WriteAsync("{\"error\":\"Session expired. Please sign in again.\"}");
        return;
    }

    var user = await db.TeamMembers.FindAsync(session.UserId);
    if (user == null || !user.IsActive)
    {
        ctx.Response.StatusCode = StatusCodes.Status401Unauthorized;
        ctx.Response.ContentType = "application/json";
        await ctx.Response.WriteAsync("{\"error\":\"Account is inactive.\"}");
        return;
    }

    var isAdmin = string.Equals(user.SystemRole, "Admin", StringComparison.OrdinalIgnoreCase);
    ctx.Items["CurrentUser"] = user;

    // Admin-only destructive/system endpoints
    if (!isAdmin && (
        path.StartsWith("/api/workspace/reset", StringComparison.OrdinalIgnoreCase) ||
        path.StartsWith("/api/workspace/clear", StringComparison.OrdinalIgnoreCase) ||
        path.StartsWith("/api/workspace/settings", StringComparison.OrdinalIgnoreCase) ||
        path.StartsWith("/api/app/push-update", StringComparison.OrdinalIgnoreCase)))
    {
        ctx.Response.StatusCode = StatusCodes.Status403Forbidden;
        ctx.Response.ContentType = "application/json";
        await ctx.Response.WriteAsync("{\"error\":\"Admin access required.\"}");
        return;
    }

    // Per-module RBAC check for non-admin users
    if (!isAdmin && !path.StartsWith("/api/auth/", StringComparison.OrdinalIgnoreCase) &&
        !path.Equals("/api/workspace", StringComparison.OrdinalIgnoreCase))
    {
        string? mod = null;
        if (path.StartsWith("/api/leads", StringComparison.OrdinalIgnoreCase) || path.StartsWith("/api/stages", StringComparison.OrdinalIgnoreCase)) mod = "leads";
        else if (path.StartsWith("/api/payments", StringComparison.OrdinalIgnoreCase) || path.StartsWith("/api/expenses", StringComparison.OrdinalIgnoreCase) || path.StartsWith("/api/channels", StringComparison.OrdinalIgnoreCase)) mod = "finance";
        else if (path.StartsWith("/api/projects", StringComparison.OrdinalIgnoreCase) || path.StartsWith("/api/tasks", StringComparison.OrdinalIgnoreCase)) mod = "projects";
        else if (path.StartsWith("/api/quotes", StringComparison.OrdinalIgnoreCase)) mod = "quotes";
        else if (path.StartsWith("/api/proposals", StringComparison.OrdinalIgnoreCase)) mod = "proposals";
        else if (path.StartsWith("/api/goals", StringComparison.OrdinalIgnoreCase)) mod = "goals";
        else if (path.StartsWith("/api/products", StringComparison.OrdinalIgnoreCase)) mod = "products";
        else if (path.StartsWith("/api/users", StringComparison.OrdinalIgnoreCase)) mod = "users";

        if (mod != null)
        {
            var level = user.ModuleAccess != null && user.ModuleAccess.TryGetValue(mod, out var lv) ? lv : "none";
            var isRead = HttpMethods.IsGet(ctx.Request.Method);
            var allowed = level == "full" || (level == "view" && isRead);
            if (!allowed)
            {
                ctx.Response.StatusCode = StatusCodes.Status403Forbidden;
                ctx.Response.ContentType = "application/json";
                await ctx.Response.WriteAsync("{\"error\":\"You do not have permission for this module.\"}");
                return;
            }
        }
    }

    await next();
});

// SEC-31: Swagger disabled in Production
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
