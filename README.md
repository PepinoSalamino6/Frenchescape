# Frenchescape – GitHub Pages repository

Dit archief is ingericht als de **inhoud van de repository-root**. De game staat direct op `index.html`; je hoeft geen submap `frenchescape.ai.studio` te openen.

## Rechtstreeks hosten met GitHub Pages

1. Pak deze ZIP uit op je computer.
2. Upload **alle bestanden en mappen ín** de uitgepakte map naar de root van je GitHub-repository (dus `index.html` en `assets/` moeten direct zichtbaar zijn op het hoogste niveau).
3. Commit/push naar de branch `main`.
4. Open **Settings → Pages** in GitHub.
5. Kies **Deploy from a branch**, selecteer `main` en map `/(root)`, en sla op.
6. Na de Pages-deploy staat de site op `https://<gebruikersnaam>.github.io/<repository>/`.

Upload de ZIP niet als één los bestand naar de repository: GitHub Pages pakt die ZIP niet automatisch uit. Upload de uitgepakte inhoud.

## Testmenu

Open de gepubliceerde site met `?testmenu=1`, bijvoorbeeld:

`https://<gebruikersnaam>.github.io/<repository>/?testmenu=1`

Het testmenu opent tijdens actieve gameplay in de ondersteunde multiplayer-spelmodi. Zonder die parameter blijft het verborgen. Meer informatie staat in [TROLLMENU_TESTMODUS.md](TROLLMENU_TESTMODUS.md).

## Multiplayer / Firebase

De bestaande Firebase Realtime Database-configuratie in de aangeleverde clientbuild is behouden. GitHub Pages host alleen de statische bestanden; het vervangt of beheert de Firebase-backend niet. Als Firebase Authentication op de nieuwe Pages-host een domeinmelding geeft, moet de GitHub Pages-hostnaam in Firebase Console bij de toegestane domeinen worden toegevoegd. Databasebeveiligingsregels blijven bepalend voor welke clients gegevens mogen lezen of wijzigen.

## Bekende beperking van de aangeleverde ZIP

De bron-ZIP bevatte geen `assets/aistudio/`-afbeeldingsbestanden, terwijl de app zes van zulke afbeeldingen aanroept. De verwijzingen zijn relatief gemaakt zodat ze op een GitHub Pages-projectsite correct naar de repository verwijzen, maar de zes ontbrekende originele bestanden moeten nog uit de oorspronkelijke projectbron worden toegevoegd. De lijst staat in `assets/aistudio/ONTBREKENDE_BRONBESTANDEN.txt`.
