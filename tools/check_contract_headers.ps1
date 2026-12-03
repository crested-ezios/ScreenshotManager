#Requires -Version 5.1
# SPDX-License-Identifier: MIT
# NOTE: Keep this script ASCII-only (Windows PowerShell 5.1 ANSI parsing).
#
# tools/check_contract_headers.ps1 -- verify SHA256 parity of vendored
# GakuLoader-API, GakuMotion, and GakuAutoTools contract headers against sibling checkouts.
#
#   GakuLoader (..\..\GakuLoader-API\include\, fallback ..\..\GakuLoader\main|dev\include\):
#     include\GakuPlugin.h
#     include\GakuPluginMetadata.h
#     include\GakuPaths.h
#     include\GakuPaths.hpp
#     include\GakuWebPanel.h
#
#   GakuMotion (..\..\GakuMotion\dev\include\):
#     include\GakuMotionClock.h
#     include\GakuMotionStageState.h
#
#   GakuAutoTools (..\..\GakuAutoTools\include\):
#     include\GakuAutoToolsRegistry.h
#
[CmdletBinding()]
param(
    [string]$RepoRoot = '',
    [string]$LoaderIncludeRoot = '',
    [string]$MotionIncludeRoot = '',
    [string]$AutoToolsIncludeRoot = ''
)

$ErrorActionPreference = 'Stop'

if ([string]::IsNullOrWhiteSpace($RepoRoot)) {
    $RepoRoot = Split-Path -Parent $PSScriptRoot
    if ([string]::IsNullOrWhiteSpace($RepoRoot)) {
        $RepoRoot = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Definition)
    }
}
$RepoRoot = [IO.Path]::GetFullPath($RepoRoot)

if ([string]::IsNullOrWhiteSpace($LoaderIncludeRoot)) {
    $loaderCandidates = @(
        '..\..\GakuLoader-API\include',
        '..\..\GakuLoader\main\include',
        '..\..\GakuLoader\dev\include'
    )
    $LoaderIncludeRoot = [IO.Path]::GetFullPath((Join-Path $RepoRoot $loaderCandidates[0]))
    foreach ($candidate in $loaderCandidates) {
        $resolved = [IO.Path]::GetFullPath((Join-Path $RepoRoot $candidate))
        if (Test-Path -LiteralPath $resolved -PathType Container) {
            $LoaderIncludeRoot = $resolved
            break
        }
    }
}
if ([string]::IsNullOrWhiteSpace($MotionIncludeRoot)) {
    $MotionIncludeRoot = [IO.Path]::GetFullPath((Join-Path $RepoRoot '..\..\GakuMotion\dev\include'))
}
if ([string]::IsNullOrWhiteSpace($AutoToolsIncludeRoot)) {
    $AutoToolsIncludeRoot = [IO.Path]::GetFullPath((Join-Path $RepoRoot '..\..\GakuAutoTools\include'))
}

Write-Host "ScreenshotManager : $RepoRoot"
Write-Host "GakuLoader        : $LoaderIncludeRoot"
Write-Host "GakuMotion        : $MotionIncludeRoot"
Write-Host "GakuAutoTools     : $AutoToolsIncludeRoot"

$groups = @(
    @{
        Label = 'GakuLoader'
        Root = $LoaderIncludeRoot
        Headers = @(
            'GakuPlugin.h',
            'GakuPluginMetadata.h',
            'GakuLanguage.h',
            'GakuPaths.h',
            'GakuPaths.hpp',
            'GakuWebPanel.h'
        )
    },
    @{
        Label = 'GakuMotion'
        Root = $MotionIncludeRoot
        Headers = @(
            'GakuMotionClock.h',
            'GakuMotionStageState.h'
        )
    },
    @{
        Label = 'GakuAutoTools'
        Root = $AutoToolsIncludeRoot
        Headers = @(
            'GakuAutoToolsRegistry.h'
        )
    }
)

$failures = 0
function Get-NormalizedHeaderHash([string]$Path) {
    $text = [IO.File]::ReadAllText($Path, [Text.Encoding]::UTF8) -replace "`r`n", "`n"
    $bytes = [Text.Encoding]::UTF8.GetBytes($text)
    $sha = [Security.Cryptography.SHA256]::Create()
    try {
        return ([BitConverter]::ToString($sha.ComputeHash($bytes)) -replace '-', '')
    } finally {
        $sha.Dispose()
    }
}
foreach ($group in $groups) {
    if (-not (Test-Path -LiteralPath $group.Root)) {
        Write-Host ("  SKIP: {0} include directory not found; nothing to compare against." -f $group.Label) -ForegroundColor Yellow
        continue
    }

    foreach ($header in $group.Headers) {
        $mine = Join-Path (Join-Path $RepoRoot 'include') $header
        $theirs = Join-Path $group.Root $header
        if (-not (Test-Path -LiteralPath $mine -PathType Leaf)) {
            Write-Host ("  MISSING (ScreenshotManager): include\{0}" -f $header) -ForegroundColor Red
            $failures++
            continue
        }
        if (-not (Test-Path -LiteralPath $theirs -PathType Leaf)) {
            Write-Host ("  MISSING ({0}): {1}" -f $group.Label, $header) -ForegroundColor Red
            $failures++
            continue
        }
        $left = Get-NormalizedHeaderHash $mine
        $right = Get-NormalizedHeaderHash $theirs
        if ($left -ne $right) {
            Write-Host ("  DRIFT: {0}" -f $header) -ForegroundColor Red
            Write-Host ("    ScreenshotManager include\{0}  {1}" -f $header, $left)
            Write-Host ("    {0} {1}  {2}" -f $group.Label, $header, $right)
            $failures++
            continue
        }
        Write-Host ("  OK: {0} ({1})" -f $header, $left.Substring(0, 16)) -ForegroundColor Green
    }
}

if ($failures -ne 0) {
    Write-Host ("Contract header parity FAILED ({0})." -f $failures) -ForegroundColor Red
    exit 1
}

Write-Host 'Contract header parity passed.'
exit 0
