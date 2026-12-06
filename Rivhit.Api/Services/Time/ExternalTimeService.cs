using Rivhit.Api.Models.External;
using System.Text.Json;

namespace Rivhit.Api.Services.Time
{
    public class ExternalTimeService : IExternalTimeService 
    {
        private readonly HttpClient _httpClient;
        private readonly string _timeZone;
        private readonly ILogger<ExternalTimeService> _logger;

        public ExternalTimeService(HttpClient httpClient, IConfiguration configuration, ILogger<ExternalTimeService> logger)
        {
            _httpClient = httpClient;
            _logger = logger;

            _timeZone = configuration["ExternalTimeApi:TimeZone"] 
                        ?? throw new InvalidOperationException("ExternalTimeApi:TimeZone is missing.");
            
        }


        public async Task<DateTimeOffset> GetCurrentTimeAsync(CancellationToken cancellationToken = default)
        {
            var url = $"Time/current/zone?timeZone={Uri.EscapeDataString(_timeZone)}";

            TimeApiResponseModel? apiResult;

            try
            {
                apiResult = await _httpClient.GetFromJsonAsync<TimeApiResponseModel>(
                    url, cancellationToken);
            }
            catch (HttpRequestException ex)
            {
                _logger.LogWarning(ex, "External time API request failed. StatusCode: {StatusCode}", ex.StatusCode);
                throw new TimeServiceUnavailableException("External time API request failed.", ex);
            }
            catch (JsonException ex)
            {
                _logger.LogWarning(ex, "External time API returned invalid JSON.");
                throw new TimeServiceUnavailableException("Invalid JSON received from time API.", ex);
            }
            catch (OperationCanceledException ex)
                when (!cancellationToken.IsCancellationRequested)
            {
                _logger.LogWarning(ex, "External time API timed out after {TimeoutSeconds} s.", _httpClient.Timeout.TotalSeconds);
                throw new TimeServiceUnavailableException("External time API timed out.", ex);
            }

            if (apiResult == null ||
                !string.Equals(apiResult.TimeZone, _timeZone, StringComparison.OrdinalIgnoreCase) ||
                apiResult.DateTime == default ||
                apiResult.DateTime.Kind != DateTimeKind.Unspecified ||
                apiResult.DstActive == null)
            {
                _logger.LogWarning(
                    "External time API returned an unexpected response. TimeZone: {TimeZone}, DateTime: {DateTime}, Kind: {Kind}, DstActive: {DstActive}",
                    apiResult?.TimeZone, apiResult?.DateTime, apiResult?.DateTime.Kind, apiResult?.DstActive);
                throw new TimeServiceUnavailableException("Invalid time API response.");
            }

            var zone = TimeZoneInfo.FindSystemTimeZoneById(_timeZone);
            var localTime = apiResult.DateTime;

            if (zone.IsInvalidTime(localTime))
            {
                _logger.LogWarning("External time API returned an invalid local time {LocalTime} for {TimeZone}.", localTime, _timeZone);
                throw new TimeServiceUnavailableException("Invalid local time received.");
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

            return new DateTimeOffset(localTime, offset).ToUniversalTime();
        }

    }
}
