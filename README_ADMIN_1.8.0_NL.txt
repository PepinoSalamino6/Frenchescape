FRENCHESCAPE ADMIN OVERLAY 1.8.0
================================

WAT JE ZIET
- F9 opent/sluit het paneel na aanmelding met een adminaccount.
- Alleen een Firebase Authentication-account met de custom claim
  `admin: true` krijgt toegang tot de overlay.
- De admin-sessie wordt alleen voor de huidige browsersessie bewaard.
- Sessie, lobbycode, spelerslijst en teamoverzicht komen uit de bestaande
  gamebridge.
- Teleport, noclip en snelheid werken uitsluitend lokaal volgens de
  beschikbare gamebridge.
- Lokale presets kunnen worden opgeslagen, geladen, hernoemd en verwijderd.
- Profielinformatie wordt alleen uit de lokale cache getoond.

FIREBASE AUTHENTICATION EN PRESETS
De login gebruikt het aparte Firebase-project `admin-panel-c0fd6` en
Email/Password Authentication. Het adminaccount moet handmatig in Firebase
Authentication worden aangemaakt en de custom claim `admin: true` hebben.
Alleen toevoegen aan de gebruikerslijst is niet genoeg. De claim kan uitsluitend
met een vertrouwde Admin SDK-omgeving worden ingesteld; nooit vanuit de browser.
Een service-accountbestand, privésleutel of wachtwoord mag niet in deze repo
of statische website terechtkomen.

Cloudpresets staan in één Firestore-document: `adminSettings/presets`. De
documentinhoud bestaat uit `presets` (een lijst met naam, noclip, speed en
hotkey) plus `updatedAt`. Bij de eerste succesvolle adminlogin worden lokale
presets samengevoegd: bestaande cloudnamen winnen bij een naamconflict
(hoofdletterongevoelig), unieke lokale presets worden toegevoegd. Daarna is de
cloud leidend en wordt de lokale opslag alleen als cache bijgewerkt. Als
Firestore niet beschikbaar is of regels toegang weigeren, blijven presetacties
uitgeschakeld en verschijnt een foutmelding.

Maak in `admin-panel-c0fd6` een Cloud Firestore-database aan en publiceer deze
regels:

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isAdmin() {
      return request.auth != null && request.auth.token.admin == true;
    }

    match /adminSettings/presets {
      allow read: if isAdmin();
      allow create, update: if isAdmin()
        && request.resource.data.keys().hasOnly(['presets', 'updatedAt'])
        && request.resource.data.keys().hasAll(['presets', 'updatedAt'])
        && request.resource.data.presets is list
        && request.resource.data.updatedAt is timestamp;
      allow delete: if isAdmin();
    }

    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

Kies bij het aanmaken een database-regio zorgvuldig; de regio kan later niet
eenvoudig worden gewijzigd. Voeg in Firebase Authentication ook de echte
GitHub Pages-hostnaam en `localhost` toe aan Authorized domains. De Firebase
Web-configuratie in de browser is publieke clientconfiguratie, geen
admincredential.

BELANGRIJKE GRENZEN
Deze login schermt de overlay-interface af en de Firestore-regels beschermen
alleen het presetdocument. Dit maakt geen serverendpoint en geeft geen
bevoegdheid om de bestaande game-database te beschrijven. Er worden geen
currency- of accountwijzigingen uitgevoerd. Voor serveracties is een
afzonderlijke backend nodig die het Firebase ID-token en de adminrol
server-side controleert, invoer valideert en wijzigingen auditt.

De gamebridge biedt geen geautoriseerde functies voor het wijzigen van
posities van andere spelers, Bring, Kill, Freeze, echte Spectate,
rolwijziging of matchbesturing. Die acties worden niet als werkende functies
aangeboden.

DE ORIGINELE GAME
De originele gamebundel en game-CSS zijn niet aangepast. De aparte Firebase
Auth-initialisatie raakt de bestaande game-Firebase-integratie niet aan.

TESTSTATUS
- `deno lint assets\admin-panel.js`: geslaagd.
- `deno check assets\admin-panel.js`: geslaagd.
- `git diff --check`: geslaagd.
- Lokale browser: Firebase SDK laadt, F9 toont het loginvenster en het paneel
  blijft verborgen zonder geautoriseerde adminsessie.
- Geen echte gebruikerslogin, custom-claimtoekenning, Firestore-write,
  multiplayeractie of game-databasewrite getest.
