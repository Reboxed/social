@echo off
rem Starts the Instagram Action now (mode publish): publishes the posts whose time has come.
rem Run by the Windows scheduled tasks "Reboxed Instagram 18h31" and "Reboxed Instagram 18h50".
rem A dispatch starts at once, unlike GitHub's own schedule, which is often late.
"C:\Program Files\GitHub CLI\gh.exe" workflow run instagram.yml -R Reboxed/social -f mode=publish >> "%~dp0..\trigger.log" 2>&1
echo %date% %time% exit %errorlevel% >> "%~dp0..\trigger.log"
