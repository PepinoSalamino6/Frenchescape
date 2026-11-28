FRENCHESCAPE ADMIN 2.2.0
========================

Players-tab vernieuwd:
- Iedere speler heeft in de eigen rij vier acties: Teleport, Bring, Freeze en Possess.
- Teleport verplaatst jouw avatar naar de gekozen speler via de bestaande gamebridge.
- Bring schrijft jouw huidige positie eenmalig naar de gekozen speler.
- Freeze is een toggle per speler: de positie bij inschakelen wordt iedere 120 ms opnieuw geschreven totdat je de toggle uitschakelt.
- Possess is een toggle per speler: de gekozen speler volgt jouw actuele x/y-positie totdat je de toggle uitschakelt.
- Meerdere spelers kunnen onafhankelijk Freeze of Possess gebruiken; op dezelfde speler zijn Freeze en Possess onderling exclusief.
- Bedieningen stoppen automatisch bij het sluiten van het paneel, uitloggen, wisselen van lobby, verlaten van een speler of een databasefout.

Beperkingen:
- Teleport gebruikt de bestaande gamebridge en verplaatst alleen jouw avatar.
- Bring, Freeze en Possess schrijven posities naar de bestaande Realtime Database. Ze nemen geen volledige clientinput, interacties of animaties over.
- De normale gameclient van een doelspeler kan diens eigen positie blijven schrijven en daarmee de actie overschrijven.
- Geen live multiplayer-test uitgevoerd. Test eerst met een eigen lobby.
