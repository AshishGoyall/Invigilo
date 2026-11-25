@echo off
echo ========================================================
echo          Starting ExaSecure Modern MERN Stack
echo ========================================================
echo.

echo Starting Node.js Backend Server on port 5000...
start cmd /k "cd server && npm run dev"

timeout /t 2 /nobreak >nul

echo Starting React Vite Frontend Client on port 5173...
start cmd /k "cd client && npm run dev"

echo.
echo ========================================================
echo  Backend:  http://localhost:5000
echo  Frontend: http://localhost:5173
echo.
echo  Demo Credentials:
echo   - Admin:   username: admin    password: admin123
echo   - Student: username: student1 password: student123
echo ========================================================
