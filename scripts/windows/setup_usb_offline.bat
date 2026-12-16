@echo off
REM ==============================================================================
REM SkyWhale Arcade — Windows 11 Offline USB Setup Helper
REM Copies ISO, Ventoy configuration, and persistence container to your USB drive
REM ==============================================================================

echo ======================================================================
echo   SkyWhale Arcade -- Windows 11 Offline USB Setup Helper
echo ======================================================================
echo.

set /p USB_DRIVE="Enter your Ventoy USB Drive Letter (e.g. E: or F:): "

if not exist "%USB_DRIVE%\" (
    echo [ERROR] Drive %USB_DRIVE% not found. Please insert your USB drive and try again.
    pause
    exit /b 1
)

echo.
echo [1/3] Copying skywhale-arcade-1.0.iso to %USB_DRIVE%\ ...
if exist "skywhale-arcade-1.0.iso" (
    copy /Y "skywhale-arcade-1.0.iso" "%USB_DRIVE%\"
) else (
    echo [WARNING] skywhale-arcade-1.0.iso not found in current directory.
)

echo [2/3] Creating \ventoy\ directory and copying ventoy.json ...
if not exist "%USB_DRIVE%\ventoy" mkdir "%USB_DRIVE%\ventoy"
if exist "configs\ventoy\ventoy.json" (
    copy /Y "configs\ventoy\ventoy.json" "%USB_DRIVE%\ventoy\"
)

echo [3/3] Checking persistence container ...
if exist "skywhale-persistence.dat" (
    echo Copying skywhale-persistence.dat to %USB_DRIVE%\ ...
    copy /Y "skywhale-persistence.dat" "%USB_DRIVE%\"
) else (
    echo [INFO] Run CreatePersistentImg.vbs in your Ventoy folder to generate skywhale-persistence.dat
)

echo.
echo ======================================================================
echo   SETUP COMPLETE! Eject your USB drive and boot on your Dell 5400 (F12)
echo ======================================================================
pause
