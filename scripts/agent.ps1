# Multi-agent helper: shared busy board + per-agent git worktrees.
# Usage (from any folder of this repo):
#   agent.ps1 status
#   agent.ps1 setup  <get|eng>
#   agent.ps1 start  <get|eng|claude> <short-branch> "<task>" "<zones>"
#   agent.ps1 claim  <get|eng|claude> <branch> "<task>" "<zones>"
#   agent.ps1 release <get|eng|claude>
# Never prints secrets: .env.local is copied, not read.
param(
  [Parameter(Position = 0)][string]$Cmd = 'status',
  [Parameter(Position = 1)][string]$Agent,
  [Parameter(Position = 2)][string]$Branch,
  [Parameter(Position = 3)][string]$Task,
  [Parameter(Position = 4)][string]$Zones
)
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
try { [Console]::OutputEncoding = $utf8 } catch { }

$common = (git rev-parse --path-format=absolute --git-common-dir).Trim()
$Root = Split-Path -Parent $common
$BoardDir = Join-Path $Root '.agents'
$Board = Join-Path $BoardDir 'board.md'
$Prefix = @{ get = 'get'; eng = 'eng'; claude = 'claude' }
$Header = @(
  '# Board: who is working now',
  '',
  'One line = one busy task. No line = agent is free. Edit via scripts/agent.ps1.',
  '',
  '| agent | branch | task | zones | since |',
  '|---|---|---|---|---|'
)

function Initialize-Board {
  if (-not (Test-Path $BoardDir)) { New-Item -ItemType Directory -Path $BoardDir | Out-Null }
  if (-not (Test-Path $Board)) { [IO.File]::WriteAllLines($Board, $Header, $utf8) }
}
function Get-Claims {
  Initialize-Board
  [IO.File]::ReadAllLines($Board, $utf8) | Where-Object { $_ -match '^\| (get|eng|claude) \|' }
}
function Assert-Agent([string]$a) {
  if (-not $Prefix.ContainsKey($a)) { throw "Agent must be one of: get, eng, claude (got '$a')" }
}
function Split-Zones([string]$z) {
  @($z -split '[,;]' | ForEach-Object { $_.Trim() } | Where-Object { $_ })
}
function Assert-ZonesFree([string]$a, [string]$z) {
  $mine = Split-Zones $z
  foreach ($line in Get-Claims) {
    $cols = $line.Trim('|').Split('|') | ForEach-Object { $_.Trim() }
    if ($cols[0] -eq $a) { throw "Agent '$a' already has a line on the board: $line. Run release first." }
    foreach ($other in (Split-Zones $cols[3])) {
      foreach ($m in $mine) {
        if ($m.StartsWith($other) -or $other.StartsWith($m)) {
          throw "Zone '$m' is busy: $line"
        }
      }
    }
  }
}
function Add-Claim([string]$a, [string]$b, [string]$t, [string]$z) {
  Assert-ZonesFree $a $z
  $since = Get-Date -Format 'yyyy-MM-dd HH:mm'
  [IO.File]::AppendAllText($Board, "| $a | $b | $t | $z | $since |`r`n", $utf8)
  Write-Output "Claimed: $a -> $b ($z)"
}

switch ($Cmd) {
  'status' {
    Initialize-Board
    Get-Content -Encoding UTF8 $Board
    Write-Output ''
    git -C $Root worktree list
  }
  'setup' {
    Assert-Agent $Agent
    if ($Agent -eq 'claude') { throw 'Claude Code makes its own worktrees.' }
    $dir = Join-Path $Root ".worktrees\$Agent"
    if (Test-Path $dir) { Write-Output "Exists: $dir"; break }
    git -C $Root fetch origin --quiet
    git -C $Root worktree add --detach $dir origin/main
    $envFile = Join-Path $Root '.env.local'
    if (Test-Path $envFile) { Copy-Item $envFile (Join-Path $dir '.env.local'); Write-Output 'Copied .env.local (values not shown).' }
    else { Write-Output 'No .env.local in main folder: ask the author to put one.' }
    Push-Location $dir
    try { npm ci --no-audit --no-fund } finally { Pop-Location }
    Write-Output "Ready: $dir"
  }
  'start' {
    Assert-Agent $Agent
    if (-not $Branch -or -not $Task -or -not $Zones) { throw 'Usage: start <agent> <short-branch> "<task>" "<zones>"' }
    $full = "$($Prefix[$Agent])/$Branch"
    Assert-ZonesFree $Agent $Zones
    if (git status --porcelain) { throw 'Uncommitted changes here. Commit or ask the author first.' }
    git fetch origin --quiet
    git switch -c $full origin/main
    Add-Claim $Agent $full $Task $Zones
  }
  'claim' {
    Assert-Agent $Agent
    if (-not $Branch -or -not $Task -or -not $Zones) { throw 'Usage: claim <agent> <branch> "<task>" "<zones>"' }
    Add-Claim $Agent $Branch $Task $Zones
  }
  'release' {
    Assert-Agent $Agent
    Initialize-Board
    $all = [IO.File]::ReadAllLines($Board, $utf8)
    $keep = @($all | Where-Object { $_ -notmatch "^\| $Agent \|" })
    [IO.File]::WriteAllLines($Board, $keep, $utf8)
    Write-Output "Released: $Agent ($($all.Count - $keep.Count) line(s))"
  }
  default { throw "Unknown command '$Cmd'. Use: status, setup, start, claim, release." }
}
