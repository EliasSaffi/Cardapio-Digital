@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Instale o Node.js 24 para executar este projeto.
  pause
  exit /b 1
)
if not exist node_modules (
  call npm ci
  if errorlevel 1 goto failure
)
call npm run build
if errorlevel 1 goto failure
call npm run db:local
if errorlevel 1 goto failure
echo.
echo Cardapio: http://127.0.0.1:5173/
echo Administracao: http://127.0.0.1:5173/admin?s=casa
echo Mantenha esta janela aberta enquanto estiver usando a previa local.
call npm run dev -- --hostname 127.0.0.1
exit /b %errorlevel%
:failure
echo Nao foi possivel iniciar. Confira a mensagem de erro acima.
pause
exit /b 1
