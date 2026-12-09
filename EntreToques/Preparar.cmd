@echo off
setlocal
cd /d "%~dp0"
powershell -NoProfile -Command "$ErrorActionPreference='Stop'; $p='gradle/wrapper/gradle-wrapper.jar'; $sum='498495120a03b9a6ab5d155f5de3c8f0d986a449153702fb80fc80e134484f17'; if (!(Test-Path $p) -or (Get-FileHash $p -Algorithm SHA256).Hash -ne $sum) { $tmp=$p+'.tmp'; Invoke-WebRequest -UseBasicParsing 'https://raw.githubusercontent.com/gradle/gradle/v8.9.0/gradle/wrapper/gradle-wrapper.jar' -OutFile $tmp; if ((Get-FileHash $tmp -Algorithm SHA256).Hash -ne $sum) { throw 'La descarga del wrapper esta incompleta.' }; Move-Item $tmp $p -Force }; Write-Host 'Proyecto listo para abrir en Android Studio.'"
if errorlevel 1 (echo No se pudo preparar Gradle. Comprueba tu conexion. & pause & exit /b 1)
