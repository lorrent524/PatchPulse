@echo off
setlocal
cd /d "%~dp0"
echo PatchPulse local preview. Leave this window open for Steam. Press Ctrl+C to stop.
python -B -X utf8 steam_local.py
if errorlevel 1 (
  echo Open docs\lab.html to use CSV offline. The Steam reader needs Python 3.11 or newer.
  pause
)
