namespace Rivhit.Api.Models.Results
{
    public class AttendanceResultModel
    {
        public int? AttendanceId { get; set; }
        public EAttendanceStatus Status { get; set; }
        public DateTimeOffset? ClockInAt { get; set; }
        public DateTimeOffset? ClockOutAt { get; set; }
    }
}
