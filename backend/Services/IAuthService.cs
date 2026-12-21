using backend.Dto;

namespace backend.Services
{
    // Ergebnis der Anmeldung: Antwort bei Erfolg, sonst null. LockedFor ist gesetzt, solange das Konto gesperrt ist.
    public record LoginResult(AuthResponseDto? Response, TimeSpan? LockedFor = null)
    {
        public bool Success => Response != null;
    }

    public interface IAuthService
    {
        Task<LoginResult> LoginAsync(LoginDto dto);
        Task<bool> SetPasswordAsync(SetPasswordDto dto);

        // Gibt neuen Access Token zurück wenn Refresh Token gültig ist
        Task<AuthResponseDto?> RefreshAsync(string refreshToken);

        // Revoked den Refresh Token in der DB
        Task<bool> LogoutAsync(string refreshToken);
    }
}