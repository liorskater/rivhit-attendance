using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Rivhit.Api.Models.Db;
using System.Reflection.Emit;

namespace Rivhit.Api.Data;

public class AppDbContext
    : IdentityUserContext<AppUser, int>
{
    public AppDbContext(
        DbContextOptions<AppDbContext> options)
        : base(options)
    {
    }

    public DbSet<Tenant> Tenants => Set<Tenant>();
    public DbSet<UserTenant> UserTenants => Set<UserTenant>();
    public DbSet<Employee> Employees => Set<Employee>();
    public DbSet<AttendanceRecord> AttendanceRecords => Set<AttendanceRecord>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        builder.Entity<Tenant>(entity =>
        {
            entity.ToTable("Tenants");

            entity.HasKey(x => x.Id);

            entity.Property(x => x.Id)
                .ValueGeneratedOnAdd();

            entity.Property(x => x.Name)
                .HasMaxLength(200)
                .IsRequired();

            entity.Property(x => x.IsActive)
                .HasDefaultValue(true)
                .ValueGeneratedNever();
        });

        builder.Entity<AppUser>(entity =>
        {
            entity.Property(x => x.FirstName)
                .HasMaxLength(100)
                .IsRequired();

            entity.Property(x => x.LastName)
                .HasMaxLength(100)
                .IsRequired();
        });

        builder.Entity<UserTenant>(entity =>
        {
            entity.ToTable("UserTenants");

            entity.HasKey(x => new { x.UserId, x.TenantId });

            entity.Property(x => x.Role)
                .HasMaxLength(30)
                .IsRequired();

            entity.HasOne<AppUser>()
                  .WithMany()
                  .HasForeignKey(x => x.UserId)
                  .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne<Tenant>()
                .WithMany()
                .HasForeignKey(x => x.TenantId)
                .OnDelete(DeleteBehavior.Restrict);
        });



        builder.Entity<Employee>(entity =>
        {
            entity.ToTable("Employees");

            entity.HasKey(x => x.Id);

            entity.HasOne<Tenant>()
                .WithMany()
                .HasForeignKey(x => x.TenantId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne<UserTenant>()
                .WithMany()
                .HasForeignKey(x => new { x.UserId, x.TenantId })
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasIndex(x => new { x.UserId, x.TenantId })
                  .IsUnique();
        });


        builder.Entity<AttendanceRecord>(entity =>
        {
            entity.ToTable("AttendanceRecords", table =>
            {
                table.HasCheckConstraint(
                    "CK_AttendanceRecords_ClockOutAfterClockIn",
                    "[ClockOutAt] IS NULL OR [ClockOutAt] >= [ClockInAt]");
            });

            entity.HasKey(x => x.Id);

            entity.HasOne<Tenant>()
                .WithMany()
                .HasForeignKey(x => x.TenantId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne<Employee>()
                .WithMany()
                .HasForeignKey(x => new { x.TenantId, x.EmployeeId })
                .HasPrincipalKey(x => new { x.TenantId, x.Id })
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasIndex(x => new { x.TenantId, x.EmployeeId })
                .IsUnique()
                .HasFilter("[ClockOutAt] IS NULL");

            entity.HasIndex(x => new
            {
                x.TenantId,
                x.EmployeeId,
                x.ClockInAt
            });
        });

        builder.Entity<AttendanceRecord>()
                .HasIndex(x => new
                {
                    x.TenantId,
                    x.EmployeeId,
                    x.ClockInAt,
                    x.Id
                })
                .IsDescending(false, false, true, true)
                .IncludeProperties(x => x.ClockOutAt)
                .HasDatabaseName("IX_AttendanceRecords_History");
    }
}