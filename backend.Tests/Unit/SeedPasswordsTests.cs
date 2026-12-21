using backend.Data;

namespace backend.Tests.Unit;

public class SeedPasswordsTests
{
    [Fact]
    public void A_generated_password_meets_the_password_rules()
    {
        for (var i = 0; i < 200; i++)
        {
            var pw = SeedPasswords.Generate();

            Assert.True(pw.Length >= 8);
            Assert.Contains(pw, char.IsLower);
            Assert.Contains(pw, char.IsUpper);
            Assert.Contains(pw, char.IsDigit);
            Assert.Contains(pw, c => !char.IsLetterOrDigit(c));
        }
    }

    [Fact]
    public void Generated_passwords_differ_every_time()
    {
        var alle = Enumerable.Range(0, 100).Select(_ => SeedPasswords.Generate()).ToHashSet();

        Assert.Equal(100, alle.Count);
    }

    [Fact]
    public void A_configured_password_is_used_as_it_is()
    {
        Assert.Equal("Mein-Passwort-1", SeedPasswords.Resolve("Mein-Passwort-1"));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Without_a_configured_password_a_random_one_is_created(string? leer)
    {
        var pw = SeedPasswords.Resolve(leer);

        Assert.False(string.IsNullOrWhiteSpace(pw));
        Assert.NotEqual(SeedPasswords.Resolve(leer), pw);
    }

    [Fact]
    public void The_repository_code_contains_no_demo_password()
    {
        var wurzel = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "backend", "Data"));
        var text = string.Concat(Directory.GetFiles(wurzel, "*.cs").Select(File.ReadAllText));

        Assert.DoesNotContain("PASSWORT-ENTFERNT", text);
        Assert.DoesNotContain("PASSWORT-ENTFERNT", text);
    }
}
