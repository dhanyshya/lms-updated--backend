@echo off
echo Applying schema changes to make fields optional...
cd /d "%~dp0"
npx prisma migrate dev --name make_academic_profile_fields_optional
echo.
echo Generating Prisma Client...
npx prisma generate
echo.
echo Done! Press any key to close...
pause
