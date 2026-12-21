using System.Security.Cryptography;

namespace backend.Data
{
    // Passwörter der Demo-Konten stehen nicht im Code und nicht im Repository.
    // Sie kommen aus der Konfiguration (Seed:AdminPassword, Seed:EmployeePassword, z. B. als Umgebungsvariable oder User Secret).
    // Fehlen sie, wird beim Anlegen der Konten ein zufälliges Passwort erzeugt und einmal in der Konsole ausgegeben.
    public static class SeedPasswords
    {
        private const string Kleinbuchstaben = "abcdefghijkmnopqrstuvwxyz";
        private const string Grossbuchstaben = "ABCDEFGHJKLMNPQRSTUVWXYZ";
        private const string Ziffern = "23456789";
        private const string Sonderzeichen = "!#$%&*+-=?";

        public static string Resolve(string? konfiguriert) =>
            string.IsNullOrWhiteSpace(konfiguriert) ? Generate() : konfiguriert;

        // 20 Zeichen aus allen vier Gruppen, damit die Passwortregeln von Identity erfüllt sind
        public static string Generate()
        {
            var zeichen = new List<char>
            {
                Zufall(Kleinbuchstaben), Zufall(Grossbuchstaben), Zufall(Ziffern), Zufall(Sonderzeichen),
            };
            var alle = Kleinbuchstaben + Grossbuchstaben + Ziffern + Sonderzeichen;
            while (zeichen.Count < 20) zeichen.Add(Zufall(alle));

            // Mischen (Fisher-Yates), damit die vier Pflichtzeichen nicht immer vorne stehen
            for (var i = zeichen.Count - 1; i > 0; i--)
            {
                var j = RandomNumberGenerator.GetInt32(i + 1);
                (zeichen[i], zeichen[j]) = (zeichen[j], zeichen[i]);
            }
            return new string(zeichen.ToArray());
        }

        private static char Zufall(string quelle) => quelle[RandomNumberGenerator.GetInt32(quelle.Length)];
    }
}
