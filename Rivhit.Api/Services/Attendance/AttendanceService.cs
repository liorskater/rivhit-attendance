using Dapper;
using Microsoft.Data.SqlClient;
using Rivhit.Api.Models.Db;
using Rivhit.Api.Models.Results;
using Rivhit.Api.Services.Time;
using System.Threading;


namespace Rivhit.Api.Services.Attendance
{
    public class AttendanceService : IAttendanceService
    {
        private readonly string _connectionString;
        private readonly IExternalTimeService _timeService;

        private const string _openShiftSql = """
                                            SELECT Id, ClockInAt
                                            FROM AttendanceRecords
                                            WHERE TenantId = @TenantId
                                              AND EmployeeId = @EmployeeId
                                              AND ClockOutAt IS NULL
                                            """;

        private readonly int _defaultPageSize;
        private readonly int _maxPageSize;

        public AttendanceService(IConfiguration configuration, IExternalTimeService timeService)
        {
            _connectionString = configuration.GetConnectionString("DefaultConnection")
                                ?? throw new InvalidOperationException("DefaultConnection is missing.");

            _timeService = timeService;


            _defaultPageSize = configuration.GetValue<int>("AttendanceHistory:DefaultPageSize", 20);
            _maxPageSize = configuration.GetValue<int>("AttendanceHistory:MaxPageSize", 50);

            if (_defaultPageSize < 1 || _maxPageSize < 1 || _defaultPageSize > _maxPageSize)
            {
                throw new InvalidOperationException("Invalid attendance history pagination configuration.");
            }
        }

        public async Task<AttendanceResultModel> ClockInAsync(int userId, int tenantId, CancellationToken cancellationToken = default)
        {
            int? employeeId = await GetActiveEmployee(userId, tenantId, cancellationToken);

            if (employeeId is null)
            {
                return new AttendanceResultModel
                {
                    Status = EAttendanceStatus.EmployeeNotFound
                };
            }

            AttendanceRecord? openShift = await GetEmployeeOpenShift(tenantId, employeeId.Value, cancellationToken);

            if (openShift is not null)
            {
                return new AttendanceResultModel
                {
                    AttendanceId = openShift.Id,
                    ClockInAt = openShift.ClockInAt,
                    Status = EAttendanceStatus.AlreadyClockedIn
                };
            }


            const string insertSql = """
                                    INSERT INTO AttendanceRecords
                                        (TenantId, EmployeeId, ClockInAt)
                                    OUTPUT INSERTED.Id
                                    VALUES
                                        (@TenantId, @EmployeeId, @ClockInAt)
                                    """;

            int attendanceId;
            var utcTime = await _timeService.GetCurrentTimeAsync(cancellationToken);


            try
            {
                await using (var connection = new SqlConnection(_connectionString))
                {
                    attendanceId = await connection.ExecuteScalarAsync<int>(
                        new CommandDefinition(
                            insertSql,
                            new
                            {
                                TenantId = tenantId,
                                EmployeeId = employeeId.Value,
                                ClockInAt = utcTime
                            },
                            cancellationToken: cancellationToken));
                }
            }
            catch (SqlException ex) when (ex.Number is 2601 or 2627)
            {
                AttendanceRecord? existingShift = await GetEmployeeOpenShift(tenantId, employeeId.Value, cancellationToken);

                return new AttendanceResultModel
                {
                    Status = EAttendanceStatus.AlreadyClockedIn,
                    AttendanceId = existingShift?.Id,
                    ClockInAt = existingShift?.ClockInAt
                };
            }


            return new AttendanceResultModel
            {
                AttendanceId = attendanceId,
                ClockInAt = utcTime,
                Status = EAttendanceStatus.Success
            };
        }

        private async Task<AttendanceRecord?> GetEmployeeOpenShift(int tenantId, int employeeId, CancellationToken cancellationToken)
        {
            AttendanceRecord? openShift;

            await using (var connection = new SqlConnection(_connectionString))
            {
                openShift = await connection.QuerySingleOrDefaultAsync<AttendanceRecord?>(new CommandDefinition(
                    _openShiftSql,
                    new { TenantId = tenantId, EmployeeId = employeeId },
                    cancellationToken: cancellationToken));
            }

            return openShift;
        }

        private async Task<int?> GetActiveEmployee(int userId, int tenantId, CancellationToken cancellationToken)
        {
            const string sql = """
                                SELECT e.Id
                                FROM Employees e
                                INNER JOIN UserTenants ut
                                    ON ut.UserId = e.UserId
                                    AND ut.TenantId = e.TenantId
                                INNER JOIN AspNetUsers u
                                    ON u.Id = e.UserId
                                INNER JOIN Tenants t
                                    ON t.Id = e.TenantId
                                WHERE e.UserId = @UserId
                                    AND e.TenantId = @TenantId
                                    AND e.IsActive = 1
                                    AND u.IsActive = 1
                                    AND t.IsActive = 1
                                """;


            int? employeeId;

            await using (var connection = new SqlConnection(_connectionString))
            {
                employeeId = await connection.QuerySingleOrDefaultAsync<int?>(
                    new CommandDefinition(
                        sql,
                        new { UserId = userId, TenantId = tenantId },
                        cancellationToken: cancellationToken));
            }

            return employeeId;
        }

