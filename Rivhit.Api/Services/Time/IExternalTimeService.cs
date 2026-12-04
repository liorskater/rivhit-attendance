namespace Rivhit.Api.Services.Time;

public interface IExternalTimeService
{
    Task<DateTimeOffset> GetCurrentTimeAsync(CancellationToken cancellationToken = default);
}