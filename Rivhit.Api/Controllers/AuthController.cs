using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Rivhit.Api.Models.Db;
using Rivhit.Api.Models.Results;
using Rivhit.Api.Services.Auth;
using System.Security.Claims;

namespace Rivhit.Api.Controllers
{
    [ApiController]
    [Route("/api/auth")]
    public class AuthController : ControllerBase
    {
        private readonly IAuthService _authService;

        public AuthController(IAuthService authService)
        {
            _authService = authService;
        }

        [ValidateAntiForgeryToken]
        [HttpPost("login")]
        [AllowAnonymous]
        public async Task<IActionResult> Login([FromBody] LoginRequestModel loginModel)
        {
            bool loginSuccess =  await _authService.LoginAsync(loginModel.Email, loginModel.Password);

            if (!loginSuccess)
            {
                return Unauthorized(new { Message = "Invalid email or password." });
            }

            return Ok();
        }


        [ValidateAntiForgeryToken]
        [HttpPost("logout")]
        [Authorize]
        public async Task<IActionResult> Logout()
        {
            await _authService.LogoutAsync();
            return NoContent();
        }

        [HttpGet("me")]
        [Authorize]
        public async Task<IActionResult> Me(CancellationToken cancellationToken)
        {
            string? userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);

            if (!int.TryParse(userIdClaim, out int userId)) 
            { 
                return Unauthorized();
            }

            var currentUser = await _authService.GetCurrentUserAsync(userId, cancellationToken);

            if(currentUser is null)
            {
                return Unauthorized();
            }

            return Ok(currentUser);
        }

        [AllowAnonymous]
        [HttpGet("csrf")]
        public IActionResult GetCsrfToken([FromServices] IAntiforgery antiforgery)
        {
            var tokens = antiforgery.GetAndStoreTokens(HttpContext);

            Response.Headers.CacheControl = "no-store";

            return Ok(new { token = tokens.RequestToken });
        }
    }
}
