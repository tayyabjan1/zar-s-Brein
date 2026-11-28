$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Building Zar's ERP Frontend..." -ForegroundColor Cyan
Push-Location "$root\frontend\zars-erp-web"
npm run build
Pop-Location

Write-Host "Syncing Frontend to .NET wwwroot..." -ForegroundColor Cyan
$wwwroot = "$root\backend\ZarsErp.Api\wwwroot"
if (Test-Path $wwwroot) { Remove-Item -Recurse -Force $wwwroot }
Copy-Item -Recurse -Force "$root\frontend\zars-erp-web\dist" $wwwroot

Write-Host "Building .NET 10 Backend..." -ForegroundColor Cyan
Push-Location "$root\backend\ZarsErp.Api"
dotnet build --nologo
Pop-Location

$electronExe = "$root\desktop\zars-erp-electron\node_modules\electron\dist\electron.exe"
if (Test-Path $electronExe) {
    Write-Host "Launching Zar's ERP Desktop App (Electron)..." -ForegroundColor Green
    Push-Location "$root\desktop\zars-erp-electron"
    npm start
    Pop-Location
} else {
    Write-Host "Starting Zar's ERP Backend (http://localhost:5270)..." -ForegroundColor Green
    $apiProc = Start-Process -FilePath "dotnet" -ArgumentList "bin\Debug\net10.0\ZarsErp.Api.dll" -WorkingDirectory "$root\backend\ZarsErp.Api" -PassThru -WindowStyle Hidden

    # Wait until API is ready
    for ($i = 0; $i -lt 30; $i++) {
        try {
            $r = Invoke-RestMethod -Uri "http://localhost:5270/api/health" -ErrorAction Stop
            if ($r.status -eq "ok") { break }
        } catch { Start-Sleep -Milliseconds 350 }
    }

    Write-Host "Opening Zar's ERP Desktop Window..." -ForegroundColor Green
    $edge = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
    if (-not (Test-Path $edge)) { $edge = "C:\Program Files\Microsoft\Edge\Application\msedge.exe" }
    if (Test-Path $edge) {
        Start-Process $edge -ArgumentList "--app=http://localhost:5270", "--window-size=1420,900"
    } else {
        Start-Process "http://localhost:5270"
    }
    Write-Host "Zar's ERP is running! Close this window or press Ctrl+C to stop the local server." -ForegroundColor Yellow
    Wait-Process -Id $apiProc.Id
}
