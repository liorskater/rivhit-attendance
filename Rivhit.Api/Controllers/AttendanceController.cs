using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rivhit.Api.Models.Results;
using Rivhit.Api.Services.Attendance;
using Rivhit.Api.Services.Time;
using System.Security.Claims;

namespace Rivhit.Api.Controllers
{
    [ApiController]
    [Authorize]
    [Route("api/tenants/{tenantId:int}/attendance")]
    public class AttendanceController : ControllerBase
    {
        private readonly IAttendanceService _attendanceService;

        public AttendanceController(IAttendanceService attendanceService)
        {
            _attendanceService = attendanceService;
        }

        [ValidateAntiForgeryToken]
        [HttpPost("clock-in")]
        public async Task<IActionResult> ClockIn(int tenantId, CancellationToken cancellationToken)
        {
            string? userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);

            if (!int.TryParse(userIdClaim, out var userId)) 
            {
                return Unauthorized();
            }

            AttendanceResultModel result;

            try
            {
                result = await _attendanceService.ClockInAsync(userId, tenantId, cancellationToken);
            }
            catch (TimeServiceUnavailableException)
            {
                return Problem(
                                statusCode: 503,
                                title: "Time service unavailable",
                                detail: "Unable to retrieve the current time. Please try again.");
            }

            if (result.Status == EAttendanceStatus.Success)
                return Ok(result);

            if (result.Status == EAttendanceStatus.EmployeeNotFound)
                return Forbid();

            if (result.Status == EAttendanceStatus.AlreadyClockedIn)
                return Conflict(result);

            return StatusCode(500);
        }

        [ValidateAntiForgeryToken]
        [HttpPost("clock-out")]
        public async Task<IActionResult> ClockOut(int tenantId, CancellationToken cancellationToken)
        {
            string? userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);

            if (!int.TryParse(userIdClaim, out var userId))
            {
                return Unauthorized();
            }


             AttendanceResultModel result;

            try
            {
                result = await _attendanceService.ClockOutAsync(userId, tenantId, cancellationToken);
            }
            catch (TimeServiceUnavailableException)
            {
                return Problem(
                                statusCode: 503,
                                title: "Time service unavailable",
                                detail: "Unable to retrieve the current time. Please try again.");
            }

            if (result.Status == EAttendanceStatus.Success)
                return Ok(result);

            if (result.Status == EAttendanceStatus.EmployeeNotFound)
                return Forbid();

            if (result.Status == EAttendanceStatus.NoOpenShift ||
                result.Status == EAttendanceStatus.InvalidClockOutTime)
                return Conflict(result);

            return StatusCode(500);
        }

        [HttpGet("current")]
        public async Task<IActionResult> Current(int tenantId, CancellationToken cancellationToken)
        {
            string? userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);

            if (!int.TryParse(userIdClaim, out int userId))
            {
                return Unauthorized();
            }

            var result = await _attendanceService.GetCurrentShiftAsync(userId, tenantId, cancellationToken);

            if(result is null)
            {
                return Forbid();
            }

            return Ok(result);
        }

        [HttpGet("history")]
        public async Task<IActionResult> GetHistory(int tenantId, [FromQuery] int page = 1, [FromQuery] int? pageSize = null, 
                                                    CancellationToken cancellationToken = default)
        {
            if (page <= 0 || pageSize <= 0)
            {
                return BadRequest("Invalid pagination parameters.");
            }

            string? userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);

            if (!int.TryParse(userIdClaim, out int userId))
            {
                return Unauthorized();
            }


            var result = await _attendanceService.GetAttendanceHistoryAsync(userId, tenantId, page, pageSize, cancellationToken);

            if (result is null)
            {
                return Forbid();
            }

            return Ok(result);
        }
    }
}
