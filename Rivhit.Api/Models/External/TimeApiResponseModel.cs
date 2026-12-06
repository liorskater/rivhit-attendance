namespace Rivhit.Api.Models.External
{
    public class TimeApiResponseModel
    {   
        public DateTime DateTime { get; set; }
        public string? TimeZone { get; set; }
        public bool? DstActive { get; set; }
    }
}
