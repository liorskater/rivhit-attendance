namespace Rivhit.Api.Models.Db
{
    public class UserTenant
    {
        public int UserId { get; set; }
        public int TenantId { get; set; }
        public string Role { get; set; } = "Employee";
    }
}
