# Tiny static file server for testing the PWA (service workers need http://localhost, not file://).
# Usage:  powershell -ExecutionPolicy Bypass -File serve.ps1 [-Port 8080]
# Binds to localhost only and serves this folder (GET/HEAD). Stop with Ctrl+C.
param([int]$Port = 8080)

$root = [System.IO.Path]::GetFullPath($PSScriptRoot)
$mime = @{
  ".html" = "text/html; charset=utf-8"; ".js" = "text/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"; ".svg" = "image/svg+xml"
  ".css" = "text/css; charset=utf-8"; ".csv" = "text/csv; charset=utf-8"
  ".png" = "image/png"; ".ico" = "image/x-icon"; ".md" = "text/plain; charset=utf-8"
}
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
try { $listener.Start() } catch { Write-Error "Could not listen on port $Port : $_"; exit 1 }
Write-Host "Serving $root at http://localhost:$Port/  (Ctrl+C to stop)"
try {
  while ($listener.IsListening) {
    $async = $listener.BeginGetContext($null, $null)
    while (-not $async.AsyncWaitHandle.WaitOne(500)) { }   # wake regularly so Ctrl+C works
    $ctx = $listener.EndGetContext($async)
    $res = $ctx.Response
    try {
      $method = $ctx.Request.HttpMethod
      if ($method -ne "GET" -and $method -ne "HEAD") { $res.StatusCode = 405; continue }
      $rel = [System.Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart("/")
      if ($rel -eq "") { $rel = "index.html" }
      $path = [System.IO.Path]::GetFullPath((Join-Path $root $rel))
      if (-not $path.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path -LiteralPath $path -PathType Leaf)) {
        $res.StatusCode = 404
        $b = [System.Text.Encoding]::UTF8.GetBytes("Not found")
        $res.OutputStream.Write($b, 0, $b.Length)
      } else {
        $ext = [System.IO.Path]::GetExtension($path).ToLower()
        $res.ContentType = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { "application/octet-stream" }
        $res.Headers.Add("Cache-Control", "no-cache")
        $bytes = [System.IO.File]::ReadAllBytes($path)
        $res.ContentLength64 = $bytes.Length
        if ($method -eq "GET") { $res.OutputStream.Write($bytes, 0, $bytes.Length) }
      }
    } catch { try { $res.StatusCode = 500 } catch {} }
    finally { try { $res.Close() } catch {} }
  }
} finally { $listener.Stop(); $listener.Close() }
