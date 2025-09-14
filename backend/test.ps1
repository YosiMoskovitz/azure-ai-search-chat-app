Write-Host "Backend API Test" -ForegroundColor Cyan
Write-Host "================"

# Start server in background
Write-Host "Starting server..." -ForegroundColor Yellow
$job = Start-Job { 
    Set-Location "C:\Users\YossiMoshkovitz\projects\azure-ai-search-chat-app\backend"
    npm run dev 
}

# Wait for server to start
Write-Host "Waiting for server to start..."
Start-Sleep 10

# Test endpoints
$tests = @(
    @{ Name="Health Check"; Url="http://localhost:3000/health" },
    @{ Name="Root Endpoint"; Url="http://localhost:3000/" },
    @{ Name="Invalid Route"; Url="http://localhost:3000/invalid" }
)

$passed = 0
Write-Host "`nTesting endpoints:"
foreach ($test in $tests) {
    Write-Host "  $($test.Name)..." -NoNewline
    try {
        $response = Invoke-RestMethod -Uri $test.Url -Method GET -TimeoutSec 5
        Write-Host " PASS" -ForegroundColor Green
        $passed++
        if ($response.message) {
            Write-Host "    -> $($response.message)" -ForegroundColor Gray
        }
    } catch {
        if ($_.Exception.Response.StatusCode -eq 404 -and $test.Name -eq "Invalid Route") {
            Write-Host " PASS (404 expected)" -ForegroundColor Green
            $passed++
        } else {
            Write-Host " FAIL: $($_.Exception.Message)" -ForegroundColor Red
        }
    }
}

Write-Host "`nResults: $passed/$($tests.Count) tests passed"

# Cleanup
Write-Host "Stopping server..."
Stop-Job $job -Force
Remove-Job $job

if ($passed -eq $tests.Count) {
    Write-Host "All tests passed!" -ForegroundColor Green
    exit 0
} else {
    Write-Host "Some tests failed" -ForegroundColor Yellow
    exit 1
}
