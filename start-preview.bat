@echo off
title Situs Pharma - Local Preview Server
cd /d "%~dp0"

echo ========================================================
echo   Situs Pharma - B2B Ordering & Field Force Web App
echo ========================================================
echo.
echo Starting local web server at http://localhost:8765/ ...
echo.

start "" "http://localhost:8765/"

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$root = $PSScriptRoot; if (-not $root) { $root = (Get-Location).Path };" ^
  "$listener = New-Object System.Net.HttpListener;" ^
  "$listener.Prefixes.Add('http://localhost:8765/');" ^
  "try { $listener.Start() } catch { Write-Host 'Server already running on port 8765.'; exit };" ^
  "Write-Host 'Serving Situs Pharma at http://localhost:8765/ (Press Ctrl+C to stop)...' -ForegroundColor Green;" ^
  "$mimeTypes = @{ '.html'='text/html; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.js'='application/javascript; charset=utf-8'; '.mjs'='application/javascript; charset=utf-8'; '.json'='application/json; charset=utf-8'; '.webmanifest'='application/manifest+json; charset=utf-8'; '.svg'='image/svg+xml'; '.png'='image/png'; '.jpg'='image/jpeg' };" ^
  "while ($listener.IsListening) {" ^
  "  $ctx = $listener.GetContext();" ^
  "  $reqPath = $ctx.Request.Url.AbsolutePath.TrimStart('/');" ^
  "  if ([string]::IsNullOrEmpty($reqPath)) { $reqPath = 'index.html' };" ^
  "  $fullPath = Join-Path $root ($reqPath -replace '/', '\');" ^
  "  if (-not (Test-Path $fullPath -PathType Leaf)) { $fullPath = Join-Path $root 'index.html' };" ^
  "  $ext = [System.IO.Path]::GetExtension($fullPath).ToLower();" ^
  "  $mime = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { 'application/octet-stream' };" ^
  "  $bytes = [System.IO.File]::ReadAllBytes($fullPath);" ^
  "  $ctx.Response.ContentType = $mime;" ^
  "  $ctx.Response.ContentLength64 = $bytes.Length;" ^
  "  $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length);" ^
  "  $ctx.Response.OutputStream.Close();" ^
  "}"
pause
