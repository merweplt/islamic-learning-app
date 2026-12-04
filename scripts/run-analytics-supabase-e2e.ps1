param(
  [string]$Psql = 'C:\Program Files\PostgreSQL\16\bin\psql.exe',
  [string]$SupabaseCli,
  [switch]$ServeAppPilot
)

$ErrorActionPreference = 'Stop'
$api = 'http://127.0.0.1:54321'
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
  $cli = if ($SupabaseCli) { (Resolve-Path -LiteralPath $SupabaseCli).Path } else { (Get-Command npx.cmd).Source }
  $cliPrefix = @()
  if (!$SupabaseCli) { $cliPrefix = @('--no-install', 'supabase') }
  $ErrorActionPreference = 'Continue'
  try {
    $statusJson = & $cli @cliPrefix status -o json 2>$null | Out-String
    $statusExit = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = 'Stop'
  }
  if ($statusExit -ne 0) { throw 'Could not read the local Supabase status.' }
  $status = $statusJson | ConvertFrom-Json
  $database = [uri]$status.DB_URL
  if ($status.API_URL -ne $api -or $database.Scheme -ne 'postgresql' -or
      $database.Host -ne '127.0.0.1' -or $database.Port -ne 54322 -or
      $database.AbsolutePath -ne '/postgres' -or !$status.ANON_KEY -or !$status.JWT_SECRET) {
    throw 'Expected the local Supabase API, database, and JWT configuration.'
  }

  $bytes = New-Object byte[] 32
  $random = [Security.Cryptography.RandomNumberGenerator]::Create()
  try { $random.GetBytes($bytes) } finally { $random.Dispose() }
  $token = [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
  $suffix = [guid]::NewGuid().ToString('N')
  $temporary = Join-Path ([IO.Path]::GetTempPath()) "analytics-e2e-$suffix"
  $envFile = "$temporary.env"
  $serveOut = "$temporary.stdout"
  $serveErr = "$temporary.stderr"
  try {
    [IO.File]::WriteAllText($envFile, "ANALYTICS_PILOT_TOKEN=$token" + [Environment]::NewLine)
    $serveOptions = @{
      FilePath = $cli
      ArgumentList = $cliPrefix + @('functions', 'serve', 'analytics-ingest', '--env-file', ('"' + $envFile + '"'))
      WindowStyle = 'Hidden'
      PassThru = $true
      RedirectStandardOutput = $serveOut
      RedirectStandardError = $serveErr
    }
    $serve = Start-Process @serveOptions
    $probe = @{
      Uri = "$api/functions/v1/analytics-ingest"
      Method = 'Post'
      Headers = @{
        apikey = $status.ANON_KEY
        Authorization = 'Bearer ' + $status.ANON_KEY
        'x-analytics-pilot-token' = $token
      }
      ContentType = 'application/json'
      Body = '{'
      TimeoutSec = 4
      MaximumRedirection = 0
      UseBasicParsing = $true
    }
    $http = 0
    for ($attempt = 0; $attempt -lt 24; $attempt++) {
      try {
        $response = Invoke-WebRequest @probe
        $http = [int]$response.StatusCode
      } catch {
        $http = if ($_.Exception.Response) { [int]$_.Exception.Response.StatusCode } else { 0 }
      }
      if ($http -eq 400 -or $serve.HasExited) { break }
      Start-Sleep -Milliseconds 650
    }
    if ($http -ne 400) { throw "Local Edge readiness failed (HTTP $http)." }
    Write-Output 'Local Edge Function ready.'

    $testEnv = @{
      ANALYTICS_E2E_DB = $status.DB_URL
      ANALYTICS_E2E_ANON = $status.ANON_KEY
      ANALYTICS_E2E_JWT_SECRET = $status.JWT_SECRET
      ANALYTICS_E2E_PSQL = $Psql
      ANALYTICS_PILOT_TOKEN = $token
    }
    $oldEnv = @{}
    foreach ($key in $testEnv.Keys) {
      $oldEnv[$key] = [Environment]::GetEnvironmentVariable($key)
      [Environment]::SetEnvironmentVariable($key, $testEnv[$key])
    }
    try {
      if ($ServeAppPilot) { node scripts/serve-analytics-pilot.mjs }
      else { node --test scripts/test-analytics-supabase.mjs }
      $result = $LASTEXITCODE
    } finally {
      foreach ($key in $oldEnv.Keys) { [Environment]::SetEnvironmentVariable($key, $oldEnv[$key]) }
    }
    exit $result
  } finally {
    Remove-Item -LiteralPath $envFile, $serveOut, $serveErr -Force -ErrorAction SilentlyContinue
  }
} finally {
  Pop-Location
}
