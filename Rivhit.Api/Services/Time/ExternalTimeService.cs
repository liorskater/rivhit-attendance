using Rivhit.Api.Models.External;

namespace Rivhit.Api.Services.Time
{
    public class ExternalTimeService : IExternalTimeService 
    {
        private readonly HttpClient _httpClient;
        private readonly string _timeZone;

        public ExternalTimeService(HttpClient httpClient, IConfiguration configuration)
        {
            _httpClient = httpClient;

            _timeZone = configuration["ExternalTimeApi:TimeZone"] 
                        ?? throw new InvalidOperationException("ExternalTimeApi:TimeZone is missing.");
            
        }


        public async Task<DateTimeOffset> GetCurrentTimeAsync(CancellationToken cancellationToken = default)
        {
            var url = $"Time/current/zone?timeZone={Uri.EscapeDataString(_timeZone)}";
            var apiResult = await _httpClient.GetFromJsonAsync<TimeApiResponse>(url, cancellationToken);

            if(apiResult == null || !string.Equals(apiResult.TimeZone,
                                                _timeZone,
                                                StringComparison.OrdinalIgnoreCase) ||
               apiResult.DateTime == default || apiResult.DateTime.Kind != DateTimeKind.Unspecified ||
               apiResult.DstActive == null)
            {
                throw new InvalidOperationException("Invalid time API response.");
            }

            var zone = TimeZoneInfo.FindSystemTimeZoneById(_timeZone);
            var localTime = apiResult.DateTime;

            if (zone.IsInvalidTime(localTime))
            {
                throw new InvalidOperationException("Invalid local time.");
            }

            TimeSpan offset;

            if (zone.IsAmbiguousTime(localTime))
            {
                var offsets = zone.GetAmbiguousTimeOffsets(localTime);
                offset = apiResult.DstActive.Value ? offsets.Max() : offsets.Min();
            }
            else
            {
                offset = zone.GetUtcOffset(localTime);
            }

            var result = new DateTimeOffset(localTime, offset).ToUniversalTime();
            return result;
        }


    }
}
