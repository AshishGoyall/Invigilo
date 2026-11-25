@echo off
echo Seeding ExaSecure Database with initial accounts and exams...
cd server
node src/seed.js
pause
