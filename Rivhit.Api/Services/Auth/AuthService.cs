
using Dapper;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using Rivhit.Api.Data;
using Rivhit.Api.Models.Db;
using Rivhit.Api.Models.Results;

namespace Rivhit.Api.Services.Auth
{
    public class AuthService : IAuthService
    {
        private readonly UserManager<AppUser> _userManager;
        private readonly SignInManager<AppUser> _signInManager;
        private readonly string _connectionString;

        public AuthService(UserManager<AppUser> userManager, SignInManager<AppUser> signInManager, IConfiguration configuration)
        {
            _userManager = userManager;
            _signInManager = signInManager;

            _connectionString = configuration.GetConnectionString("DefaultConnection")
                                ?? throw new InvalidOperationException("DefaultConnection is missing.");
        }


        public async Task<bool> LoginAsync(string username, string password)
        {
            var user = await _userManager.FindByEmailAsync(username);

            if (user is null || !user.IsActive) { 
                return false;
            }

            var result = await _signInManager.PasswordSignInAsync(user,password, isPersistent: false, lockoutOnFailure: true);

            return result.Succeeded;
        }

        public async Task<CurrentUserResultModel?> GetCurrentUserAsync(int userId, CancellationToken cancellationToken)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());

            if (user is null || !user.IsActive) 
            {
                return null;
            }

            var tenants = await GetUserTenantsAsync(userId, cancellationToken);

            return new CurrentUserResultModel 
            {
                UserId = userId,
                Email = user.Email ?? string.Empty,
                FirstName = user.FirstName,
                LastName = user.LastName,
                Tenants = tenants
            };
        }


        private async Task<List<UserTenantResultModel>> GetUserTenantsAsync(int userId, CancellationToken cancellationToken)
        {
            const string sql = """
                                SELECT
                                    t.Id AS TenantId,
                                    t.Name AS TenantName,
                                    ut.Role
                                FROM UserTenants ut
                                INNER JOIN Tenants t ON t.Id = ut.TenantId
                                WHERE ut.UserId = @UserId
                                  AND t.IsActive = 1
                                ORDER BY t.Name
                                """;

            await using var connection = new SqlConnection(_connectionString);

            var tenants = await connection.QueryAsync<UserTenantResultModel>(
                new CommandDefinition(
                    sql,
                    new { UserId = userId },
                    cancellationToken: cancellationToken));

            return tenants.ToList();
        }

        public async Task LogoutAsync()
        {
            await _signInManager.SignOutAsync();
        }
    }
}
