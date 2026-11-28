# Frenchescape — Admin-overlay 2.1.0

Dit is de bestaande statische Frenchescape-build met de afzonderlijke admin-overlay. De originele gamebundels blijven behouden. Het panel opent/sluit standaard met **F9**.

## Admin-overlay 2.1.0

De overlay gebruikt Google-login voor het adminpanel. De toegestane accounts staan in `assets/admin-panel.js`. De adminlogin is gescheiden van de game-database.

### Spelersacties
- **Naar speler** verplaatst jouw eigen avatar via de bestaande gamebridge.
- **Bring to me** schrijft jouw huidige positie eenmalig naar de databasepositie van de geselecteerde speler.
- **Freeze** leest de huidige positie van de geselecteerde speler en schrijft die positie iedere 120 ms opnieuw totdat je de toggle uitschakelt.
- **Possess** spiegelt jouw eigen x/y-positie iedere 120 ms naar de geselecteerde speler. Dit is geen volledige overname van toetsen, interacties of animaties.

Bring, Freeze en Possess gebruiken de Firebase Realtime Database REST-interface van de bestaande game. Er is geen aparte API-server nodig als de database de acties toestaat. Als de database de toegang weigert, toont het panel de fout. De actieve gameclient kan zelf ook positie-updates blijven sturen; daardoor kunnen Freeze en Possess conflicteren met de normale client.

### Technische databasepaden
- Gewone spelers: `/rooms/{ROOMCODE}/players/{PLAYERID}`
- Warden: `/rooms/{ROOMCODE}/monster`
- Firebase-project: `francais-escaperoom`

De overlay gebruikt daarnaast het afzonderlijke Firebase-project `admin-panel-c0fd6` voor adminlogin en cloudsynchronisatie van presets. Dit verleent op zichzelf geen toegang tot de game-database.

## Grenzen
- De gamebridge toont de huidige lobby en spelers, maar bevat geen globale index om alle open lobbies te ontdekken.
- De huidige bridge biedt geen event om live Franse vragen automatisch te beantwoorden.
- Possess is momenteel positie-mirroring; echte volledige besturing vereist input-routing in de gameclient.
- Freeze en Possess stoppen automatisch bij het sluiten van het paneel, het verlaten van de lobby, het verdwijnen van de speler of een databasefout.

Zie `README_ADMIN_2.1.0_NL.txt`, `DATABASE_ARCHITECTUUR_NL.txt` en `ADMIN_BACKEND_CONTRACT_2.0_NL.md` voor details.

## Publiceren

Voer `PUSH_TO_GITHUB.bat` uit vanuit Windows of gebruik Git om de gewijzigde bestanden te committen en naar `main` te pushen. Het script force-pusht niet. Behoud je bestaande `.git`-map wanneer je dit ZIP-bestand over je lokale repository uitpakt.
