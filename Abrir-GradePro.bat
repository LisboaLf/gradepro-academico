@echo off
title GradePro - Planejamento Academico
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado no PATH.
  echo Instale o Node.js em https://nodejs.org e tente novamente.
  pause
  exit /b 1
)

node scripts\serve.mjs
if errorlevel 1 (
  echo.
  echo [ERRO] Nao foi possivel iniciar o GradePro.
  pause
)
