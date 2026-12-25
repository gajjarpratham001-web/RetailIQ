param([switch]$Rebuild, [switch]$CheckOnly, [string]$PythonExe = '')
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

function Invoke-RetailStep {
    param([string]$Program, [string[]]$Arguments)
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "$Program failed with status $LASTEXITCODE. See the error above."
    }
}

$env:OMP_NUM_THREADS = '2'
$env:OPENBLAS_NUM_THREADS = '1'
$env:DBT_SEND_ANONYMOUS_USAGE_STATS = 'false'
$env:PYTHONUTF8 = '1'
$env:PYTHONUNBUFFERED = '1'

# Isolate Windows dependencies from older installs that included PyArrow.
$python = '.\.venv-win\Scripts\python.exe'
Write-Host '[1/5] Checking Python 3.12 and Node.js'
if (!(Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
    throw 'Install Node.js 24 with npm and reopen PowerShell.'
}
if (!(Test-Path $python)) {
    if ($PythonExe) {
        Invoke-RetailStep $PythonExe @('-m','venv','.venv-win')
    } else {
        Invoke-RetailStep py @('-3.12','-m','venv','.venv-win')
    }
}
Write-Host '[2/5] Installing project dependencies. Windows uses DuckDB for Parquet.'
Invoke-RetailStep $python @('-m','pip','install','-r','requirements.txt')
Invoke-RetailStep $python @('-c','import duckdb, sklearn, pandas, xgboost, shap; print(duckdb.__version__)')
$required = @('data/.ready','data/retail.duckdb','data/processed/customers.json','data/processed/demand.json')
$missing = @($required | Where-Object { !(Test-Path $_) })
if ($Rebuild -or $missing.Count -gt 0) {
    Write-Host '[3/5] Loading historical data and training models. This may take several minutes.'
    Invoke-RetailStep $python @('-m','pipelines.run')
    Write-Host '[4/5] Checking database and API'
    Invoke-RetailStep '.\.venv-win\Scripts\dbt.exe' @('build','--project-dir','dbt','--profiles-dir','dbt')
    Invoke-RetailStep $python @('-m','pytest','-q')
    Set-Content 'data/.ready' 'verified'
} else {
    Write-Host '[3/5 - 4/5] Using previously checked historical data.'
}
Write-Host '[5/5] Building the dashboard'
Invoke-RetailStep npm.cmd @('--prefix','frontend','ci')
Invoke-RetailStep npm.cmd @('--prefix','frontend','run','build')
if ($CheckOnly) { return }
Write-Host 'Starting RetailIQ. Open http://127.0.0.1:3000 once Uvicorn reports it is running.'
Invoke-RetailStep $python @('-m','uvicorn','backend.main:app','--host','127.0.0.1','--port','3000')
