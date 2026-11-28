# Remote player actions — technische notities

Versie 2.1.0 gebruikt voor Bring, Freeze en positie-Possess rechtstreeks de Firebase Realtime Database REST-interface van de bestaande game. Er is dus geen afzonderlijke server-API nodig wanneer de database de gebruikte acties toestaat.

## Databasepaden
- Survivor: `/rooms/{ROOMCODE}/players/{PLAYERID}`
- Warden: `/rooms/{ROOMCODE}/monster`

## Acties
- Bring: eenmalige PATCH van `x`, `y` en, wanneer beschikbaar, `angle` naar de huidige positie van de admin.
- Freeze: leest de huidige positie en herhaalt een PATCH van die vaste positie elke 120 ms totdat de gebruiker de toggle uitzet.
- Possess: herhaalt een PATCH van de eigen `x`/`y` naar het geselecteerde record. Dit is positie-mirroring, niet volledige clientbesturing.

## Grenzen
De actieve gameclient schrijft ook eigen positie-updates. Die kunnen remote patches overschrijven. Daarom kunnen Freeze en Possess schokkerig of tijdelijk zijn. Een echte volledige Possess-mechanic vereist ondersteuning in de gameclient zelf, inclusief input-routing en interacties.

De REST-calls geven fouten weer als de database toegang weigert. Er worden geen admin-credentials of service-accountgeheimen toegevoegd.
