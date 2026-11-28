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
        string Name,
        string Username,
        string Email,
        string Role,
        string SystemRole,
        string Color,
        string Password,
        Dictionary<string, string>? ModuleAccess
    );

    public record UserUpdateDto(
        string Name,
        string Username,
        string Email,
        string Role,
        string SystemRole,
        string Color,
        bool IsActive,
        string? NewPassword,
        Dictionary<string, string>? ModuleAccess
    );

    private static Dictionary<string, string> NormalizeAccess(string systemRole, Dictionary<string, string>? input)
    {
        if (string.Equals(systemRole, "Admin", StringComparison.OrdinalIgnoreCase))
            return DbSeeder.DefaultModuleAccess("Admin");

        var baseMap = DbSeeder.DefaultModuleAccess(systemRole);
        if (input == null) return baseMap;
        foreach (var mod in DbSeeder.AllModules)
        {
            if (input.TryGetValue(mod, out var level) && (level == "none" || level == "view" || level == "full"))
                baseMap[mod] = level;
        }
        return baseMap;
    }

    [HttpGet]
    public async Task<IActionResult> GetUsers() =>
        Ok(await _db.TeamMembers.OrderBy(u => u.Name).ToListAsync());

    [HttpPost]
    public async Task<IActionResult> CreateUser([FromBody] UserCreateDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Name) || string.IsNullOrWhiteSpace(dto.Username))
            return BadRequest(new { error = "Name and username are required." });

        if (string.IsNullOrWhiteSpace(dto.Password) || dto.Password.Length < 4)
            return BadRequest(new { error = "Password must be at least 4 characters." });

        var uname = dto.Username.Trim().ToLowerInvariant();
        if (await _db.TeamMembers.AnyAsync(u => u.Username.ToLower() == uname))
            return BadRequest(new { error = $"Username '{uname}' is already taken." });

        var sysRole = string.IsNullOrWhiteSpace(dto.SystemRole) ? "Member" : dto.SystemRole.Trim();
        var user = new TeamMember
        {
            Id = NewId(),
            Name = dto.Name.Trim(),
            Username = uname,
            Email = (dto.Email ?? "").Trim(),
            Role = string.IsNullOrWhiteSpace(dto.Role) ? "Team member" : dto.Role.Trim(),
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
    public async Task<IActionResult> UpdateUser(string id, [FromBody] UserUpdateDto dto)
    {
        var user = await _db.TeamMembers.FindAsync(id);
        if (user == null) return NotFound();

        var uname = (dto.Username ?? user.Username).Trim().ToLowerInvariant();
        if (await _db.TeamMembers.AnyAsync(u => u.Id != id && u.Username.ToLower() == uname))
            return BadRequest(new { error = $"Username '{uname}' is already taken." });

        // Prevent removing/deactivating the last active Admin
        if (user.SystemRole == "Admin" && (!dto.IsActive || dto.SystemRole != "Admin"))
        {
            var otherAdmins = await _db.TeamMembers.CountAsync(u => u.Id != id && u.SystemRole == "Admin" && u.IsActive);
            if (otherAdmins == 0)
                return BadRequest(new { error = "At least one active Admin account is required." });
        }

        user.Name = dto.Name.Trim();
        user.Username = uname;
        user.Email = (dto.Email ?? "").Trim();
        user.Role = string.IsNullOrWhiteSpace(dto.Role) ? user.Role : dto.Role.Trim();
        user.SystemRole = string.IsNullOrWhiteSpace(dto.SystemRole) ? user.SystemRole : dto.SystemRole.Trim();
        user.Color = string.IsNullOrWhiteSpace(dto.Color) ? user.Color : dto.Color.Trim();
        user.IsActive = dto.IsActive;
        user.ModuleAccess = NormalizeAccess(user.SystemRole, dto.ModuleAccess ?? user.ModuleAccess);

        if (!string.IsNullOrWhiteSpace(dto.NewPassword))
        {
            if (dto.NewPassword.Length < 4)
                return BadRequest(new { error = "New password must be at least 4 characters." });
            user.PasswordHash = PasswordHasher.Hash(dto.NewPassword);
        }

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
