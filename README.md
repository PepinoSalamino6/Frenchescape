# Frenchescape — GitHub Pages build

Deze map is opnieuw opgebouwd op basis van de originele website-download van **27 november 2026**. De originele Firebase-projectconfiguratie en de bestaande kamer-/spelersstructuur zijn behouden. Het testpanel is uitsluitend aan deze GitHub-build toegevoegd.

## Testpanel openen

Open de gepubliceerde site met `?testmenu=1` achter de URL:

`https://pepinosalamino6.github.io/Frenchescape/?testmenu=1`

Het panel verschijnt alleen wanneer je in een multiplayerkamer zit.

## Functies

- **Noclip:** schakelt de muurcollision van jouw lokaal bestuurde avatar uit.
- **Snelheid:** 1× tot 10× voor jouw lokale avatar (Overlever of Warden).
- **Teleport:** verplaatst alleen jouw eigen avatar naar de laatst waargenomen positie van een andere speler.
- **Spelerslijst:** toont naam, speler-ID, rol en tijdstip van de laatste update.

De teleport gebruikt de bestaande positie-updatepaden uit de gamebundle: `Sv(roomCode, playerId, updates)` voor de eigen Overlever en `Iv(roomCode, monster)` voor de lokale Warden. De heartbeat van het testpanel gebruikt alleen `Sv` voor de eigen speler en schrijft uitsluitend `lastSeen` bij.

## Multiplayer / Firebase

De build gebruikt hetzelfde Firebase-project en dezelfde Realtime Database-kamerstructuur als de originele frontend:

- `rooms/{ROOMCODE}`
- `rooms/{ROOMCODE}/players/{PLAYER_ID}`

GitHub Pages host alleen statische frontendbestanden; het maakt geen nieuwe backend of Firebase-beheerdersrechten aan. Spelers van de originele website en deze GitHub-versie kunnen dezelfde kamer gebruiken zolang de bestaande Firebase-regels beide clients blijven toelaten. Ik heb de actuele Firebase-regels niet gewijzigd of getest.

**Beveiligingswaarschuwing:** de originele gamebundle bevat bij een `PERMISSION_DENIED`-fout een voorbeeldregel met algemene lees-/schrijftoegang op `rooms`. Dat is alleen helptekst in de frontend, geen bewijs van de werkelijk ingestelde database-regels. Kopieer die open regels niet naar Firebase Console: daarmee zou je alle kamers publiek lees- en schrijfbaar kunnen maken.

## Beperkingen die uit de broncode blijken

1. **Geen beveiligd adminpanel.** `?testmenu=1` verbergt het panel alleen in de normale interface. Iedereen die de URL kent, kan het openen. Er is geen server-side rolcontrole toegevoegd.
2. **Geen perfecte online/offline-indicator voor elke originele client.** Tijdens de game vernieuwt de originele survivor-client `lastSeen` ongeveer iedere seconde via `Sv`. De Warden-client schrijft zijn positie echter via `Iv` naar `rooms/{ROOMCODE}/monster` en vernieuwt daarmee niet automatisch `players/{PLAYER_ID}/lastSeen`. Daarom toont het panel “recent bijgewerkt” of “geen recente update”; dat laatste bewijst niet dat iemand offline is. Het testpanel stuurt zelf iedere 6 seconden een heartbeat naar de eigen spelersrecord, ook wanneer jij de Warden bent.
3. **Account-API ontbreekt op GitHub Pages.** De originele bundle bevat ook requests naar `/api/auth/*` en `/api/account/*` voor onder meer inloggen, registreren, accountherstel en accountprofielsynchronisatie. Deze serverroutes zitten niet in de HTTrack-download en GitHub Pages voert geen backendcode uit. Die accountfuncties zijn dus niet gegarandeerd beschikbaar op de GitHub-kopie. De Firebase-roommultiplayer is een afzonderlijk onderdeel.
4. **Zes externe studieafbeeldingen blijven op de originele host staan.** De bundle verwijst naar twee Engelse en vier Franse leerstof-/studieafbeeldingen. HTTrack vond ze niet omdat ze alleen vanuit de JavaScript-bundle worden geladen. De paden zijn omgezet naar absolute publieke URL's op `frenchescape.ai.studio`; de afbeeldingen worden dus niet in deze ZIP gekopieerd en blijven afhankelijk van beschikbaarheid op die host. Ze horen bij de studiemateriaal-/quizsecties, niet bij de kaart- of bewegingsbesturing.
5. Er zijn geen source maps of originele ontwikkelbestanden in de download gevonden. De wijzigingen zijn daarom gericht aangebracht in de productie-JavaScript-bundle.

## Controle

De bijgewerkte JavaScript-bestanden zijn statisch op syntax gecontroleerd en de ZIP-structuur is gecontroleerd. Een live browser-/Firebase-test is niet uitgevoerd in deze omgeving; de daadwerkelijke acceptatie van writes hangt af van de actuele Firebase Security Rules en moet op de gepubliceerde site worden getest.

## Publiceren

Vervang de bestanden in de repository-root met deze map nadat je eerst een lokale backup en een backup-branch hebt gemaakt. Gebruik geen `git push --force` en overschrijf geen niet-gecommitte lokale wijzigingen.
