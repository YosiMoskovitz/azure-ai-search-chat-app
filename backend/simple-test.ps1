Write-Host "🧪 Backend API Test" -ForegroundColor Cyan
Write-Host "==================`n"

# Start server in background
Write-Host "🚀 Starting server..." -ForegroundColor Yellow
$job = Start-Job { 
    Set-Location "C:\Users\YossiMoshkovitz\projects\azure-ai-search-chat-app\backend"
    npm run dev 
}

# Wait for server to start
Write-Host "⏳ Waiting for server to start..."
Start-Sleep 10

# Test endpoints
$tests = @(
    @{ Name="Health Check"; Url="http://localhost:3000/health" },
    @{ Name="Root Endpoint"; Url="http://localhost:3000/" },
    @{ Name="Invalid Route"; Url="http://localhost:3000/invalid" }
)

$passed = 0
foreach ($test in $tests) {
    Write-Host "Testing $($test.Name)..." -NoNewline
    try {
        $response = Invoke-RestMethod -Uri $test.Url -Method GET -TimeoutSec 5
        Write-Host " ✅" -ForegroundColor Green
        $passed++
        if ($response.message) {
            Write-Host "  → $($response.message)" -ForegroundColor Gray
        }
    } catch {
        if ($_.Exception.Response.StatusCode -eq 404 -and $test.Name -eq "Invalid Route") {
            Write-Host " ✅ (404 expected)" -ForegroundColor Green
            $passed++
        } else {
            Write-Host " ❌ Error: $($_.Exception.Message)" -ForegroundColor Red
        }
    }
}

Write-Host "`n📊 Results: $passed/$($tests.Count) tests passed"

# Cleanup
Write-Host "🛑 Stopping server..."
Stop-Job $job -Force
Remove-Job $job

if ($passed -eq $tests.Count) {
    Write-Host "🎉 All tests passed!" -ForegroundColor Green
} else {
    Write-Host "⚠️ Some tests failed" -ForegroundColor Yellow
}
