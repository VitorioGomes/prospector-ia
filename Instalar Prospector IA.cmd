@echo off
chcp 65001 >nul
title Instalar Prospector IA
if not exist "%~dp0instalador\instalar.ps1" (
  echo.
  echo   Antes de instalar, extraia o arquivo .zip:
  echo   clique com o botão direito nele e escolha "Extrair tudo".
  echo   Depois abra "Instalar Prospector IA" de dentro da pasta extraída.
  echo.
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalador\instalar.ps1"
if errorlevel 1 pause
