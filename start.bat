@echo off
cd /d "%~dp0"
echo LA VEILLEE - Loup-Garou 3D
echo Ouvre http://localhost:4173 dans ton navigateur.
python -m http.server 4173
pause
