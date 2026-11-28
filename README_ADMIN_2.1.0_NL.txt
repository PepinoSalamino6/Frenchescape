FRENCHESCAPE ADMIN 2.1.0
========================

Deze versie behoudt de originele gamebundel en voegt bediening toe aan de admin-overlay.

Nieuwe remote acties:
- Bring to me: schrijft de huidige positie van de admin naar de spelerrecord in de huidige lobby.
- Freeze: leest de geselecteerde positie in en schrijft die iedere 120 ms opnieuw totdat Freeze wordt uitgezet.
- Possess: spiegelt de positie van de admin iedere 120 ms naar de geselecteerde speler. Dit is positie-mirroring; het neemt geen toetsen, interacties, animaties of clientbesturing over.

Techniek:
- De acties gebruiken de Firebase Realtime Database REST API van het bestaande gameproject.
- Databasepad voor gewone spelers: /rooms/{ROOMCODE}/players/{PLAYERID}.
- Databasepad voor Warden: /rooms/{ROOMCODE}/monster.
- Geen aparte API-server wordt gebruikt. De database moet de gebruikte lees-/schrijfacties toestaan. Bij geweigerde toegang toont het panel de fout.
- De actieve gameclient kan eigen positie-updates blijven sturen. Daardoor kunnen Freeze en Possess conflicteren met de client en zijn ze afhankelijk van het schrijfgedrag van de game.
- Bij sluiten van het paneel, wisselen van lobby of verlaten van de speler wordt de herhaalde bediening gestopt.

Beperkingen:
- Possess spiegelt alleen x/y-positie; geen volledige input- of interactieovername.
- Er is geen globale lobby-index in de huidige gameclient; lobby-browser voor alle open kamers is dus niet opgenomen.
- De Franse vraag-flow heeft geen bruikbare event-bridge naar de overlay; live auto-answer is niet geactiveerd.

Test de nieuwe acties eerst in een eigen/private lobby.
