@echo off
echo Regenerating Prisma Client with updated schema...
cd /d "%~dp0"
node node_modules\prisma\build\index.js generate
echo.
echo Done! Press any key to close...
pause
