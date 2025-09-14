Write-Host "🧪 Starting Backend API Tests" -ForegroundColor Cyan
Write-Host "==============================`n" -ForegroundColor Cyan

# Configuration
$serverPort = 3000
$baseUrl = "http://localhost:$serverPort"
$maxWaitTime = 30

Write-Host "🚀 Starting backend server..." -ForegroundColor Yellow

# Start the server in background
$serverJob = Start-Job -ScriptBlock {
    Set-Location "C:\Users\YossiMoshkovitz\projects\azure-ai-search-chat-app\backend"
    npm run dev
}

Write-Host "⏳ Waiting for server to start (up to $maxWaitTime seconds)..." -ForegroundColor Yellow

# Wait for server to be ready
$serverReady = $false
$attempts = 0
$maxAttempts = $maxWaitTime

while (-not $serverReady -and $attempts -lt $maxAttempts) {
    $attempts++
    try {
        $response = Invoke-WebRequest -Uri "$baseUrl/health" -Method GET -TimeoutSec 2 -ErrorAction Stop
        if ($response.StatusCode -eq 200) {
            $serverReady = $true
            Write-Host "✅ Server is running!" -ForegroundColor Green
        }
    }
    catch {
        Start-Sleep -Seconds 1
        Write-Host "." -NoNewline -ForegroundColor Gray
    }
}

Write-Host "`n"

if (-not $serverReady) {
    Write-Host "❌ Server failed to start within $maxWaitTime seconds" -ForegroundColor Red
    Stop-Job $serverJob
    Remove-Job $serverJob
    exit 1
}

# Define test endpoints
$tests = @(
    @{
        Name = "Health Check"
        Url = "$baseUrl/health"
        Method = "GET"
        Expected = 200
    },
    @{
        Name = "Root Endpoint"
        Url = "$baseUrl/"
        Method = "GET"
        Expected = 200
    },
    @{
        Name = "API Documentation"
        Url = "$baseUrl/api"
        Method = "GET"
        Expected = 404  # This should return 404 based on the routes
    },
    @{
        Name = "Invalid Endpoint"
        Url = "$baseUrl/invalid-endpoint"
        Method = "GET"
        Expected = 404
    }
)

Write-Host "🔍 Testing endpoints..." -ForegroundColor Cyan
Write-Host "----------------------`n" -ForegroundColor Cyan

$passedTests = 0
$totalTests = $tests.Count

foreach ($test in $tests) {
    Write-Host "Testing $($test.Name)..." -ForegroundColor White
    
    try {
        $response = Invoke-WebRequest -Uri $test.Url -Method $test.Method -TimeoutSec 5 -ErrorAction Stop
        
        if ($response.StatusCode -eq $test.Expected) {
            Write-Host "✅ $($test.Name): $($response.StatusCode) ✓" -ForegroundColor Green
            $passedTests++
            
            # Show response preview if it's JSON
            try {
                $jsonResponse = $response.Content | ConvertFrom-Json
                if ($jsonResponse.message) {
                    Write-Host "   Message: $($jsonResponse.message)" -ForegroundColor Gray
                }
                if ($jsonResponse.status) {
                    Write-Host "   Status: $($jsonResponse.status)" -ForegroundColor Gray
                }
            } catch {
                # Not JSON or failed to parse, that's okay
            }
        } else {
            Write-Host "❌ $($test.Name): Expected $($test.Expected), got $($response.StatusCode)" -ForegroundColor Red
        }
    } catch {
        try {
            $statusCode = $_.Exception.Response.StatusCode.Value__
            if ($statusCode -eq $test.Expected) {
                Write-Host "✅ $($test.Name): $statusCode ✓" -ForegroundColor Green
                $passedTests++
            } else {
                Write-Host "❌ $($test.Name): Expected $($test.Expected), got $statusCode" -ForegroundColor Red
            }
        } catch {
            Write-Host "❌ $($test.Name): Error - $($_.Exception.Message)" -ForegroundColor Red
        }
    }
    
    Write-Host ""
}

# Test summary
Write-Host "📊 Test Summary" -ForegroundColor Cyan
Write-Host "===============" -ForegroundColor Cyan
Write-Host "Passed: $passedTests/$totalTests" -ForegroundColor $(if ($passedTests -eq $totalTests) { "Green" } else { "Yellow" })
Write-Host "Failed: $($totalTests - $passedTests)/$totalTests" -ForegroundColor $(if ($passedTests -eq $totalTests) { "Green" } else { "Red" })

if ($passedTests -eq $totalTests) {
    Write-Host "`n🎉 All tests passed! Backend is working correctly." -ForegroundColor Green
}
else {
    Write-Host "`n⚠️  Some tests failed. Check the output above for details." -ForegroundColor Yellow
}

# Clean up
Write-Host "`n🛑 Stopping server..." -ForegroundColor Yellow
Stop-Job $serverJob
Remove-Job $serverJob

Write-Host "✅ Backend testing completed!" -ForegroundColor Green

if ($passedTests -ne $totalTests) {
    exit 1
}
