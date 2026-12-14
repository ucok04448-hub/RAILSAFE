<#
.SYNOPSIS
  Server Website Pemantauan Pintar RAILSAFE-EH (Zero-Dependency PowerShell)
  Melayani static files dashboard/, REST API (/api/state, /api/telemetry),
  dan Real-Time Server-Sent Events (/api/stream).
#>
param(
  [int]$Port = 8080,
  [string]$PublicUrl = "https://marsupial-bunkhouse-smell.ngrok-free.dev/index.html"
)

$ErrorActionPreference = "Stop"
$PublicUrl = $PublicUrl.TrimEnd("/")
$PublicOrigin = ([System.Uri]$PublicUrl).GetLeftPart([System.UriPartial]::Authority)
$RootDir = Split-Path -Parent $PSScriptRoot
$DashboardDir = Join-Path $RootDir "dashboard"
$DataFile = Join-Path $PSScriptRoot "telemetry_data.json"

# State in-memory
$State = @{
  nodes = @{
    "CH-01" = @{
      id = "CH-01"; loc = "KM 185+000 - KM 190+000"
      pitch = 0.12; roll = -0.08; delta = 0.14; vcap = 4.45
      status = "NORMAL"; txCount = 1; savedCount = 14
      lastTxTime = (Get-Date -Format "HH:mm")
    }
    "CH-02" = @{
      id = "CH-02"; loc = "KM 191+500 - KM 195+800"
      pitch = 0.18; roll = 0.09; delta = 0.20; vcap = 4.62
      status = "NORMAL"; txCount = 1; savedCount = 18
      lastTxTime = (Get-Date -Format "HH:mm")
    }
    "CH-03" = @{
      id = "CH-03"; loc = "KM 197+000 - KM 201+500"
      pitch = -0.15; roll = 0.11; delta = 0.19; vcap = 4.30
      status = "NORMAL"; txCount = 1; savedCount = 11
      lastTxTime = (Get-Date -Format "HH:mm")
    }
    "CH-04" = @{
      id = "CH-04"; loc = "KM 221+000 - KM 226+500"
      pitch = 0.09; roll = 0.14; delta = 0.17; vcap = 4.51
      status = "NORMAL"; txCount = 1; savedCount = 16
      lastTxTime = (Get-Date -Format "HH:mm")
    }
    "CH-05" = @{
      id = "CH-05"; loc = "KM 236+000 - KM 241+800"
      pitch = -0.10; roll = -0.12; delta = 0.16; vcap = 4.18
      status = "NORMAL"; txCount = 1; savedCount = 10
      lastTxTime = (Get-Date -Format "HH:mm")
    }
  }
  logs = New-Object System.Collections.ArrayList
}

if (Test-Path $DataFile) {
  try {
    $saved = Get-Content $DataFile -Raw | ConvertFrom-Json
    if ($saved.nodes) {
      foreach ($prop in $saved.nodes.PSObject.Properties) {
        $n = $prop.Value
        $State.nodes[$prop.Name] = @{
          id = [string]$n.id
          loc = [string]$n.loc
          pitch = [double]$n.pitch
          roll = [double]$n.roll
          delta = [double]$n.delta
          vcap = [double]$n.vcap
          status = [string]$n.status
          txCount = [int]$n.txCount
          savedCount = [int]$n.savedCount
          lastTxTime = [string]$n.lastTxTime
        }
      }
    }
    if ($saved.logs) {
      foreach ($l in $saved.logs) { [void]$State.logs.Add($l) }
    }
  } catch {}
}

$SseClients = New-Object System.Collections.ArrayList

function Broadcast-Sse([string]$jsonLine) {
  $payload = "data: $jsonLine`n`n"
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($payload)
  for ($i = $SseClients.Count - 1; $i -ge 0; $i--) {
    $resp = $SseClients[$i]
    try {
      $resp.OutputStream.Write($bytes, 0, $bytes.Length)
      $resp.OutputStream.Flush()
    } catch {
      $SseClients.RemoveAt($i)
      try { $resp.Close() } catch {}
    }
  }
}

