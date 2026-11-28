@echo off
title Zar's ERP Launcher
cd /d "%~dp0"
powershell -ExecutionPolicy Bypass -File "%~dp0Start-ZarsERP.ps1"
pause
