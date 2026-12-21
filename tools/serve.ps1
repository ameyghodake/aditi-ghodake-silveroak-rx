# Minimal static file server for local development and for running the browser tests.
# Usage:  powershell -ExecutionPolicy Bypass -File tools/serve.ps1 -Root . -Port 8000
param([string]$Root='.',[int]$Port=8000)
$Root=(Resolve-Path $Root).Path
$mime=@{'.html'='text/html; charset=utf-8';'.js'='text/javascript; charset=utf-8';'.css'='text/css; charset=utf-8';'.svg'='image/svg+xml';'.png'='image/png';'.webmanifest'='application/manifest+json';'.json'='application/json'}
$l=New-Object System.Net.HttpListener; $l.Prefixes.Add("http://127.0.0.1:$Port/"); $l.Start()
Write-Host "Serving $Root at http://127.0.0.1:$Port/   (tests: /tests/index.html)   Ctrl+C to stop"
try{
  while($l.IsListening){
    $c=$l.GetContext(); $p=[Uri]::UnescapeDataString($c.Request.Url.LocalPath); if($p -eq '/'){$p='/index.html'}
    $f=[IO.Path]::GetFullPath((Join-Path $Root $p.TrimStart('/').Replace('/','\')))
    if($f.StartsWith($Root) -and (Test-Path $f -PathType Leaf)){
      $b=[IO.File]::ReadAllBytes($f); $ct=$mime[[IO.Path]::GetExtension($f).ToLower()]; if(-not $ct){$ct='application/octet-stream'}
      $c.Response.ContentType=$ct; $c.Response.AddHeader('Cache-Control','no-store'); $c.Response.OutputStream.Write($b,0,$b.Length)
    } else { $c.Response.StatusCode=404 }
    $c.Response.Close()
  }
} finally { $l.Stop() }