# Frenchescape — Admin-overlay 2.2.0

Dit is de bestaande statische Frenchescape-build met de afzonderlijke admin-overlay. De originele gamebundels blijven behouden. Het panel opent/sluit standaard met **F9**.

## Players-tab

Iedere speler in de huidige lobby krijgt een eigen actierij met vier knoppen:

- **Teleport** — verplaatst jouw eigen avatar naar die speler via de bestaande gamebridge.
- **Bring** — schrijft jouw actuele positie eenmalig naar de spelerrecord.
- **Freeze** — toggle per speler. Bij inschakelen wordt diens actuele positie opgeslagen en iedere 120 ms opnieuw geschreven; klik opnieuw om uit te schakelen.
- **Possess** — toggle per speler. De geselecteerde speler volgt jouw actuele x/y-positie; klik opnieuw om uit te schakelen.

Freeze en Possess zijn per speler onafhankelijk. Op dezelfde speler zijn ze onderling exclusief. Je kunt dus bijvoorbeeld meerdere spelers bevriezen, of verschillende spelers laten volgen.

Bring, Freeze en Possess gebruiken Firebase Realtime Database REST naar de bestaande gamepaden:
- Gewone spelers: `/rooms/{ROOMCODE}/players/{PLAYERID}`
- Warden: `/rooms/{ROOMCODE}/monster`

De gameclient van een doelspeler kan diens eigen positie blijven schrijven en daarmee een remote actie overschrijven. Possess is positierelatie/mirroring en neemt geen toetsen, interacties of animaties over.

## Overige onderdelen

De overige tabs, adminlogin, lokale profielweergave en presets zijn behouden. De gamebundels zijn niet aangepast.

## Publiceren

Pak de updatebestanden uit over je bestaande repositorymap. **Behoud je bestaande `.git`-map.** Controleer daarna `git status`, commit de vier gewijzigde/bijgevoegde bestanden en push naar `main`.
