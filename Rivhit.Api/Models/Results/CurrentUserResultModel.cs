namespace Rivhit.Api.Models.Results
{
    public class CurrentUserResultModel
    {
        public int UserId { get; set; }
        public string Email { get; set; } = string.Empty;
        public string FirstName { get; set; } = string.Empty;
        public string LastName { get; set; } = string.Empty;

        public List<UserTenantResultModel> Tenants { get; set; } = new();
    }

    public class UserTenantResultModel
    {
        public int TenantId { get; set; }
        public string TenantName { get; set; } = string.Empty;
        public string Role { get; set; } = string.Empty;
    }
}
