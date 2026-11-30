$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$toolsPath = Join-Path $projectRoot '.tools\mongodb'
$dataPath = Join-Path $projectRoot '.data\mongodb'
$mongoExe = Join-Path $toolsPath 'mongod.exe'

$tcp = [System.Net.Sockets.TcpClient]::new()
try {
    $connection = $tcp.ConnectAsync('127.0.0.1', 27017)
    if ($connection.Wait(1000) -and $tcp.Connected) {
        Write-Host 'A database is already listening on 127.0.0.1:27017. Use that instance.'
        exit 0
    }
} catch { } finally { $tcp.Dispose() }

New-Item -ItemType Directory -Force -Path $toolsPath, $dataPath | Out-Null
if (-not (Test-Path -LiteralPath $mongoExe)) {
    $archivePath = Join-Path $toolsPath 'mongodb.zip'
    Write-Host 'Downloading portable MongoDB Community 8.0.17 from mongodb.org (first run only)...'
    & curl.exe --fail --location --output $archivePath 'https://fastdl.mongodb.org/windows/mongodb-windows-x86_64-8.0.17.zip'
    if ($LASTEXITCODE -ne 0) { throw 'MongoDB download failed.' }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archive = [System.IO.Compression.ZipFile]::OpenRead($archivePath)
    try {
        $entry = $archive.Entries | Where-Object { $_.FullName -match '/bin/mongod\.exe$' } | Select-Object -First 1
        if ($null -eq $entry) { throw 'mongod.exe was not found in the archive.' }
        [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $mongoExe, $true)
    } finally { $archive.Dispose() }
    Remove-Item -LiteralPath $archivePath
}

Write-Host 'MongoDB stores the book in .data\mongodb. Keep this terminal open.'
& $mongoExe --dbpath $dataPath --bind_ip 127.0.0.1 --port 27017
exit $LASTEXITCODE
