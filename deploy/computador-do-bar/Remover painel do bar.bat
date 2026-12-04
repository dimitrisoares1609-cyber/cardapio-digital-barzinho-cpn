@echo off
title Remover painel do bar - Barzinho CPN
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0arquivos\remover.ps1"
echo.
pause
