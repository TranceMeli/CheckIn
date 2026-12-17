using System.Net;
using backend.Models;
using backend.Tests.Support;

namespace backend.Tests.Integration;

/// <summary>
/// Export-Endpunkt: nur für Admins, mit Filtern. CSV und PDF entstehen erst im Frontend aus diesen Zeilen,
/// deshalb prüfen diese Tests die Daten und die Zugriffsrechte, nicht das Dateiformat.
/// </summary>
public class ExportApiTests : IClassFixture<ApiFactory>
{
    private readonly ApiFactory _factory;

    public ExportApiTests(ApiFactory factory) => _factory = factory;

    private static string NewEmail() => $"{Guid.NewGuid():N}@test.de";

    private async Task<HttpClient> LoginAsAsync(string role)
    {
        var email = NewEmail();
        await _factory.CreateUserAsync(email, role, "Max", "Mustermann", role == "Admin" ? "" : "Testabteilung");
        return await _factory.LoginClientAsync(email);
    }

    [Fact]
    public async Task Export_requires_a_token()
    {
        var client = _factory.CreateApiClient();

        var response = await client.GetAsync("/api/User/export?monat=11&jahr=2026");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Export_is_forbidden_for_employees()
    {
        var client = await LoginAsAsync("Mitarbeiter");

        var response = await client.GetAsync("/api/User/export?monat=11&jahr=2026");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Admin_gets_the_rows_of_the_requested_month_and_department()
    {
        var abteilung = $"Export-{Guid.NewGuid():N}";
        var anna = await _factory.CreateUserAsync(NewEmail(), "Mitarbeiter", "Anna", "Adler", abteilung);
        var cleo = await _factory.CreateUserAsync(NewEmail(), "Mitarbeiter", "Cleo", "Claus", "Andere Abteilung");
        await _factory.AddCheckInAsync(anna.Id, AttendanceStatus.Office, new DateTime(2026, 11, 2, 8, 0, 0));
        await _factory.AddCheckInAsync(anna.Id, AttendanceStatus.HomeOffice, new DateTime(2026, 11, 3, 8, 0, 0));
        await _factory.AddCheckInAsync(anna.Id, AttendanceStatus.Office, new DateTime(2026, 10, 5, 8, 0, 0)); // anderer Monat
        await _factory.AddCheckInAsync(cleo.Id, AttendanceStatus.Office, new DateTime(2026, 11, 2, 8, 0, 0)); // andere Abteilung
        var client = await LoginAsAsync("Admin");

        var response = await client.GetAsync($"/api/User/export?monat=11&jahr=2026&abteilung={Uri.EscapeDataString(abteilung)}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var zeilen = (await response.ReadJsonAsync()).EnumerateArray().ToList();
        Assert.Equal(2, zeilen.Count);
        Assert.Equal("02.11.2026", zeilen[0].GetProperty("datum").GetString());
        Assert.Equal("Anna", zeilen[0].GetProperty("vorname").GetString());
        Assert.Equal("Adler", zeilen[0].GetProperty("nachname").GetString());
        Assert.Equal("Office", zeilen[0].GetProperty("status").GetString());
        Assert.Equal(abteilung, zeilen[0].GetProperty("abteilung").GetString());
        Assert.Equal("HomeOffice", zeilen[1].GetProperty("status").GetString());
    }

    [Fact]
    public async Task Export_returns_an_empty_list_when_nothing_matches()
    {
        var client = await LoginAsAsync("Admin");

        var response = await client.GetAsync($"/api/User/export?monat=1&jahr=2026&abteilung={Guid.NewGuid():N}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Empty((await response.ReadJsonAsync()).EnumerateArray());
    }
}
