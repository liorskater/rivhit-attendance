using Rivhit.Api.Models.Results;

namespace Rivhit.Api.Services.Auth
{
    public interface IAuthService
    {
        Task<bool> LoginAsync(string username, string password);

        Task<CurrentUserResultModel?> GetCurrentUserAsync(int userId, CancellationToken cancellationToken);

        Task LogoutAsync();
    }
}
