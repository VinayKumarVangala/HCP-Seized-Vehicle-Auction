
param(
    [int]$Port = 8080,
    [string[]]$AllowedMail = @()
)

$ErrorActionPreference = "Stop"

Write-Host "`n=== SVAMS Quick Tunnel ===" -ForegroundColor Cyan

# 1. Verify cloudflared installation
if (-not (Get-Command cloudflared -ErrorAction SilentlyContinue)) {
    Write-Host "ERROR: cloudflared is not installed." -ForegroundColor Red
    exit 1
}

# 2. Verify local application availability
Write-Host "Checking localhost:$Port ..."

$available = Test-NetConnection `
    -ComputerName localhost `
    -Port $Port `
    -InformationLevel Quiet

if (-not $available) {
    Write-Host "ERROR: SVAMS is not reachable on port $Port." -ForegroundColor Red
    Write-Host "Start your Docker application first."
    exit 1
}

# 3. Prepare Cloudflare command
$arguments = @(
    "tunnel",
    "--url", "http://localhost:$Port",
    "--loglevel", "info"
)

# 4. Optional email restrictions
foreach ($email in $AllowedMail) {
    if ($email -notmatch '^[^@\s]+@[^@\s]+\.[^@\s]+$') {
        Write-Host "Invalid email address: $email" -ForegroundColor Red
        exit 1
    }

    $arguments += @("--allowed-mail", $email)
}

Write-Host "`nStarting Quick Tunnel..." -ForegroundColor Green
Write-Host "Keep this terminal open while the tunnel is active."
Write-Host "Press Ctrl+C to stop the tunnel.`n"

# 5. Start tunnel (foreground process)
& cloudflared @arguments
