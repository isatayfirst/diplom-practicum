# Opens a SECOND VS Code window for the English agent with its own Codex login.
# Untested in practice: on first run sign in to Codex with the English account
# and check the account name in the Codex panel before starting work.
$ErrorActionPreference = 'Stop'
$common = (git rev-parse --path-format=absolute --git-common-dir).Trim()
$Root = Split-Path -Parent $common
$dir = Join-Path $Root '.worktrees\eng'
if (-not (Test-Path $dir)) { throw "No $dir. Run: scripts/agent.ps1 setup eng" }
$codexHome = Join-Path $env:USERPROFILE '.codex-eng'
$userData = Join-Path $env:USERPROFILE '.vscode-eng'
if (-not (Test-Path $codexHome)) { New-Item -ItemType Directory -Path $codexHome | Out-Null }
$env:CODEX_HOME = $codexHome
# Separate user-data-dir = separate VS Code process, so CODEX_HOME applies to it.
# Extensions are shared with the main VS Code.
& code --user-data-dir $userData --new-window $dir
