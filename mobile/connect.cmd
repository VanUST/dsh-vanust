@echo off
setlocal
title DeepSeek Harness - Android
chcp 65001 >nul
node "%~dp0pc.mjs" connect
if errorlevel 1 pause
