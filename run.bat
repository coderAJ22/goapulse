@echo off
setlocal
cd /d "%~dp0"

echo Starting PlacePulse development server...

if not exist "node_modules" (
  echo node_modules not found. Running npm ci...
  call npm.cmd ci
  if errorlevel 1 (
    echo Failed to install dependencies.
    pause
    exit /b 1
  )
)

if not exist ".env.local" (
  echo [Notice] .env.local not found. Copy .env.example to .env.local and add Supabase credentials to enable live auth and database features.
)

call npx.cmd next dev --turbopack
if errorlevel 1 (
  echo Development server exited with an error.
  pause
  exit /b 1
)

