FRENCHESCAPE ADMIN OVERLAY 1.4.0
================================

HUIDIGE IMPLEMENTATIE
- Afzonderlijke overlay op de bestaande gamepagina; standaard openen/sluiten
  met F9. De sneltoets is instelbaar en kan naar F9 worden teruggezet.
- Dashboard haalt lobbycode, eigen speler-ID, naam, rol en aantal spelers
  automatisch uit window.__FRENCHESCAPE_TEST_API__.getSnapshot().
- Spelerslijst gebruikt de live spelers-array van die bridge, dedupliceert
  op speler-ID en toont alleen velden die de bridge beschikbaar maakt:
  naam, ID, Warden/Vluchter-rol, coördinaten en lastSeen.
- Eigen avatar teleporteren naar een andere speler via de bestaande
  bridge-functie teleport(playerId). De doelspeler wordt niet verplaatst.
- Noclip en snelheid aanpassen via de globale game-test-state die de
  bestaande gamebundel daadwerkelijk gebruikt; alleen lokaal op de eigen
  client.
- Profielcode, naam, Ducats en unlockaantal worden uitsluitend uit de
  bestaande lokale profielcache gelezen. Presets en instellingen worden
  lokaal in deze browser bewaard.
- Bij ontbrekende bridge, spelerdata, lokale profielcache of fouten meldt de
  overlay dit expliciet. Er worden geen voorbeeldspelers of lobby's getoond.

WAT NIET BESCHIKBAAR IS
- De bridge levert geen lijst met open lobby's; de overlay toont daarom alleen
  de lobby van de huidige gamesessie en zoekt geen willekeurige lobbycodes.
- De bridge geeft geen health/down/dead-status, volledige roommetadata,
  cosmetica-catalogus of serverstatus door.
- De bridge biedt geen Bring, remote teleport, Kill, Freeze, echte camera-
  Spectate, team/warden-wijziging of andere beheeracties.
- Ducats en cosmetics worden niet gewijzigd. De getoonde waarden zijn lokale
  cachewaarden en zijn geen bewijs dat een backend ze heeft opgeslagen.
- Force-start/-end, wins forceren, spelerdata aanpassen en accountcodes
  enumereren zijn niet geïmplementeerd.
- Oneindige stamina, onsterfelijkheid en invisibility zijn niet beschikbaar
  als veilige, expliciet ondersteunde overlay-API.

FIREBASE / AUTHENTICATIE
De originele bundel bevat de Firebase-configuratie, Firebase Authentication
en Realtime Database-client. De client probeert de bestaande gameauthenticatie
te initialiseren, maar onderdrukt fouten in een interne helper. Firebase-
instanties, tokens en profiel-read/writefuncties worden niet gepubliceerd via
de gamebridge. De overlay start daarom geen aparte anonieme login en leest of
hergebruikt geen tokens, cookies of sessiegeheimen.

De vorige overlay probeerde zelf een anonieme login en kreeg:
CONFIGURATION_NOT_FOUND. Dit bevestigt dat die overlaylogin niet beschikbaar
is; het bewijst niet dat de gameclient in iedere deployment wel of niet
geauthenticeerd is. Op GitHub Pages ontbreken bovendien de game-serverroutes
`/api/auth/*` en `/api/account/*`.

Voor cloudprofielinzage of Ducatswijziging is ondersteuning van de Firebase-
eigenaar nodig:
1. Configureer een ondersteunde auth-provider voor de beoogde gebruikers.
2. Bied een server-side API aan die de huidige gebruiker authenticeert en
   wijzigingen beperkt tot diens eigen account.
3. Beperk Firebase Security Rules en serverchecks; vertrouw niet op een
   host-ID of rolcontrole in browser-JavaScript.
4. Laat de API de opgeslagen profielwaarde teruggeven zodat de client een
   wijziging pas na backendbevestiging toont.

De overlay maakt geen nieuwe backendingang, opent geen databasebeveiliging en
probeert geen andere accounts te lezen. De publieke Firebase webconfiguratie
is geen service-accountcredential.

BESTANDEN
- index.html (alleen de adminversie in titel/metadata bijgewerkt)
- assets/admin-panel.js
- assets/admin-panel.css
- README.md
- README_ADMIN_1.4.0_NL.txt
- PUSH_TO_GITHUB.bat

DE ORIGINELE GAME
index.html en assets/index-*.js / assets/index-*.css zijn voor deze update
niet aangepast. De gamebridge uit de bestaande geladen bundle wordt hergebruikt.

TESTSTATUS
- `deno check assets\admin-panel.js`: geslaagd.
- `deno lint assets\admin-panel.js`: geslaagd.
- `git diff --check`: geslaagd.
- Browsercontrole op de bestaande index: de gamepagina en admin-CSS laden;
  F9 opent/sluit het paneel, aangepaste sneltoetsen werken en alle zeven
  tabbladen zijn aanwezig.
- Met een tijdelijke testbridge in de browser zijn speler-deduplicatie,
  ontbrekende coördinaten, lokale noclip-state, teleport-aanroep van de eigen
  avatar, preset opslaan/toepassen en afhandeling van een ontbrekende bridge
  gecontroleerd.
- Deze bridgegegevens waren testinvoer, geen echte spelerdata. Er is geen
  live multiplayer- of Firebase-schrijfactie uitgevoerd.
- De lokale `file:`-browsercontext is geen geldige test voor GitHub Pages-
  authenticatie. De echte game/Firebase-configuratie, cloudprofielrechten en
  Ducatsopslag zijn dus niet live bevestigd. Backendwrites worden niet als
  getest of succesvol geclaimd, omdat de overlay ze niet uitvoert.
