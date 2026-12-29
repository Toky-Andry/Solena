@echo off
setlocal
set "visit=%~dp0ClickHouse.html"
if not exist "%visit%" (
  echo Placez ClickHouse.html dans le meme dossier que ce lanceur.
  pause
  exit /b 1
)
set "browser=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%browser%" set "browser=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%browser%" set "browser=%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"
if not exist "%browser%" (
  echo Google Chrome est introuvable. Ouvrez ClickHouse.html depuis votre navigateur.
  pause
  exit /b 1
)
if /i "%~1"=="--check" (
  echo "%browser%"
  echo "%visit%"
  exit /b 0
)
rem A separate profile prevents an existing browser from ignoring the GPU option.
start "" "%browser%" --force-high-performance-gpu --no-first-run --no-default-browser-check --user-data-dir="%LOCALAPPDATA%\ClickHouse\Chrome-3D" "%visit%"