function Set-CorsHeaders($res) {
  $res.Headers.Add("Access-Control-Allow-Origin", "*")
  $res.Headers.Add("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
  $res.Headers.Add("Access-Control-Allow-Headers", "Content-Type, ngrok-skip-browser-warning")
}

$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add("http://+:$Port/")
try {
  $Listener.Start()
} catch {
  # Fallback localhost & loopback jika Windows menolak wildcard '+' tanpa hak admin
  $Listener = New-Object System.Net.HttpListener
  $Listener.Prefixes.Add("http://localhost:$Port/")
  $Listener.Prefixes.Add("http://127.0.0.1:$Port/")
  try {
    $Listener.Start()
  } catch {
    $Listener = New-Object System.Net.HttpListener
    $Listener.Prefixes.Add("http://localhost:$Port/")
    $Listener.Start()
  }
}

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " RAILSAFE-EH Smart Monitoring Server Aktif!" -ForegroundColor Green
Write-Host " Link Lokal      : http://localhost:$Port/" -ForegroundColor Gray
Write-Host " Link Publik     : $PublicUrl" -ForegroundColor Yellow
Write-Host " Endpoint IoT    : POST $PublicOrigin/api/telemetry" -ForegroundColor Yellow
Write-Host " Tekan Ctrl+C untuk menghentikan server." -ForegroundColor Gray
Write-Host "============================================================" -ForegroundColor Cyan

while ($Listener.IsListening) {
  $ctx = $Listener.GetContext()
  $req = $ctx.Request
  $res = $ctx.Response
  $path = $req.Url.AbsolutePath

  try {
    Set-CorsHeaders $res

    if ($req.HttpMethod -eq "OPTIONS") {
      $res.StatusCode = 204
      $res.Close()
    }
    elseif ($path -eq "/health" -and $req.HttpMethod -eq "GET") {
      $healthJson = (@{ ok = $true; publicUrl = $PublicUrl } | ConvertTo-Json -Compress)
      $buf = [System.Text.Encoding]::UTF8.GetBytes($healthJson)
      $res.ContentType = "application/json; charset=utf-8"
      $res.OutputStream.Write($buf, 0, $buf.Length)
      $res.Close()
    }
    elseif ($path -eq "/api/state" -and $req.HttpMethod -eq "GET") {
      $json = $State | ConvertTo-Json -Depth 6 -Compress
      $buf = [System.Text.Encoding]::UTF8.GetBytes($json)
      $res.ContentType = "application/json; charset=utf-8"
      $res.OutputStream.Write($buf, 0, $buf.Length)
      $res.Close()
    }
    elseif ($path -eq "/api/logs/clear" -and $req.HttpMethod -eq "POST") {
      $State.logs.Clear()
      try { ($State | ConvertTo-Json -Depth 6) | Set-Content $DataFile -Encoding UTF8 } catch {}
      $okBuf = [System.Text.Encoding]::UTF8.GetBytes('{"ok":true}')
      $res.ContentType = "application/json; charset=utf-8"
      $res.OutputStream.Write($okBuf, 0, $okBuf.Length)
      $res.Close()
    }
    elseif ($path -eq "/api/telemetry" -and $req.HttpMethod -eq "POST") {
      $reader = New-Object System.IO.StreamReader($req.InputStream, [System.Text.Encoding]::UTF8)
      $body = $reader.ReadToEnd()
      $pkt = $body | ConvertFrom-Json

      $nodeId = if ($pkt.id) { [string]$pkt.id } else { "RAIL-NODE-01" }
      $nowStr = Get-Date -Format "HH:mm:ss"
      $deltaVal = if ($null -ne $pkt.delta) { [double]$pkt.delta } else { [math]::Round([math]::Sqrt([math]::Pow([double]$pkt.pitch,2) + [math]::Pow([double]$pkt.roll,2)), 2) }
      $statusVal = if ($pkt.status) { [string]$pkt.status } elseif ($deltaVal -ge 5.0) { "BAHAYA" } elseif ($deltaVal -ge 2.0) { "WASPADA" } else { "NORMAL" }

      $prev = $State.nodes[$nodeId]
      $txCount = if ($null -ne $pkt.tx_count) { [int]$pkt.tx_count } elseif ($prev) { $prev.txCount + 1 } else { 1 }
      $savedCount = if ($null -ne $pkt.saved_count) { [int]$pkt.saved_count } elseif ($prev) { $prev.savedCount } else { 0 }

      $State.nodes[$nodeId] = @{
        id = $nodeId
        loc = if ($pkt.loc) { [string]$pkt.loc } elseif ($prev) { $prev.loc } else { "Sektor Rel" }
        pitch = [double]$pkt.pitch
        roll = [double]$pkt.roll
        delta = $deltaVal
        vcap = [double]$pkt.vcap
        status = $statusVal
        txCount = $txCount
        savedCount = $savedCount
        lastTxTime = $nowStr
      }

      $logEntry = @{
        time = $nowStr
        id = $nodeId
        loc = $State.nodes[$nodeId].loc
        pitch = ("{0:N2}" -f [double]$pkt.pitch)
        roll = ("{0:N2}" -f [double]$pkt.roll)
        delta = ("{0:N2}" -f $deltaVal)
        vcap = ("{0:N2}" -f [double]$pkt.vcap)
        status = $statusVal
        reason = if ($pkt.reason) { [string]$pkt.reason } else { "TILT_CHANGE" }
      }
      $State.logs.Insert(0, $logEntry)
      if ($State.logs.Count -gt 80) { $State.logs.RemoveAt(80) }

      $outPacket = @{
        time = $nowStr; id = $nodeId; loc = $State.nodes[$nodeId].loc
        pitch = [double]$pkt.pitch; roll = [double]$pkt.roll; delta = $deltaVal
        vcap = [double]$pkt.vcap; status = $statusVal
        reason = $logEntry.reason; tx_count = $txCount; saved_count = $savedCount
      } | ConvertTo-Json -Compress

      Broadcast-Sse $outPacket
      try { ($State | ConvertTo-Json -Depth 6) | Set-Content $DataFile -Encoding UTF8 } catch {}

      $okBuf = [System.Text.Encoding]::UTF8.GetBytes('{"ok":true}')
      $res.ContentType = "application/json; charset=utf-8"
      $res.OutputStream.Write($okBuf, 0, $okBuf.Length)
      $res.Close()
    }
    elseif ($path -eq "/api/stream" -and $req.HttpMethod -eq "GET") {
      $res.ContentType = "text/event-stream; charset=utf-8"
      $res.Headers.Add("Cache-Control", "no-cache, no-transform")
      $res.Headers.Add("Connection", "keep-alive")
      $res.Headers.Add("X-Accel-Buffering", "no")
      $hello = [System.Text.Encoding]::UTF8.GetBytes(": connected`n`n")
      $res.OutputStream.Write($hello, 0, $hello.Length)
      $res.OutputStream.Flush()
      [void]$SseClients.Add($res)
    }
    else {
      $rel = if ($path -eq "/") { "index.html" } else { $path.TrimStart("/") }
      $filePath = Join-Path $DashboardDir $rel
      if (Test-Path $filePath -PathType Leaf) {
        $ext = [System.IO.Path]::GetExtension($filePath).ToLower()
        $mime = switch ($ext) {
          ".html" { "text/html; charset=utf-8" }
          ".css"  { "text/css; charset=utf-8" }
          ".js"   { "application/javascript; charset=utf-8" }
          ".json" { "application/json; charset=utf-8" }
          default { "application/octet-stream" }
        }
        $bytes = [System.IO.File]::ReadAllBytes($filePath)
        $res.ContentType = $mime
        $res.OutputStream.Write($bytes, 0, $bytes.Length)
      } else {
        $res.StatusCode = 404
        $nf = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
        $res.OutputStream.Write($nf, 0, $nf.Length)
      }
      $res.Close()
    }
  } catch {
    try {
      $res.StatusCode = 500
      $res.Close()
    } catch {}
  }
}
