@echo off
setlocal
set "PYTHON_MANAGER_AUTOMATIC_INSTALL=false"
set "UV_PYTHON_DOWNLOADS=never"
set "PY="
for /f "delims=" %%P in ('uv python find --managed-python --no-python-downloads ">=3.11" 2^>nul') do set "PY=%%~dpPpythonw.exe"
if exist "%PY%" goto launch
for /f "delims=" %%P in ('py -3 -I -B -c "import sys,pathlib,tomllib; print(pathlib.Path(sys.executable).with_name('pythonw.exe'))" 2^>nul') do set "PY=%%P"
if exist "%PY%" goto launch
for /f "delims=" %%P in ('uv python find --system --no-python-downloads ">=3.11" 2^>nul') do set "PY=%%~dpPpythonw.exe"
if exist "%PY%" goto launch
python -I -B -c "import tomllib" >nul 2>&1
if errorlevel 1 goto missing
python -I -B "%~dp0monitor.py" --open
exit /b
:missing
echo Python 3.11 or newer is required. See README.md.
pause
exit /b 1
:launch
start "" "%PY%" -I -B "%~dp0monitor.py" --open
