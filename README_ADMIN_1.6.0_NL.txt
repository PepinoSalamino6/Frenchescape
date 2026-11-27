FRENCHESCAPE ADMIN OVERLAY 1.6.0
================================

WAT JE ZIET
- F9 opent/sluit het paneel; de sneltoets is instelbaar.
- Sessie, lobbycode en gedeelde spelerslijst komen uit de bestaande gamebridge.
- De spelerslijst verwijdert dubbele ID's en toont teams op basis van de
  rollen die de gamebridge doorgeeft.
- Teleport verplaatst jouw avatar lokaal naar een speler in de huidige lobby.
- Noclip en snelheid veranderen alleen de lokale gameclient.
- Presets worden lokaal opgeslagen.
- Profielinformatie wordt alleen uit de lokale cache getoond.

BELANGRIJKE GRENZEN
De teleportbridge verplaatst jouw avatar lokaal en roept daarna de bestaande
game-update aan. Die update rapporteert geen betrouwbare bevestiging van
netwerksynchronisatie. Daarom meldt het paneel alleen de lokale verplaatsing.

De gamebridge deelt geen open-lobby-index of beveiligde admin-API. Ze biedt
ook geen geautoriseerde functies voor Bring, Kill, Freeze, echte Spectate,
rolwijziging, stamina/onschendbaarheid, willekeurige locatie-teleport of
matchbesturing. Die acties worden niet als werkende knoppen aangeboden.

Er worden geen aparte Firebase-login, directe databasewrites, account-
enumeratie of Ducatswijzigingen uitgevoerd. De profielcache bevestigt geen
serverwaarde. Voor cloudacties is een door de game-eigenaar beheerde,
geauthenticeerde server-API nodig.

DE ORIGINELE GAME
De originele gamebundel en game-CSS zijn niet aangepast. De overlay gebruikt
de bestaande gamebridge voor de ondersteunde lokale functies.

TESTSTATUS
- `deno lint assets\admin-panel.js`: geslaagd.
- `deno check assets\admin-panel.js`: geslaagd.
- `git diff --check`: geslaagd.
- Browser: F9, versie, stylesheet, teamoverzicht en dubbele speler-ID's met
  een tijdelijke mockbridge gecontroleerd.
- Geen live multiplayerteleport, Firebase-toegang of profielwrite getest.
