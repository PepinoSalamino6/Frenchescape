# Testpanel — Frenchescape

Open de GitHub Pages-versie met `?testmenu=1`. Het panel wordt tijdens gameplay in een multiplayerkamer zichtbaar.

## Bediening

- Noclip aan/uit voor de eigen lokaal bestuurde avatar.
- Snelheid van 1× tot 10×.
- Kies een andere speler en teleporteer uitsluitend je eigen avatar naar diens waargenomen positie.
- Bekijk de spelers in de kamer, met naam, ID, rol en relatieve `lastSeen`-tijd.

## Online-status

De originele survivor-client vernieuwt `lastSeen` tijdens de game ongeveer iedere seconde. De originele Warden-client schrijft zijn positie apart op room-niveau, waardoor diens spelersrecord niet automatisch een actuele `lastSeen` krijgt. Een oude waarde wordt daarom niet als “offline” weergegeven. Dit panel vernieuwt de eigen `lastSeen` iedere 6 seconden.

## Firebase-regels

De gamebundle toont bij `PERMISSION_DENIED` een voorbeeld met zeer ruime lees-/schrijfrechten voor `rooms`. Dat is uitsluitend helptekst en zegt niets over de daadwerkelijke regels. Neem die regels niet over in Firebase Console; daardoor zouden alle kamers publiek wijzigbaar kunnen worden.

## Bewuste grenzen

Geen Bring, Kill, Auto Win, Infinite Points of andere acties op andermans spelerdata. Het panel heeft geen server-side autorisatie en is geen veilig beheerderssysteem. Het verandert alleen de lokale bediening en de positie van de eigen avatar via bestaande game-updates.
