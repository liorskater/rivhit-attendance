using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Rivhit.Api.Models.Db;

namespace Rivhit.Api.Data
{
    public static class DevDataSeeder
    {
        public static async Task SeedAsync(IServiceProvider services)
        {
            using var scope = services.CreateScope();

            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var userManager = scope.ServiceProvider.GetRequiredService<UserManager<AppUser>>();
            var configuration = scope.ServiceProvider.GetRequiredService<IConfiguration>();

            string password = configuration["Demo:Password"] ?? throw new InvalidOperationException("Demo:Password is missing from user-secrets.");

            // Create companies
            var zurich = await GetOrCreateTenantAsync(db, "Zurich Demo AG");
            var alpine = await GetOrCreateTenantAsync(db, "Alpine Demo GmbH");

            // Create users
            var alice = await GetOrCreateUserAsync(userManager, "alice@demo.example", "Alice", "Meier", password);

            var bob = await GetOrCreateUserAsync(userManager, "bob@demo.example", "Bob", "Schmid", password);

            var manager = await GetOrCreateUserAsync(userManager, "manager@demo.example", "Daniel", "Weber", password);

            // Assign users to companies and create employee records
            await AddEmployeeAsync(db, alice.Id, zurich.Id, "Employee");
            await AddEmployeeAsync(db, bob.Id, alpine.Id, "Employee");
            await AddEmployeeAsync(db, manager.Id, zurich.Id, "Admin");
            await AddEmployeeAsync(db, manager.Id, alpine.Id, "Employee");
        }

        public static async Task<AppUser> GetOrCreateUserAsync(UserManager<AppUser> userManager, string email,
                                                               string firstName, string lastName, string password)
        {
            var user = await userManager.FindByEmailAsync(email);

            if( user is not null)
            {
                return user;
            }

            user = new AppUser
            {
                UserName = email,
                Email = email,
                EmailConfirmed = true,
                FirstName = firstName,
                LastName = lastName,
                IsActive = true
            };

            var result = await userManager.CreateAsync(user, password);

            if (!result.Succeeded)
            {
                var errors = string.Join(", ", result.Errors.Select(e => e.Description));
                throw new InvalidOperationException(errors);
            }

            return user;
        }


        private static async Task<Tenant> GetOrCreateTenantAsync(AppDbContext db, string name)
        {
            var tenant = await db.Tenants.FirstOrDefaultAsync(x=> x.Name == name);

            if (tenant is not null)
            {
                return tenant;
            }


            tenant = new Tenant 
            {
                Name = name,
                IsActive = true,
            };

            db.Tenants.Add(tenant);
            await db.SaveChangesAsync();

            return tenant;
        }

        private static async Task AddEmployeeAsync(AppDbContext db, int userId, int tenantId, string role)
        {
            bool membershipExists = await db.UserTenants.AnyAsync(x => x.UserId == userId && x.TenantId == tenantId);

            if (!membershipExists)
            {
                db.UserTenants.Add(new UserTenant 
                {
                    UserId = userId,
                    TenantId = tenantId,
                    Role = role
                });

                await db.SaveChangesAsync();
            }


            bool employeeExists = await db.Employees.AnyAsync(x => x.UserId == userId && x.TenantId == tenantId);

            if (!employeeExists)
            {
                db.Employees.Add(new Employee 
                {
                    UserId = userId,
                    TenantId = tenantId,
                    IsActive = true
                });

                await db.SaveChangesAsync();
            }
              
               
        }

    }
}
