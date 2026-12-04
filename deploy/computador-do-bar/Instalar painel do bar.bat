@echo off
title Instalar painel do bar - Barzinho CPN
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0arquivos\instalar.ps1"
echo.
pause
