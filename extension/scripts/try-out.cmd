@echo off
rem Builds the Java modules (no tests) and the VS Code extension, installs the extension into VS Code and opens the
rem demo project in it. One step for the owner's manual try-out (docs/local-commands.md, 1a).
rem Machine settings: extension\try-out.properties (copy try-out.properties.example; never committed).
setlocal
set "EXT=%~dp0.."
for %%I in ("%EXT%") do set "EXT=%%~fI"
for %%I in ("%EXT%\..") do set "ROOT=%%~fI"
set "PROPS=%EXT%\try-out.properties"
set "DEMO="
if not exist "%PROPS%" (
  echo try-out: %PROPS% is missing. Copy try-out.properties.example to try-out.properties and set demoFolder.
  exit /b 1
)
for /f "usebackq tokens=1,* delims==" %%a in ("%PROPS%") do if /i "%%a"=="demoFolder" set "DEMO=%%b"

echo try-out: 1/4 building the Java modules (report, mcp-server; no tests)
pushd "%ROOT%" || exit /b 1
call mvn -q clean package -DskipTests
if errorlevel 1 ( popd & echo try-out: the Maven build failed & exit /b 1 )
popd

echo try-out: 2/4 installing the extension's build tools (npm)
pushd "%EXT%" || exit /b 1
call npm install --no-audit --no-fund
if errorlevel 1 ( popd & echo try-out: npm install failed & exit /b 1 )

echo try-out: 3/4 packaging the extension
call npm run package
if errorlevel 1 ( popd & echo try-out: packaging failed & exit /b 1 )

echo try-out: 4/4 installing it into VS Code
call code --install-extension "%EXT%\agentic-debugger-java.vsix" --force
if errorlevel 1 ( popd & echo try-out: VS Code did not install the extension - is "code" on the PATH? & exit /b 1 )
popd

if defined DEMO (
  echo try-out: opening %DEMO%
  call code "%DEMO%"
) else (
  echo try-out: demoFolder is not set in %PROPS%; open your Java project in VS Code yourself.
)
echo try-out: done. In VS Code run "Agentic Debugger: Set Up" once, then start claude in the project's terminal.
exit /b 0
