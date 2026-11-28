FRENCHESCAPE ADMIN OVERLAY 1.9.0
================================

GOOGLE-LOGIN EN BEHEERDERSTOEGANG
- Aanmelden gebeurt uitsluitend via Google; er is geen e-mail/wachtwoordformulier.
- Alleen deze geverifieerde Google-accounts krijgen toegang:
  - pepijn.coo@gmail.com
  - pepijn.cooreman@gmail.com
  - pepke.alt@gmail.com
- Andere accounts en aanmeldingen via een andere provider worden geweigerd en
  direct uitgemeld.
- De admin-sessie wordt alleen voor de huidige browsersessie bewaard.

Firebase-configuratie voor project `admin-panel-c0fd6`:
1. Schakel in Firebase Authentication bij Sign-in method Google in.
2. Schakel Email/Password uit als die provider eerder was ingeschakeld.
3. Voeg de echte websitehostnaam en `localhost` toe aan Authorized domains.
4. Publiceer de Firestore-regels hieronder; Firestore-presets vereisen dezelfde
   Google-provider-, verificatie- en e-mailcontrole als de overlay.

De Firebase Web-configuratie is publieke clientconfiguratie. Plaats geen
service-account, privésleutel of andere servergeheimen in deze statische repo.

FIRESTORE-REGELS VOOR CLOUDPRESETS
```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isAdmin() {
      return request.auth != null
        && request.auth.token.email_verified == true
        && request.auth.token.firebase.sign_in_provider == 'google.com'
        && request.auth.token.email in [
          'pepijn.coo@gmail.com',
          'pepijn.cooreman@gmail.com',
          'pepke.alt@gmail.com'
        ];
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

GRENZEN
De e-mailcontrole in de overlay beschermt de interface; de Firestore-regels
controleren de identiteit opnieuw server-side voor cloudpresets. Dit maakt geen
serverendpoint en verleent geen bevoegdheid om de bestaande game-database te
schrijven. Voor serveracties is een afzonderlijke backend nodig die het
Firebase ID-token en de rol server-side controleert, invoer valideert en
wijzigingen auditt.

De gamebridge biedt geen geautoriseerde functies voor het wijzigen van posities
van andere spelers, Bring, Kill, Freeze, echte Spectate, rolwijziging of
matchbesturing. Die acties worden niet als werkende functies aangeboden.
