@echo off
setlocal
cd /d "%~dp0"

set "REPO_URL=https://github.com/PepinoSalamino6/Frenchescape.git"
set "EXPECTED_BRANCH=main"

git rev-parse --is-inside-work-tree >nul 2>nul
if errorlevel 1 (
  echo FOUT: deze map is geen Git-repository.
  goto :failed
)

for /f "delims=" %%B in ('git branch --show-current') do set "CURRENT_BRANCH=%%B"
if not "%CURRENT_BRANCH%"=="%EXPECTED_BRANCH%" (
  echo FOUT: verwacht branch "%EXPECTED_BRANCH%", huidige branch is "%CURRENT_BRANCH%".
  echo Wissel zelf naar de juiste branch en controleer je wijzigingen.
  goto :failed
)

git diff --cached --quiet
if errorlevel 1 (
  echo FOUT: er staan al gestagede wijzigingen klaar.
  echo Commit of unstaged die eerst; dit script neemt ze niet mee.
  goto :failed
)

git config --local user.name "PepinoSalamino6"
if errorlevel 1 goto :git_failed
git config --local user.email "pepijn.cooreman@gmail.com"
if errorlevel 1 goto :git_failed

git remote get-url origin >nul 2>nul
if errorlevel 1 (
  git remote add origin "%REPO_URL%"
  if errorlevel 1 goto :git_failed
) else (
  git remote set-url origin "%REPO_URL%"
  if errorlevel 1 goto :git_failed
)

git add -- index.html assets/admin-panel.js assets/admin-panel.css README.md README_ADMIN_1.5.0_NL.txt README_ADMIN_1.6.0_NL.txt PUSH_TO_GITHUB.bat
if errorlevel 1 goto :git_failed

git diff --cached --check
if errorlevel 1 goto :git_failed

git diff --cached --quiet
if errorlevel 1 goto :commit
echo Geen nieuwe overlaywijzigingen om te committen; bestaande commits worden gepusht.
goto :push

:commit
git commit -m "Update Frenchescape Admin Panel to version 1.6.0" -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
if errorlevel 1 goto :git_failed

:push
git push -u origin main
if errorlevel 1 goto :git_failed

echo.
echo Klaar: branch main is naar %REPO_URL% gepusht.
echo GitHub Pages kan enkele minuten nodig hebben om te publiceren.
goto :done

:git_failed
echo.
echo FOUT: een Git-commando is mislukt. Controleer de uitvoer hierboven.
echo Dit script force-pusht niet. Los het probleem op en probeer opnieuw.
goto :failed

:failed
set "EXIT_CODE=1"
goto :finish

:done
set "EXIT_CODE=0"

:finish
echo.
pause
exit /b %EXIT_CODE%
