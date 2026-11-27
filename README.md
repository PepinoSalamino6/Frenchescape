# Frenchescape — bestaande game met lokale admin-overlay

Dit is de bestaande statische Frenchescape-build. De originele gamebundels en
game-CSS blijven behouden. De afzonderlijke overlay wordt geladen vanuit
`index.html` en opent/sluit standaard met **F9**.

## Admin-overlay 1.6.0

Zie [README_ADMIN_1.6.0_NL.txt](README_ADMIN_1.6.0_NL.txt) voor de actuele
functies en grenzen. [README_ADMIN_1.5.0_NL.txt](README_ADMIN_1.5.0_NL.txt)
beschrijft de vorige versie.
[README_ADMIN_1.4.0_NL.txt](README_ADMIN_1.4.0_NL.txt) en
[README_ADMIN_1.3.0_NL.txt](README_ADMIN_1.3.0_NL.txt) zijn oudere versies.

De overlay gebruikt alleen de gamebridge die de geladen gamebundel zelf
blootstelt. Er is geen aparte Firebase-login of directe database-write in de
overlay. De huidige sessie en gedeelde spelersinformatie worden automatisch
getoond zodra de bridge actief is.

## Bestaande projectbeperkingen

- De gamebundel bevat de publieke Firebase-clientconfiguratie en interne
  Realtime Database-functies. De auth- en database-instanties zijn niet als
  algemene overlay-API beschikbaar.
- De gamebundel bevat ook `/api/auth/*` en `/api/account/*`-requests. Deze map
  bevat geen serverroutes; GitHub Pages kan ze niet uitvoeren.
- Er is geen openbare lobby-index of beveiligde admin-API aangetroffen.
- Een oudere testpanelnotitie staat in [TROLLMENU_TESTMODUS.md](TROLLMENU_TESTMODUS.md);
  die beschrijft de eerdere testbuild, niet de mogelijkheden van overlay 1.4.0.
- Een inventaris van zes ontbrekende, originele studieafbeeldingen staat in
  [assets/aistudio/ONTBREKENDE_BRONBESTANDEN.txt](assets/aistudio/ONTBREKENDE_BRONBESTANDEN.txt).

## Publiceren

Voer [PUSH_TO_GITHUB.bat](PUSH_TO_GITHUB.bat) uit vanuit Windows om de
gedocumenteerde overlaybestanden naar `PepinoSalamino6/Frenchescape` op branch
`main` te committen en te pushen. Het script force-pusht niet en verandert
geen andere repositorybestanden.
