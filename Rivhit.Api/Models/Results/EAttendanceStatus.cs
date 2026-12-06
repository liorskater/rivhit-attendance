namespace Rivhit.Api.Models.Results
{
    public enum EAttendanceStatus
    {
        None = 0,
        Success = 10,
        EmployeeNotFound = 20,
        AlreadyClockedIn = 30,
        NoOpenShift = 40,
        InvalidClockOutTime = 50
    }
}
