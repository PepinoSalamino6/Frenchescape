FRENC HESCAPE - ADMIN VERSION 1.1.0
====================================

BEDIENING
- Druk op F9 om het Admin Panel te openen of te sluiten.
- F9 is niet gebruikt in de onderzochte Frenchescape-bundle.
- F9 staat niet in de standaard Windows-sneltoetsenlijst van Chrome.
- Als de focus in een tekstinvoerveld staat, wordt de sneltoets niet geactiveerd.
- Het paneel is ook op het startscherm te openen met F9.
- Rechtsonder blijft alleen de kleine tekst: Admin Version 1.1.0.

BESCHIKBARE LOKALE BEDIENING
- Noclip voor uitsluitend de lokale avatar.
- Bewegingssnelheid 1x tot 10x voor uitsluitend de lokale avatar.
- Teleport van je eigen avatar naar een positie van een speler in dezelfde kamer.
- Spelerslijst voor de huidige kamer.
- Gamemode, rol en spelfase worden uit de bestaande game-snapshot getoond.

NIET TOEGEVOEGD (NIET ONDERSTEUND/NIET GEVERIFIEERD)
- Party browser zonder kamer-code: de onderzochte frontend leest een kamer via een bekende 4-lettercode (rooms/{ROOMCODE}); er is geen openbare kamers-index/lijstfunctie aangetroffen.
- Kicken van andere spelers: de code bevat een functie om de eigen speler uit de kamer te verwijderen, maar geen geverifieerde kick/adminfunctie voor andere spelers.
- Ducats wijzigen: Ducats zitten in het profiel en er zijn lokale/cloud-sync-routes, maar geen geautoriseerde adminfunctie voor het aanpassen van je saldo. Daarom is geen directe database-aanpassing toegevoegd.

BEVEILIGING
- Dit panel is geen account- of server-adminsysteem. De zichtbaarheid via F9 is alleen een lokale interfacekeuze.
- Firebase-configuratie of security rules worden niet gewijzigd.
- Gebruik geen algemene .read/.write-regels om deze functies te forceren.

INSTALLATIE
1. Pak deze ZIP uit in de lokale map:
   %USERPROFILE%\Downloads\Frenchescape_REPO
2. Controleer dat index.html en assets\admin-panel.js/css zijn bijgewerkt.
3. In CMD:
   cd /d "%USERPROFILE%\Downloads\Frenchescape_REPO"
   git status --short
   git add index.html assets/admin-panel.js assets/admin-panel.css
   git diff --cached --check
   git commit -m "Use F9 toggle for Frenchescape Admin Version 1.1.0"
   git push origin main
4. Na GitHub Pages deployment: Ctrl+F5 en druk F9.

Deze ZIP wijzigt alleen index.html en de twee admin-panelbestanden. De gamebundle en stylesheet blijven ongewijzigd.
