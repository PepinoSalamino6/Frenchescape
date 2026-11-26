# Trollmenu – testmodus

Deze GitHub Pages-versie bevat de bestaande statische gamebuild met de opt-in testlaag. De oorspronkelijke spelbestanden en stylesheet zijn behouden; de testlaag is toegevoegd in de JavaScript-bundle.

## Openen

Voeg `?testmenu=1` toe aan de gepubliceerde URL. Voorbeeld:

`https://<gebruikersnaam>.github.io/<repository>/?testmenu=1`

Het menu wordt automatisch zichtbaar zodra een actieve game start. Zonder deze parameter blijft het verborgen.

## Ondersteunde modi en functies

In de aangeleverde gamebuild zijn `versus` (Jachtmodus) en `coop` de multiplayer-spelmodi. Het testmenu is alleen actief tijdens gameplay in deze modi.

- Deelnemerslijst uit de bestaande kamerdata met een indicatie op basis van `lastSeen` (heartbeat).
- **Teleport** verplaatst alleen jouw eigen avatar naar de actuele positie van de gekozen deelnemer.
- Bewegingssnelheid voor je eigen avatar: 1,0× tot 3,0×.
- No-clip voor je eigen lokale besturing.
- De game gebruikt de bestaande multiplayerpositie-sync om je avatarpositie door te geven.

## Bewuste grenzen

Er zijn geen functies toegevoegd om andere spelers op afstand te verplaatsen of uit te schakelen, geen automatische overwinning en geen kunstmatige/infinite scores. De meegeleverde website is een statische browserbuild zonder afzonderlijke, gecontroleerde beheerdersbackend. Zulke acties veilig afdwingen vereist server-side autorisatie en passende Firebase Security Rules/Cloud Functions.

## Hosting

Deze map is bedoeld om rechtstreeks de repository-root te worden. De GitHub Pages-instructies staan in `README.md`. De multiplayer-backend blijft Firebase; GitHub Pages host alleen de frontendbestanden.
