using Rivhit.Api.Models.Results;

namespace Rivhit.Api.Services.Attendance
{
    public interface IAttendanceService
    {
        Task<AttendanceResultModel> ClockInAsync(int userId, int tenantId, CancellationToken cancellationToken = default);

        Task<AttendanceResultModel> ClockOutAsync(int userId, int tenantId, CancellationToken cancellationToken = default);

        Task<CurrentShiftResultModel?> GetCurrentShiftAsync(int userId, int tenantId, CancellationToken cancellationToken = default);

        Task<AttendanceHistoryResultModel?> GetAttendanceHistoryAsync(int userId, int tenantId, int page, int? pageSize,
                                                                      CancellationToken cancellationToken = default);
    }
}
