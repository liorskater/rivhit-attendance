namespace Rivhit.Api.Models.Results
{
    public class CurrentShiftResultModel
    {
        public int TenantId { get; set; }

        public int? AttendanceId { get; set; }
        public DateTimeOffset? ClockInAt { get; set; }
    }
}
