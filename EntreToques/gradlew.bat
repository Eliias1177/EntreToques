@echo off
setlocal
set "PROJECT=%~dp0"
if not exist "%PROJECT%gradle\wrapper\gradle-wrapper.jar" call "%PROJECT%Preparar.cmd"
if not exist "%PROJECT%gradle\wrapper\gradle-wrapper.jar" exit /b 1
set "RUNJAVA=java.exe"
if defined JAVA_HOME set "RUNJAVA=%JAVA_HOME%\bin\java.exe"
"%RUNJAVA%" -classpath "%PROJECT%gradle\wrapper\gradle-wrapper.jar" org.gradle.wrapper.GradleWrapperMain %*
exit /b %errorlevel%
