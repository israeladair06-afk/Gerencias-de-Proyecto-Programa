@echo off
chcp 65001 >nul
title DIPLO-UTP Versión 2.0 (Sistemas Separados por Rol)
cls
echo ===============================================================
echo    DIPLO-UTP Versión 2.0 — Ecosistema de Sistemas Separados
echo    • Portal Central:       http://localhost:8444/
echo    • Portal Estudiante:    http://localhost:8444/estudiante.html
echo    • Sistema Finanzas:     http://localhost:8444/finanzas.html
echo    • Sistema Secretaría:   http://localhost:8444/secretaria.html
echo    • Consola Admin DITIC:  http://localhost:8444/admin.html
echo ===============================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js no está instalado en este equipo.
    pause
    exit /b
)

if not exist "node_modules\" (
    echo Instalando dependencias por primera vez...
    call npm install
)

start http://localhost:8444
call npm run dev
