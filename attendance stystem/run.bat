@echo off
setlocal EnableExtensions
title Face Recognition Attendance System

REM Always work from the folder this script lives in.
cd /d "%~dp0"

REM Prefer the Python 3.11 install; fall back to whatever "python" is on PATH.
set "PY=C:\Users\NITRO V15\AppData\Local\Programs\Python\Python311\python.exe"
if not exist "%PY%" set "PY=python"

echo ============================================
echo  Face Recognition Attendance System
echo ============================================
echo.
echo Folder: %CD%
echo.
echo Choose an option:
echo   1. Add/capture my photos - do this first
echo   2. Run attendance system
echo.
set /p "choice=Enter 1 or 2: "

if "%choice%"=="1" goto capture
if "%choice%"=="2" goto attend
goto invalid

:capture
echo.
"%PY%" capture_photos.py
if errorlevel 1 goto failed
echo.
echo Photos captured. Run this again and choose option 2.
goto done

:attend
echo.
echo Building face encodings...
"%PY%" encode_faces.py
if errorlevel 1 goto encodefail
echo.
echo Starting attendance system - press Q in the camera window to quit.
"%PY%" attendance_system.py
if errorlevel 1 goto failed
goto done

:encodefail
echo.
echo ERROR: No faces were encoded.
echo Run this script again and choose option 1 to add your photos.
goto done

:failed
echo.
echo ERROR: the script above exited with an error. See the message above.
goto done

:invalid
echo.
echo Invalid choice. Run again and enter 1 or 2.
goto done

:done
echo.
pause
