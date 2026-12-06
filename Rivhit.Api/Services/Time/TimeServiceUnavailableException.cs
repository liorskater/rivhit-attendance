namespace Rivhit.Api.Services.Time
{
    public class TimeServiceUnavailableException : Exception
    {
        public TimeServiceUnavailableException(string message)
            : base(message)
        {
        }

        public TimeServiceUnavailableException(string message, Exception innerException)
            : base(message, innerException)
        {
        }
    }
}