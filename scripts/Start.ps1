param([switch]$Rebuild)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
function Invoke-RetailStep {
    param([string]$Program,[string[]]$Arguments)
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program failed with status $LASTEXITCODE" }
}
$env:OMP_NUM_THREADS = '2'
$env:OPENBLAS_NUM_THREADS = '1'
$env:DBT_SEND_ANONYMOUS_USAGE_STATS = 'false'
$python='.\.venv\Scripts\python.exe'
if (!(Test-Path $python)) { Invoke-RetailStep py @('-3.12','-m','venv','.venv') }
Invoke-RetailStep $python @('-m','pip','install','-r','requirements.txt')
if ($Rebuild -or !(Test-Path 'data/.ready') -or !(Test-Path 'data/retail.duckdb')) {
    Invoke-RetailStep $python @('-m','pipelines.run')
    Invoke-RetailStep '.\.venv\Scripts\dbt.exe' @('build','--project-dir','dbt','--profiles-dir','dbt')
    Invoke-RetailStep $python @('-m','pytest','-q')
    Set-Content 'data/.ready' 'verified'
}
Invoke-RetailStep npm.cmd @('--prefix','frontend','install')
Invoke-RetailStep npm.cmd @('--prefix','frontend','run','build')
Invoke-RetailStep $python @('-m','uvicorn','backend.main:app','--host','127.0.0.1','--port','3000')
