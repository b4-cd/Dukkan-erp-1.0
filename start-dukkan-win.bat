@echo off
chcp 65001 >nul
setlocal
set "APP_DIR=%~dp0"
if "%APP_DIR:~-1%"=="\" set "APP_DIR=%APP_DIR:~0,-1%"
echo ==================================================
echo   تشغيل نظام دكان ERP (نسخة دائمة 1.1.0)
echo ==================================================
where node >nul 2>&1
if errorlevel 1 (
  echo [!] Node.js غير مثبت على الجهاز. يرجى تثبيته أولاً.
  pause
  exit /b 1
)
if not exist "%APP_DIR%\data\logs" mkdir "%APP_DIR%\data\logs"
echo [1/3] تشغيل السيرفر في الخلفية...
wscript "%APP_DIR%\run-dukkan-win.vbs"
echo [2/3] عناوين الشبكة المحلية المتاحة للأجهزة الأخرى:
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /i "IPv4"') do (
  for /f "tokens=1" %%b in ("%%a") do (
    echo    http://%%b:3000
  )
)
echo [3/3] فتح الواجهة المحلية على هذا الجهاز...
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:3000"
echo تم التشغيل بنجاح. يمكنك إغلاق هذه النافذة بأمان.
endlocal
