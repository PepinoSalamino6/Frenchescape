@echo off
setlocal
cd /d "%~dp0"
if errorlevel 1 (
  echo ERROR: Could not open the project folder.
  goto :failed
)

set "EXPECTED_REMOTE=https://github.com/PepinoSalamino6/Frenchescape.git"
set "EXPECTED_BRANCH=main"

git rev-parse --is-inside-work-tree >nul 2>nul
if errorlevel 1 (
  echo ERROR: This folder is not a Git repository.
  goto :failed
)

for /f "delims=" %%B in ('git branch --show-current') do set "CURRENT_BRANCH=%%B"
if not "%CURRENT_BRANCH%"=="%EXPECTED_BRANCH%" (
  echo ERROR: Expected branch "%EXPECTED_BRANCH%", found "%CURRENT_BRANCH%".
  goto :failed
)

for /f "delims=" %%R in ('git remote get-url origin 2^>nul') do set "CURRENT_REMOTE=%%R"
if not "%CURRENT_REMOTE%"=="%EXPECTED_REMOTE%" (
  echo ERROR: The origin remote is not the expected Frenchescape repository.
  echo Expected: %EXPECTED_REMOTE%
  echo Found:    %CURRENT_REMOTE%
  goto :failed
)

git diff --cached --quiet
if errorlevel 1 (
  echo ERROR: There are already staged changes.
  echo Commit or unstage them first so this script does not include them by accident.
  goto :failed
)

git var GIT_AUTHOR_IDENT >nul 2>nul
if errorlevel 1 (
  echo ERROR: Git author identity is not configured.
  echo Configure your own Git user.name and user.email, then run this script again.
  goto :failed
)

echo.
echo Project changes that will be included:
git status --short
echo.
echo This will stage all project changes, create a commit if needed, and push to:
echo %EXPECTED_REMOTE%
echo No force push will be used. Review the file list above before continuing.
choice /C YN /N /M "Continue? [Y/N] "
if errorlevel 2 goto :cancelled

git add -A
if errorlevel 1 goto :git_failed

git diff --cached --check
if errorlevel 1 goto :git_failed

git diff --cached --quiet
if errorlevel 1 (
  git commit -m "Publish Frenchescape admin integration" -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
  if errorlevel 1 goto :git_failed
) else (
  echo No new file changes to commit; pushing any existing local commits.
)

git push -u origin main
if errorlevel 1 goto :git_failed

echo.
echo Push complete. GitHub Pages should publish the main branch automatically
echo if Pages is configured to deploy from main and the repository root.
echo Deployment can take a few minutes.
goto :done

:cancelled
echo.
echo Cancelled. Nothing was committed or pushed.
goto :failed

:git_failed
echo.
echo ERROR: A Git command failed. Review the output above.
echo This script never force-pushes. Check GitHub before retrying a failed push.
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
