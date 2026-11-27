FRENCHESCAPE ADMIN OVERLAY 1.5.0
================================

INTERFACE
- Compacte tabs: Dashboard, Lobbies, Spelers, Profiel, Gamefuncties,
  Presets en Instellingen.
- F9 opent/sluit het paneel; de toets is instelbaar.
- Live sessie en gedeelde spelerslijst komen uit de bestaande gamebridge.
- Spelerlijst verwijdert dubbele ID's. Onbekende waarden blijven onbekend.
- Teleport verplaatst uitsluitend jouw eigen avatar via de gamebridge.
- Noclip en snelheid werken lokaal tijdens een actieve match.
- Presets worden lokaal opgeslagen.
- Profielcode, naam, Ducats en unlockaantal komen uit de lokale cache.
  Dit bevestigt geen waarde op de server.

GRENS
De overlay doet geen rechtstreekse Firebase-writes en maakt geen beloningen,
Ducats, winsten of accountwijzigingen na. Ook leest of hergebruikt de overlay
geen auth-tokens. Deze grens voorkomt dat clientwrites backenddata vervalsen
of accountbeveiliging omzeilen.

De huidige gamebridge biedt geen open-lobby-index, cloudprofielbeheer,
serverbevestigde Ducatswijziging, remote Bring/Kill/Freeze, echte Spectate,
rolwijziging of matchbesturing. Daarom staan die acties niet als knoppen in
het paneel.

Voor serverbevestigde profielacties is een endpoint van de Firebase-eigenaar
nodig dat de gebruiker authenticeert, uitsluitend diens eigen profiel toestaat
en de opgeslagen waarde teruggeeft. Client-side checks zijn geen autorisatie.
De eerdere losse overlaylogin gaf CONFIGURATION_NOT_FOUND; deze versie
probeert die login niet opnieuw.

DE ORIGINELE GAME
index.html is alleen aangepast voor de versietitel. De gamebundels en game-CSS
zijn ongewijzigd; lokale beweging en teleport gebruiken de bestaande
gamebridge.

TESTSTATUS
- `deno lint assets\admin-panel.js`: geslaagd.
- `deno check assets\admin-panel.js`: geslaagd.
- `git diff --check`: geslaagd.
- Browser: gamepagina, admin-CSS, versie, F9 en zeven tabs gecontroleerd.
- Met een tijdelijke testbridge zijn deduplicatie, onbekende coördinaten en
  het aanroepen van de eigen-avatar-teleportfunctie gecontroleerd. De
  bridgebevestiging was gesimuleerd; dit is geen live teleporttest.
- Echte multiplayer-, Firebase- en profielwrites zijn niet uitgevoerd.
