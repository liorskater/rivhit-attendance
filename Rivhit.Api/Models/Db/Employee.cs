namespace Rivhit.Api.Models.Db
{
    public class Employee
    {
        public int Id { get; set; }
        public int TenantId { get; set; }
        public int UserId { get; set; }
        public bool IsActive { get; set; } = true;
    }
}
