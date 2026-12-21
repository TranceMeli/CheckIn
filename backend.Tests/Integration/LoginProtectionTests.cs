using System.Net;
using System.Net.Http.Json;
using backend.Tests.Support;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace backend.Tests.Integration;

/// <summary>Schutz gegen das Erraten von Passwörtern: Kontosperre nach Fehlversuchen und Rate Limit je IP-Adresse.</summary>
public class LoginProtectionTests : IClassFixture<ApiFactory>
{
    private readonly ApiFactory _factory;

    public LoginProtectionTests(ApiFactory factory) => _factory = factory;

    private static string NewEmail() => $"{Guid.NewGuid():N}@test.de";

    private static Task<HttpResponseMessage> Login(HttpClient client, string email, string password) =>
        client.PostAsJsonAsync("/api/Auth/login", new { email, password });

    [Fact]
    public async Task The_fifth_wrong_password_locks_the_account_and_names_the_waiting_time()
    {
        var email = NewEmail();
        await _factory.CreateUserAsync(email);
        var client = _factory.CreateApiClient();

        for (var i = 1; i <= 4; i++)
            Assert.Equal(HttpStatusCode.BadRequest, (await Login(client, email, "Falsch123!")).StatusCode);

        var fifth = await Login(client, email, "Falsch123!");

        Assert.Equal(HttpStatusCode.TooManyRequests, fifth.StatusCode);
        var json = await fifth.ReadJsonAsync();
        Assert.Equal("locked", json.GetProperty("code").GetString());
        Assert.InRange(json.GetProperty("retryAfterSeconds").GetInt32(), 1, 15 * 60);
        Assert.True(fifth.Headers.Contains("Retry-After"));
    }

    [Fact]
    public async Task A_locked_account_rejects_even_the_correct_password()
    {
        var email = NewEmail();
        await _factory.CreateUserAsync(email);
        var client = _factory.CreateApiClient();
        for (var i = 0; i < 5; i++) await Login(client, email, "Falsch123!");

        var response = await Login(client, email, ApiFactory.Password);

        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
        Assert.DoesNotContain("accessToken", await response.Content.ReadAsStringAsync(), StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task A_successful_login_resets_the_count_of_failed_attempts()
    {
        var email = NewEmail();
        await _factory.CreateUserAsync(email);
        var client = _factory.CreateApiClient();

        for (var i = 0; i < 4; i++) await Login(client, email, "Falsch123!");
        Assert.Equal(HttpStatusCode.OK, (await Login(client, email, ApiFactory.Password)).StatusCode);

        // Wäre der Zähler nicht zurückgesetzt, würde der erste dieser vier Versuche das Konto sperren
        for (var i = 0; i < 4; i++)
            Assert.Equal(HttpStatusCode.BadRequest, (await Login(client, email, "Falsch123!")).StatusCode);
    }

    [Fact]
    public async Task Locking_one_account_does_not_affect_another()
    {
        var gesperrt = NewEmail();
        var andere = NewEmail();
        await _factory.CreateUserAsync(gesperrt);
        await _factory.CreateUserAsync(andere);
        var client = _factory.CreateApiClient();
        for (var i = 0; i < 5; i++) await Login(client, gesperrt, "Falsch123!");

        Assert.Equal(HttpStatusCode.OK, (await Login(client, andere, ApiFactory.Password)).StatusCode);
    }

    [Fact]
    public async Task An_unknown_email_gets_the_same_plain_rejection_every_time()
    {
        var client = _factory.CreateApiClient();

        for (var i = 0; i < 7; i++)
            Assert.Equal(HttpStatusCode.BadRequest, (await Login(client, NewEmail(), "Falsch123!")).StatusCode);
    }

    [Fact]
    public async Task Too_many_login_requests_from_one_address_are_answered_with_429()
    {
        using var begrenzt = _factory.WithWebHostBuilder(b => b.UseSetting("RateLimiting:LoginPerMinute", "3"));
        var client = begrenzt.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = false, AllowAutoRedirect = false });

        for (var i = 0; i < 3; i++)
            Assert.Equal(HttpStatusCode.BadRequest, (await Login(client, NewEmail(), "Falsch123!")).StatusCode);

        var response = await Login(client, NewEmail(), "Falsch123!");

        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
        Assert.True(response.Headers.Contains("Retry-After"));
    }

    [Fact]
    public async Task The_rate_limit_applies_to_login_only()
    {
        using var begrenzt = _factory.WithWebHostBuilder(b => b.UseSetting("RateLimiting:LoginPerMinute", "1"));
        var client = begrenzt.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = false, AllowAutoRedirect = false });
        await Login(client, NewEmail(), "Falsch123!");

        var response = await client.PostAsync("/api/Auth/logout", null);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }
}
