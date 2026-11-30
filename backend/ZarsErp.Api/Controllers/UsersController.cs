using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ZarsErp.Api.Data;
using ZarsErp.Api.Models;
using ZarsErp.Api.Services;

namespace ZarsErp.Api.Controllers;

[ApiController]
[Route("api/users")]
public class UsersController : ControllerBase
{
    private readonly ZarsErpDbContext _db;
    public UsersController(ZarsErpDbContext db) => _db = db;

    private static string NewId() => "u" + Guid.NewGuid().ToString("N")[..7];
    private static string TodayStr() => DateTime.Today.ToString("yyyy-MM-dd");

    public record UserCreateDto(
        string? Name,
        string? Username,
        string? Email,
        string? Role,
        string? Department,
        string? SystemRole,
        string? Color,
        string? Password,
        Dictionary<string, string>? ModuleAccess
    );

    public record UserUpdateDto(
        string? Name,
        string? Username,
        string? Email,
        string? Role,
        string? Department,
        string? SystemRole,
        string? Color,
        bool? IsActive,
        string? NewPassword,
        Dictionary<string, string>? ModuleAccess
    );

    private static string NormalizeSystemRole(string? role, string fallback = "Member")
    {
        if (string.IsNullOrWhiteSpace(role)) return fallback;
        var r = role.Trim();
        if (string.Equals(r, "Admin", StringComparison.OrdinalIgnoreCase)) return "Admin";
        if (string.Equals(r, "Manager", StringComparison.OrdinalIgnoreCase)) return "Manager";
        if (string.Equals(r, "Member", StringComparison.OrdinalIgnoreCase)) return "Member";
        return r;
    }

    private static Dictionary<string, string> NormalizeAccess(string systemRole, Dictionary<string, string>? input)
    {
        if (string.Equals(systemRole, "Admin", StringComparison.OrdinalIgnoreCase))
            return DbSeeder.DefaultModuleAccess("Admin");

        var baseMap = DbSeeder.DefaultModuleAccess(systemRole);
        if (input == null) return baseMap;

        var ciInput = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (var kv in input)
        {
            if (!string.IsNullOrWhiteSpace(kv.Key) && kv.Value != null)
                ciInput[kv.Key.Trim()] = kv.Value.Trim().ToLowerInvariant();
        }

        foreach (var mod in DbSeeder.AllModules)
        {
            if (ciInput.TryGetValue(mod, out var level) && (level == "none" || level == "view" || level == "full"))
                baseMap[mod] = level;
        }
        return baseMap;
    }

    [HttpGet]
    public async Task<IActionResult> GetUsers() =>
        Ok(await _db.TeamMembers.OrderBy(u => u.Name).ToListAsync());

