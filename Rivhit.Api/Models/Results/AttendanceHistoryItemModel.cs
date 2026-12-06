namespace Rivhit.Api.Models.Results
{
    public class AttendanceHistoryItemModel
    {
        public int AttendanceId { get; set; }
        public DateTimeOffset ClockInAt { get; set; }
        public DateTimeOffset? ClockOutAt { get; set; }
    }
}
