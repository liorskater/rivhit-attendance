namespace Rivhit.Api.Models.Results
{
    public class AttendanceHistoryResultModel
    {
        public int TenantId { get; set; }


        public int Page { get; set; }
        public int PageSize { get; set; }
        public long TotalCount { get; set; }

        public long TotalPages => TotalCount == 0 ? 0 : 1 + (TotalCount - 1) / PageSize;
        public bool HasMore => Page < TotalPages;
        public List<AttendanceHistoryItemModel> Items { get; set; } = new();
    }
}
            