    [HttpPost]
    public async Task<IActionResult> CreateUser([FromBody] UserCreateDto? dto)
    {
        if (dto == null || string.IsNullOrWhiteSpace(dto.Name) || string.IsNullOrWhiteSpace(dto.Username))
            return BadRequest(new { error = "Name and username are required." });

        if (string.IsNullOrWhiteSpace(dto.Password) || dto.Password.Length < 4)
            return BadRequest(new { error = "Password must be at least 4 characters." });

        var uname = dto.Username.Trim().ToLowerInvariant();
        var email = (dto.Email ?? "").Trim().ToLowerInvariant();

        var existing = await _db.TeamMembers.AsNoTracking().ToListAsync();
        if (existing.Any(u => string.Equals(u.Username?.Trim(), uname, StringComparison.OrdinalIgnoreCase)))
            return BadRequest(new { error = $"Username '{uname}' is already taken." });

        if (!string.IsNullOrWhiteSpace(email) &&
            existing.Any(u => string.Equals(u.Email?.Trim(), email, StringComparison.OrdinalIgnoreCase)))
            return BadRequest(new { error = $"Email '{email}' is already in use." });

        var sysRole = NormalizeSystemRole(dto.SystemRole, "Member");
        var user = new TeamMember
        {
            Id = NewId(),
            Name = dto.Name.Trim(),
            Username = uname,
            Email = email,
            Role = string.IsNullOrWhiteSpace(dto.Role) ? "Team member" : dto.Role.Trim(),
            Department = string.IsNullOrWhiteSpace(dto.Department) ? "General" : dto.Department.Trim(),
            SystemRole = sysRole,
            Color = string.IsNullOrWhiteSpace(dto.Color) ? "#0071e3" : dto.Color.Trim(),
            PasswordHash = PasswordHasher.Hash(dto.Password),
            IsActive = true,
            ModuleAccess = NormalizeAccess(sysRole, dto.ModuleAccess)
        };

        _db.TeamMembers.Add(user);
        _db.ActivityLogs.Add(new ActivityLog { Date = TodayStr(), Text = $"New user added: {user.Name} ({user.SystemRole})" });
        await _db.SaveChangesAsync();
        return Ok(user);
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateUser(string id, [FromBody] UserUpdateDto? dto)
    {
        if (dto == null) return BadRequest(new { error = "Invalid request." });

        var user = await _db.TeamMembers.FindAsync(id);
        if (user == null) return NotFound();

        var uname = (string.IsNullOrWhiteSpace(dto.Username) ? user.Username : dto.Username).Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(uname))
            return BadRequest(new { error = "Username is required." });

        var email = dto.Email == null ? (user.Email ?? "").Trim().ToLowerInvariant() : dto.Email.Trim().ToLowerInvariant();
        var targetRole = NormalizeSystemRole(dto.SystemRole, user.SystemRole);
        var targetActive = dto.IsActive ?? user.IsActive;

        var existing = await _db.TeamMembers.AsNoTracking().ToListAsync();
        if (existing.Any(u => u.Id != id && string.Equals(u.Username?.Trim(), uname, StringComparison.OrdinalIgnoreCase)))
            return BadRequest(new { error = $"Username '{uname}' is already taken." });

        if (!string.IsNullOrWhiteSpace(email) &&
            existing.Any(u => u.Id != id && string.Equals(u.Email?.Trim(), email, StringComparison.OrdinalIgnoreCase)))
            return BadRequest(new { error = $"Email '{email}' is already in use." });

        // Prevent removing/deactivating the last active Admin
        if (string.Equals(user.SystemRole, "Admin", StringComparison.OrdinalIgnoreCase) &&
            (!targetActive || !string.Equals(targetRole, "Admin", StringComparison.OrdinalIgnoreCase)))
        {
            var otherAdmins = existing.Count(u => u.Id != id && string.Equals(u.SystemRole, "Admin", StringComparison.OrdinalIgnoreCase) && u.IsActive);
            if (otherAdmins == 0)
                return BadRequest(new { error = "At least one active Admin account is required." });
        }

        if (!string.IsNullOrWhiteSpace(dto.NewPassword))
        {
            if (dto.NewPassword.Length < 4)
                return BadRequest(new { error = "New password must be at least 4 characters." });
            user.PasswordHash = PasswordHasher.Hash(dto.NewPassword);
        }

        user.Name = string.IsNullOrWhiteSpace(dto.Name) ? user.Name : dto.Name.Trim();
        user.Username = uname;
        user.Email = email;
        user.Role = string.IsNullOrWhiteSpace(dto.Role) ? user.Role : dto.Role.Trim();
        user.Department = string.IsNullOrWhiteSpace(dto.Department) ? user.Department : dto.Department.Trim();
        user.SystemRole = targetRole;
        user.Color = string.IsNullOrWhiteSpace(dto.Color) ? user.Color : dto.Color.Trim();
        user.IsActive = targetActive;
        user.ModuleAccess = NormalizeAccess(user.SystemRole, dto.ModuleAccess ?? user.ModuleAccess);

        // Revoke sessions if user was deactivated
        if (!user.IsActive)
        {
            var sessions = await _db.UserSessions.Where(s => s.UserId == id).ToListAsync();
            _db.UserSessions.RemoveRange(sessions);
        }

        await _db.SaveChangesAsync();
        return Ok(user);
    }

    [HttpPatch("{id}/toggle-active")]
    public async Task<IActionResult> ToggleActive(string id)
    {
        var user = await _db.TeamMembers.FindAsync(id);
        if (user == null) return NotFound();

        if (user.IsActive && user.SystemRole == "Admin")
        {
            var otherAdmins = await _db.TeamMembers.CountAsync(u => u.Id != id && u.SystemRole == "Admin" && u.IsActive);
            if (otherAdmins == 0)
                return BadRequest(new { error = "Cannot deactivate the only active Admin." });
        }

        user.IsActive = !user.IsActive;
        if (!user.IsActive)
        {
            var sessions = await _db.UserSessions.Where(s => s.UserId == id).ToListAsync();
            _db.UserSessions.RemoveRange(sessions);
        }

        await _db.SaveChangesAsync();
        return Ok(user);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteUser(string id)
    {
        var user = await _db.TeamMembers.FindAsync(id);
        if (user == null) return NotFound();

        if (user.SystemRole == "Admin")
        {
            var otherAdmins = await _db.TeamMembers.CountAsync(u => u.Id != id && u.SystemRole == "Admin" && u.IsActive);
            if (otherAdmins == 0)
                return BadRequest(new { error = "Cannot delete the only active Admin." });
        }

        var sessions = await _db.UserSessions.Where(s => s.UserId == id).ToListAsync();
        _db.UserSessions.RemoveRange(sessions);
        _db.TeamMembers.Remove(user);
        await _db.SaveChangesAsync();
        return NoContent();
    }
}
