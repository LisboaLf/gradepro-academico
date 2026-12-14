@echo off
title GradePro - Gerar Arquivo Compartilhavel
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado no PATH.
  pause
  exit /b 1
)

node scripts\build-portable.mjs
echo.
pause
