FRENCHESCAPE ADMIN OVERLAY 1.7.0
================================

WAT JE ZIET
- F9 opent/sluit het paneel; de sneltoets is instelbaar en lokaal opgeslagen.
- Sessie, lobbycode en gedeelde spelerslijst komen uit de bestaande gamebridge.
- De spelerslijst verwijdert dubbele ID's en toont teams op basis van de
  rollen die de gamebridge doorgeeft, ook op het dashboard.
- Teleport verplaatst jouw avatar lokaal naar een speler in de huidige lobby.
- Noclip en snelheid veranderen alleen de lokale gameclient en resetten bij
  het einde van een match of wanneer de gamebridge wegvalt.
- Lokale presets kunnen worden opgeslagen, geladen, hernoemd en verwijderd.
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

De statische admin-overlay heeft geen geautoriseerde serverfunctie om currency
van accounts te wijzigen of posities van andere spelers te veranderen. Een
GitHub Pages-link of toegang tot de gewone gameclient is geen adminautorisatie.
Voor een echte implementatie moet een backend bij elk verzoek de identiteit en
adminrol controleren, invoer valideren, wijzigingen atomair uitvoeren en een
auditrecord opslaan. Bulkdoelgroepen moeten door de server worden bepaald; de
browser mag geen accounts verzamelen of doorzoeken. Een wijziging van andermans
positie vereist bovendien een expliciet toegestane serveractie en bevestiging
van de game. Geheimen of bevoorrechte credentials horen niet in de frontend.

DE ORIGINELE GAME
De originele gamebundel en game-CSS zijn niet aangepast. De overlay gebruikt
de bestaande gamebridge voor de ondersteunde lokale functies.

TESTSTATUS
- `deno lint assets\admin-panel.js`: geslaagd.
- `deno check assets\admin-panel.js`: geslaagd.
- `git diff --check`: geslaagd.
- Browser/UI: F9, tabs, ontbrekende bridge, teamoverzicht, dubbele speler-ID's
  en presets gecontroleerd met een tijdelijke mockbridge.
- Geen live multiplayerteleport, Firebase-toegang of profielwrite getest.
