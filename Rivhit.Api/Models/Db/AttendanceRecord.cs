namespace Rivhit.Api.Models.Db
{
    public class AttendanceRecord
    {
        public int Id { get; set; }
        public int TenantId { get; set; }
        public int EmployeeId { get; set; }

        public DateTimeOffset ClockInAt { get; set; }
        public DateTimeOffset? ClockOutAt { get; set; }
    }
}
    