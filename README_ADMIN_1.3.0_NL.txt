FRENCHESCAPE ADMIN OVERLAY 1.3.0
================================

DOEL
Deze update vervangt uitsluitend de admin-overlaybestanden. De originele
Frenchescape index.html, game-JavaScript en CSS moeten ongewijzigd blijven.
De overlay gebruikt de bestaande __FRENCHESCAPE_TEST_API__ en leest/schrijft
naar de Firebase Realtime Database van de bestaande game.

INSTALLEREN
1. Maak eerst een backup van je repository.
2. Pak deze ZIP uit in de hoofdmap van Frenchescape_REPO_CLEAN.
3. Laat alleen deze twee bestanden vervangen:
   - assets/admin-panel.js
   - assets/admin-panel.css
4. Laat index.html en alle assets/index-*.js / assets/index-*.css ongemoeid.
5. Test eerst op je eigen GitHub Pages-testkopie en in een eigen testkamer.
6. Commit/push pas nadat de browserconsole en de belangrijkste gameflows getest zijn.

NIEUWE / UITGEBREIDE FUNCTIES
- Instelbare open/sluit-toets, standaard F9.
- Benoemde presets, meerdere presets bewaren en toepassen.
- Presets bewaren lokale cheats: noclip, snelheid, No Death, Infinite Stamina
  en sneltoets.
- Kamer ophalen via de bestaande vierlettercode; actieve gamekamer wordt
  automatisch ingevuld wanneer de game-bridge een snapshot heeft.
- Spelerslijst met rol, health/down/dead-status, positie en lastSeen.
- Teamoverzicht: Warden en Vluchters.
- Eigen avatar teleporteren naar de positie van een geselecteerde speler via
  de bestaande game-bridge. Dit verplaatst NIET de andere speler.
- Live volgen in het adminpanel via databasecoördinaten (geen gamecamera-
  spectatefunctie).
- Warden/Vluchter rol toewijzen in Versus; huidige Warden wordt bij een
  overname Vluchter.
- Down-event voor een geselecteerde survivor. Dit is geen echte freeze:
  het zet de speler in de game's neergehaalde toestand en start bleed-out.
- Revive/Reset-event voor een survivor: health, down/dead-status en revive-
  teller worden hersteld.
- Force Start vanuit een lobby.
- Force End met overwinning voor Vluchters/team of Warden/gameover.
- Force Win volgens je eigen huidige rol. Als je Warden bent, worden de
  Vluchters dood gezet en wordt gameover ingesteld.
- Franse grammatica-seal overslaan in een kamer met subject "french".
- Eigen No Death / Infinite Stamina via de bestaande revive/Tweede Adem-event.
- Cloud-profiel opzoeken met Cloud Code.
- Ducats-saldo instellen of verhogen.
- Alle 24 cosmetic-ID's aan unlockedIds toevoegen.

BELANGRIJKE GRENZEN
Deze functies zijn bewust NIET als nepknoppen toegevoegd:
- Invisibility: de huidige gamecode heeft geen algemene invisibility-flag of
  remote handler.
- Possess: de game exposeert geen remote input-/besturingskanaal voor een
  andere speler.
- Echte camera-spectate: de React-camera-/spectatorstate is niet beschikbaar
  via de bestaande bridge. Alleen de tracker in dit paneel is beschikbaar.
- Bring / andere spelers naar een willekeurige coördinaat teleporteren:
  de doelclient blijft zijn eigen lokale positie schrijven; een losse
  databasepatch kan daardoor worden overschreven.
- Kick: er is geen betrouwbaar kick-/boot-event voor de doelclient. Alleen
  de speler-node verwijderen kan door de client weer aangemaakt worden.
- Arbitrary teleport to location: de bestaande bridge ondersteunt alleen
  teleport naar een andere speler, niet naar een ingevoerde x/y-locatie.
- Echte Freeze: de beschikbare event is een downed/bleed-out-event, geen
  bewegingsvergrendeling.
- Generieke extra teams: de game heeft in Versus alleen Warden en Vluchters.
- De Franse skip zet de room-seal "grammar" op opgelost; dit is geen algemene
  profiel-/schooloefeningenhistoriek.

FIREBASE / RECHTEN
- De overlay meldt Firebase PERMISSION_DENIED als de Realtime Database-regels
  een actie weigeren. De code probeert geen regels te omzeilen.
- De overlay gebruikt Firebase anonieme authenticatie via het bestaande
  Firebase-project. De browser krijgt geen service-account of admin secret.
- De Firebase Web API-key in de publieke frontendconfiguratie is geen
  service-accountsecret. De echte bescherming hoort in Firebase Security
  Rules of een server-side adminfunctie te zitten.
- De hostcontrole in de overlay is uitsluitend een client-side UI-check en
  GEEN beveiliging. Een publieke GitHub Pages-pagina kan door bezoekers
  geopend en aangepast worden. Als Firebase anonieme schrijftoegang toestaat,
  kunnen bezoekers mogelijk ook room-/profieldata aanpassen.
- Publiceer deze overlay dus niet als publieke adminconsole voordat je
  server-side ownerautorisatie en passende Firebase-regels hebt ingesteld.
- Profile editing voor andere Cloud Codes is alleen beschikbaar als de
  Firebase-regels de anonieme account toestaan te schrijven. Gebruik dit
  uitsluitend voor accounts die je mag beheren.

TESTSTATUS
De JavaScript-syntax en de ZIP-inhoud zijn lokaal gecontroleerd. De live
Firebase Security Rules, CORS/auth-instellingen, browserinteractie en alle
acties met echte spelers zijn NIET vanuit deze omgeving getest. Een zichtbare
knop betekent niet dat Firebase de write noodzakelijk zal toestaan.
