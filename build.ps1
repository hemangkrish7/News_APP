# Windows, PowerShell 5.1+ and JDK 17+. No Gradle or Android Studio required.
# Run .\build.ps1 -DownloadSdk once on a fresh checkout, then .\build.ps1.
# Protect and back up the entire .signing directory to sign future updates.
param(
    [switch]$DownloadSdk,
    [string]$SdkCache = (Join-Path $PSScriptRoot '.build')
)
$ErrorActionPreference = 'Stop'

function Invoke-BuildTool([string]$program, [string[]]$arguments) {
    & $program @arguments
    if ($LASTEXITCODE -ne 0) {
        throw "$program exited with status $LASTEXITCODE."
    }
}

function Install-AndroidArchive([string]$file, [string]$digest) {
    $zip = Join-Path $SdkCache $file
    Invoke-BuildTool 'curl.exe' @('--fail', '--location', '--retry', '2', '--output', $zip,
        "https://dl.google.com/android/repository/$file")
    if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $digest) {
        throw "Unexpected digest for $file. Refusing to extract it."
    }
    Invoke-BuildTool 'tar.exe' @('-xf', $zip, '-C', $SdkCache)
}

$tools = Join-Path $SdkCache 'android-16'
$platform = Join-Path $SdkCache 'android-36\android.jar'
if ($DownloadSdk) {
    New-Item -ItemType Directory -Force -Path $SdkCache | Out-Null
    Install-AndroidArchive 'build-tools_r36_windows.zip' 'AA1095CB14D83E483818A748A2C06FAAEB8E601561B06A356A119A1B2CA280D3'
    Install-AndroidArchive 'platform-36_r02.zip' '37607369A28C5B640B3A7998868D45898EBCB777565A0E85F9ACF36F29631D2E'
}
if (!(Test-Path -LiteralPath "$tools\aapt2.exe") -or !(Test-Path -LiteralPath $platform)) {
    throw 'Missing Android build tools. Run .\build.ps1 -DownloadSdk with network access.'
}

# The Oracle PATH shim for java.exe does not always expose jar.exe and keytool.exe.
$jdk = $env:JAVA_HOME
if (!$jdk) {
    $settings = java.exe -XshowSettings:properties -version 2>&1 | Out-String
    if ($settings -match '(?m)^\s*java\.home = (.+)$') { $jdk = $Matches[1].Trim() }
}
if (!$jdk -or !(Test-Path -LiteralPath "$jdk\bin\javac.exe")) {
    throw 'Set JAVA_HOME to the installation directory of a JDK (17 or newer).'
}
$bin = Join-Path $jdk 'bin'
$java = "$bin\java.exe"
$signer = @('--enable-native-access=ALL-UNNAMED', '-jar', "$tools\lib\apksigner.jar")
$work = Join-Path $PSScriptRoot ('.build\out-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path "$work\classes", "$work\generated", "$work\dex" | Out-Null

Write-Host 'Compiling resources and Java...'
Invoke-BuildTool "$tools\aapt2.exe" @('compile', '--dir', "$PSScriptRoot\res", '-o', "$work\res.zip")
Invoke-BuildTool "$tools\aapt2.exe" @('link', '-I', $platform, '--manifest', "$PSScriptRoot\AndroidManifest.xml",
    '--java', "$work\generated", '-A', "$PSScriptRoot\assets", '-o', "$work\app.apk", "$work\res.zip")
$sources = Get-ChildItem -LiteralPath "$PSScriptRoot\src", "$work\generated" -Recurse -File -Filter '*.java'
Invoke-BuildTool "$bin\javac.exe" (@('-encoding', 'UTF-8', '-source', '8', '-target', '8', '-Xlint:-options',
    '-bootclasspath', "$tools\core-lambda-stubs.jar;$platform", '-d', "$work\classes") + $sources.FullName)
Invoke-BuildTool "$bin\jar.exe" @('cf', "$work\classes.jar", '-C', "$work\classes", '.')
Invoke-BuildTool $java @('-cp', "$tools\lib\d8.jar", 'com.android.tools.r8.D8', '--release', '--min-api', '24',
    '--lib', $platform, '--output', "$work\dex", "$work\classes.jar")
Invoke-BuildTool "$bin\jar.exe" @('uf', "$work\app.apk", '-C', "$work\dex", '.')
Invoke-BuildTool "$tools\zipalign.exe" @('-p', '4', "$work\app.apk", "$work\aligned.apk")

$keys = Join-Path $PSScriptRoot '.signing'
$store = "$keys\release.p12"
$passwordFile = "$keys\password.txt"
$output = "$PSScriptRoot\General-Awareness.apk"
if (!(Test-Path -LiteralPath $keys)) {
    if (Test-Path -LiteralPath $output) {
        throw 'Restore .signing before updating an existing APK. A new certificate prevents in-place upgrades.'
    }
    Write-Host 'Creating a local signing key. Keep .signing private and back it up.'
    New-Item -ItemType Directory -Path $keys | Out-Null
    $bytes = New-Object byte[] 32
    $random = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $random.GetBytes($bytes) } finally { $random.Dispose() }
    [IO.File]::WriteAllText($passwordFile, [Convert]::ToBase64String($bytes), [Text.Encoding]::ASCII)
    Invoke-BuildTool "$bin\keytool.exe" @('-genkeypair', '-keystore', $store, '-storetype', 'PKCS12',
        '-storepass:file', $passwordFile, '-alias', 'general-awareness', '-dname', 'CN=General Awareness',
        '-keyalg', 'RSA', '-keysize', '3072', '-validity', '10950', '-noprompt')
}
if (!(Test-Path -LiteralPath $store) -or !(Test-Path -LiteralPath $passwordFile)) {
    throw 'Incomplete signing material. Restore .signing from your backup.'
}

Write-Host 'Signing and checking the release...'
$signed = "$work\signed.apk"
Invoke-BuildTool $java ($signer + @('sign', '--ks', $store, '--ks-pass', "file:$passwordFile",
    '--ks-key-alias', 'general-awareness', '--v4-signing-enabled', 'false', '--out', $signed, "$work\aligned.apk"))
Invoke-BuildTool $java ($signer + @('verify', '--verbose', $signed))
Invoke-BuildTool "$tools\zipalign.exe" @('-c', '-p', '4', $signed)
$info = Invoke-BuildTool "$tools\aapt2.exe" @('dump', 'badging', $signed)
foreach ($line in @("package: name='in.ga.learner'", "minSdkVersion:'24'", "targetSdkVersion:'36'",
        "application-label:'General Awareness'", "launchable-activity:")) {
    if (!($info -like "$line*")) { throw "Unexpected APK metadata. Expected $line" }
}
$info | Select-String '^(package:|minSdkVersion:|targetSdkVersion:|application-label:|launchable-activity:)'
Copy-Item -LiteralPath $signed -Destination $output -Force
Write-Host "Built $output"
Write-Host "SHA256 $((Get-FileHash -LiteralPath $output -Algorithm SHA256).Hash)"
