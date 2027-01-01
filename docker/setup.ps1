# Compatible with Windows PowerShell 5.1. Never replace existing credentials.
$ErrorActionPreference = 'Stop'
$file = Join-Path (Split-Path -Parent $PSScriptRoot) '.env.docker'
if (Test-Path -LiteralPath $file) {
    Write-Host 'Keeping your existing .env.docker'
    return
}
function New-GroveSecret {
    $bytes = New-Object byte[] 40
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    return [BitConverter]::ToString($bytes).Replace('-', '')
}
$lines = @(
    "GROVE_SECRET_KEY=$(New-GroveSecret)"
    "GROVE_DB_PASSWORD=$(New-GroveSecret)"
    "GROVE_PORT=8080"
)
$lines | Out-File -FilePath $file -Encoding ascii -NoClobber
Write-Host 'Created .env.docker. Keep this file private and backed up.'