        public async Task<AttendanceResultModel> ClockOutAsync(int userId, int tenantId, CancellationToken cancellationToken = default)
        {
            int? employeeId = await GetActiveEmployee(userId, tenantId, cancellationToken);

            if (employeeId is null)
            {
                return new AttendanceResultModel
                {
                    Status = EAttendanceStatus.EmployeeNotFound
                };
            }

            AttendanceRecord? openShift = await GetEmployeeOpenShift(tenantId, employeeId.Value, cancellationToken);

            if (openShift is null)
            {
                return new AttendanceResultModel
                {
                    Status = EAttendanceStatus.NoOpenShift
                };
            }

            var utcTime = await _timeService.GetCurrentTimeAsync(cancellationToken);

            if(utcTime < openShift.ClockInAt)
            {
                return new AttendanceResultModel
                {
                    AttendanceId = openShift.Id,
                    Status = EAttendanceStatus.InvalidClockOutTime,
                    ClockInAt = openShift.ClockInAt
                };
            }


            const string updateSql = """
                                        UPDATE AttendanceRecords
                                        SET ClockOutAt = @ClockOutAt
                                        OUTPUT INSERTED.Id, INSERTED.ClockInAt, INSERTED.ClockOutAt
                                        WHERE Id = @AttendanceId
                                          AND TenantId = @TenantId
                                          AND EmployeeId = @EmployeeId
                                          AND ClockOutAt IS NULL
                                        """;

            AttendanceRecord? updatedShift;

            await using (var connection = new SqlConnection(_connectionString))
            {
                updatedShift = await connection.QuerySingleOrDefaultAsync<AttendanceRecord>(
                    new CommandDefinition(
                        updateSql,
                        new
                        {
                            AttendanceId = openShift.Id,
                            TenantId = tenantId,
                            EmployeeId = employeeId.Value,
                            ClockOutAt = utcTime
                        },
                        cancellationToken: cancellationToken));
            }

            if (updatedShift is null)
            {
                return new AttendanceResultModel
                {
                    Status = EAttendanceStatus.NoOpenShift
                };
            }

            return new AttendanceResultModel
            {
                Status = EAttendanceStatus.Success,
                AttendanceId = updatedShift.Id,
                ClockInAt = updatedShift.ClockInAt,
                ClockOutAt = updatedShift.ClockOutAt
            };
        }

        public async Task<CurrentShiftResultModel?> GetCurrentShiftAsync(int userId, int tenantId, CancellationToken cancellationToken)
        {
            var employeeId = await GetActiveEmployee(userId, tenantId, cancellationToken);

            if(employeeId is null)
            {
                return null;
            }

            AttendanceRecord? openShift = await GetEmployeeOpenShift(tenantId, employeeId.Value, cancellationToken);

            return new CurrentShiftResultModel 
            {
                TenantId = tenantId,
                AttendanceId = openShift?.Id,
                ClockInAt = openShift?.ClockInAt
            };
        }

        public async Task<AttendanceHistoryResultModel?> GetAttendanceHistoryAsync(
     int userId,
     int tenantId,
     int page,
     int? pageSize,
     CancellationToken cancellationToken = default)
        {
            int? employeeId = await GetActiveEmployee(
                userId, tenantId, cancellationToken);

            if (employeeId is null)
            {
                return null;
            }

            int actualPageSize = Math.Min(
                pageSize ?? _defaultPageSize,
                _maxPageSize);

            long offset = ((long)page - 1) * actualPageSize;

            const string sql = """
        SELECT COUNT_BIG(*)
        FROM AttendanceRecords
        WHERE TenantId = @TenantId
          AND EmployeeId = @EmployeeId;

        SELECT
            Id AS AttendanceId,
            ClockInAt,
            ClockOutAt
        FROM AttendanceRecords
        WHERE TenantId = @TenantId
          AND EmployeeId = @EmployeeId
        ORDER BY ClockInAt DESC, Id DESC
        OFFSET @Offset ROWS
        FETCH NEXT @PageSize ROWS ONLY;
        """;

            await using var connection = new SqlConnection(_connectionString);

            using var results = await connection.QueryMultipleAsync(
                new CommandDefinition(
                    sql,
                    new
                    {
                        TenantId = tenantId,
                        EmployeeId = employeeId.Value,
                        Offset = offset,
                        PageSize = actualPageSize
                    },
                    cancellationToken: cancellationToken));

            long totalCount = await results.ReadSingleAsync<long>();

            var items = (await results
                .ReadAsync<AttendanceHistoryItemModel>())
                .ToList();

            return new AttendanceHistoryResultModel
            {
                TenantId = tenantId,
                Page = page,
                PageSize = actualPageSize,
                TotalCount = totalCount,
                Items = items
            };
        }
    }
}
