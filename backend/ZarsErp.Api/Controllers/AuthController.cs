using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ZarsErp.Api.Data;
using ZarsErp.Api.Models;
using ZarsErp.Api.Services;

namespace ZarsErp.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly ZarsErpDbContext _db;
    public AuthController(ZarsErpDbContext db) => _db = db;

    private string? GetBearerToken()
    {
        var h = Request.Headers.Authorization.ToString();
        if (h.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
            return h["Bearer ".Length..].Trim();
        return null;
    }

    public record LoginDto(string UsernameOrEmail, string Password);
    public record ChangePasswordDto(string CurrentPassword, string NewPassword);

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.UsernameOrEmail) || string.IsNullOrWhiteSpace(dto.Password))
            return BadRequest(new { error = "Please enter both username/email and password." });

        var idKey = dto.UsernameOrEmail.Trim().ToLowerInvariant();
        var user = await _db.TeamMembers.FirstOrDefaultAsync(
            u => u.Username.ToLower() == idKey || u.Email.ToLower() == idKey
        );

        if (user == null || !PasswordHasher.Verify(dto.Password, user.PasswordHash))
            return Unauthorized(new { error = "Invalid username or password." });

        if (!user.IsActive)
            return Unauthorized(new { error = "This account has been deactivated. Contact an administrator." });

        user.LastLoginAt = DateTime.UtcNow;
        var session = new UserSession
        {
            Token = PasswordHasher.GenerateToken(),
            UserId = user.Id,
            CreatedAt = DateTime.UtcNow,
            ExpiresAt = DateTime.UtcNow.AddDays(30)
        };
        _db.UserSessions.Add(session);
        await _db.SaveChangesAsync();

        return Ok(new { token = session.Token, user });
    }

    [HttpGet("me")]
    public async Task<IActionResult> Me()
    {
        var token = GetBearerToken();
        if (string.IsNullOrWhiteSpace(token)) return Unauthorized(new { error = "Not signed in." });

        var session = await _db.UserSessions.FirstOrDefaultAsync(s => s.Token == token);
        if (session == null || session.ExpiresAt < DateTime.UtcNow)
            return Unauthorized(new { error = "Session expired. Please sign in again." });

        var user = await _db.TeamMembers.FindAsync(session.UserId);
        if (user == null || !user.IsActive)
            return Unauthorized(new { error = "Account unavailable." });

        return Ok(user);
    }

    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        var token = GetBearerToken();
        if (!string.IsNullOrWhiteSpace(token))
        {
            var session = await _db.UserSessions.FindAsync(token);
            if (session != null)
            {
                _db.UserSessions.Remove(session);
                await _db.SaveChangesAsync();
            }
        }
        return NoContent();
    }

    [HttpPost("change-password")]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto dto)
    {
        var token = GetBearerToken();
        if (string.IsNullOrWhiteSpace(token)) return Unauthorized(new { error = "Not signed in." });

        var session = await _db.UserSessions.FirstOrDefaultAsync(s => s.Token == token && s.ExpiresAt >= DateTime.UtcNow);
        if (session == null) return Unauthorized(new { error = "Session expired." });

        var user = await _db.TeamMembers.FindAsync(session.UserId);
        if (user == null) return Unauthorized();

        if (!PasswordHasher.Verify(dto.CurrentPassword ?? "", user.PasswordHash))
            return BadRequest(new { error = "Current password is incorrect." });

        if (string.IsNullOrWhiteSpace(dto.NewPassword) || dto.NewPassword.Length < 4)
            return BadRequest(new { error = "New password must be at least 4 characters." });

        user.PasswordHash = PasswordHasher.Hash(dto.NewPassword);
        await _db.SaveChangesAsync();
        return Ok(new { ok = true });
    }
}
