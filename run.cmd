@echo off
setlocal
cd /d "%~dp0"

set "MVN_CMD="
where mvn >nul 2>nul && set "MVN_CMD=mvn"

if not defined MVN_CMD (
    for /d %%D in ("%USERPROFILE%\.m2\wrapper\dists\apache-maven-3.9.16\*") do (
        if exist "%%D\bin\mvn.cmd" set "MVN_CMD=%%D\bin\mvn.cmd"
    )
)

if not defined MVN_CMD (
    for /f "delims=" %%P in ('dir /b /s "%USERPROFILE%\.m2\wrapper\dists\mvn.cmd" 2^>nul') do (
        set "MVN_CMD=%%P"
        goto :found_mvn
    )
)

:found_mvn
if not defined MVN_CMD (
    echo Maven not found on PATH or in %USERPROFILE%\.m2\wrapper\dists.
    echo Install Maven 3.9+ or run from IntelliJ / VS Code Maven panel.
    exit /b 1
)

echo Starting ONLINE_CHART_365 on http://localhost:8080 ...
call "%MVN_CMD%" spring-boot:run
