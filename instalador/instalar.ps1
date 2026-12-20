# Instala (ou atualiza) o Prospector IA no Windows, sem terminal e sem IA.
#
#   Quem usa: extrai o .zip e abre "Instalar Prospector IA" (que chama este arquivo).
#
# O que faz:
#   1. copia o sistema para Documentos\Prospector IA (atualizar nao apaga leads, conexao nem perfil);
#   2. se o computador nao tiver o Node 20 ou mais novo, baixa uma copia so para o Prospector,
#      dentro da pasta dele, e confere o arquivo pela assinatura publicada pelo Node;
#   3. cria o atalho "Prospector IA" na area de trabalho e no menu Iniciar;
#   4. abre a tela.
#
# -Destino e -PastaAtalhos existem para testar sem mexer na instalacao de verdade.
param([string]$Destino = "", [string]$PastaAtalhos = "")

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Passo($texto) { Write-Host "  $texto" }
function Falhar($texto) {
  Write-Host ""
  Write-Host "  Não deu para instalar: $texto" -ForegroundColor Red
  Write-Host ""
  exit 1
}

$origem = Split-Path -Parent $PSScriptRoot
if (-not (Test-Path (Join-Path $origem "sistema\src\servidor.mjs"))) {
  Falhar "faltam os arquivos do sistema ao lado do instalador. Extraia o .zip inteiro e abra o instalador de dentro da pasta extraída."
}
if (-not $Destino) { $Destino = Join-Path ([Environment]::GetFolderPath("MyDocuments")) "Prospector IA" }

Write-Host ""
Write-Host "  Instalando o Prospector IA em $Destino" -ForegroundColor Cyan
Write-Host ""

# ---- Node ---------------------------------------------------------------------------------
function NodeDoComputadorServe {
  try {
    $versao = & node -v 2>$null
    if ($versao -match '^v(\d+)\.') { return [int]$Matches[1] -ge 20 }
  } catch {}
  return $false
}

New-Item -ItemType Directory -Force -Path $Destino | Out-Null
$nodeProprio = Join-Path $Destino "node\node.exe"
if (Test-Path $nodeProprio) {
  $node = $nodeProprio
  Passo "Node: o do Prospector, já instalado."
} elseif (NodeDoComputadorServe) {
  $node = "node"
  Passo "Node: o que já está no computador."
} else {
  Passo "Baixando o Node (uns 30 MB)..."
  try {
    $versoes = Invoke-RestMethod "https://nodejs.org/dist/index.json"
    $versao = ($versoes | Where-Object { $_.lts -and ($_.files -contains "win-x64-zip") } | Select-Object -First 1).version
    $nome = "node-$versao-win-x64"
    $temp = Join-Path $env:TEMP "prospector-node"
    Remove-Item -Recurse -Force $temp -ErrorAction SilentlyContinue
    New-Item -ItemType Directory -Force -Path $temp | Out-Null
    $zip = Join-Path $temp "$nome.zip"
    Invoke-WebRequest "https://nodejs.org/dist/$versao/$nome.zip" -OutFile $zip -UseBasicParsing
    $somas = (Invoke-WebRequest "https://nodejs.org/dist/$versao/SHASUMS256.txt" -UseBasicParsing).Content
    $esperado = ($somas -split "`n" | Where-Object { $_ -match " $nome\.zip$" }) -replace '\s.*$', ''
    $obtido = (Get-FileHash $zip -Algorithm SHA256).Hash.ToLower()
    if (-not $esperado -or $esperado.Trim().ToLower() -ne $obtido) { Falhar "o arquivo do Node chegou diferente do publicado. Tente de novo." }
    Expand-Archive $zip -DestinationPath $temp -Force
    Remove-Item -Recurse -Force (Join-Path $Destino "node") -ErrorAction SilentlyContinue
    Move-Item (Join-Path $temp $nome) (Join-Path $Destino "node")
    Remove-Item -Recurse -Force $temp -ErrorAction SilentlyContinue
  } catch {
    Falhar "não consegui baixar o Node. Confira a internet e abra o instalador de novo. ($($_.Exception.Message))"
  }
  $node = $nodeProprio
  Passo "Node $versao pronto."
}

# O Node do Prospector entra no PATH da pessoa: assim a IA (no VS Code ou no app do Claude)
# acha o "node" e o "npm" quando ela quiser mudar alguma coisa conversando.
if ($node -eq $nodeProprio) {
  $pastaNode = Join-Path $Destino "node"
  $caminho = [Environment]::GetEnvironmentVariable("Path", "User")
  if (-not (($caminho -split ';') -contains $pastaNode)) {
    [Environment]::SetEnvironmentVariable("Path", (($caminho, $pastaNode) | Where-Object { $_ }) -join ';', "User")
  }
}

# ---- Atualizacao: fecha a tela que estiver aberta ------------------------------------------
$telaInstalada = Join-Path $Destino "sistema\src\tela.mjs"
if (Test-Path $telaInstalada) {
  Passo "Fechando a tela aberta, para atualizar..."
  Push-Location (Join-Path $Destino "sistema")
  try { & $node "src\tela.mjs" fechar | Out-Null } catch {}
  Pop-Location
}

# ---- Arquivos ------------------------------------------------------------------------------
if ((Resolve-Path $origem).Path.TrimEnd('\') -ne (Resolve-Path $Destino).Path.TrimEnd('\')) {
  Passo "Copiando os arquivos..."
  # Sem /MIR: o que so existe no destino (leads, conexao do WhatsApp, perfil) fica onde esta.
  # Caminhos inteiros: "/XD node" sozinho pularia toda pasta com esse nome, ate dentro do node_modules.
  robocopy $origem $Destino /E /NFL /NDL /NJH /NJS /NP /XD (Join-Path $origem "sistema\dados") (Join-Path $origem "node") /XF (Join-Path $origem "sistema\prospeccao\perfil.json") | Out-Null
  if ($LASTEXITCODE -ge 8) { Falhar "a cópia dos arquivos deu erro (código $LASTEXITCODE)." }
}

# ---- Atalhos -------------------------------------------------------------------------------
$abrir = Join-Path $Destino "instalador\abrir.vbs"
$icone = Join-Path $Destino "instalador\icone.ico"
$shell = New-Object -ComObject WScript.Shell
$pastas = if ($PastaAtalhos) { @($PastaAtalhos) } else {
  @([Environment]::GetFolderPath("Desktop"), (Join-Path ([Environment]::GetFolderPath("Programs")) ""))
}
foreach ($pasta in $pastas) {
  New-Item -ItemType Directory -Force -Path $pasta | Out-Null
  $atalho = $shell.CreateShortcut((Join-Path $pasta "Prospector IA.lnk"))
  $atalho.TargetPath = Join-Path $env:WINDIR "System32\wscript.exe"
  $atalho.Arguments = "`"$abrir`""
  $atalho.WorkingDirectory = $Destino
  $atalho.IconLocation = "$icone,0"
  $atalho.Description = "Prospector IA"
  $atalho.Save()
}
Passo "Atalho ""Prospector IA"" criado na área de trabalho."

# ---- Abre ----------------------------------------------------------------------------------
Passo "Abrindo a tela..."
Start-Process (Join-Path $env:WINDIR "System32\wscript.exe") -ArgumentList "`"$abrir`""

Write-Host ""
Write-Host "  Pronto. Daqui em diante, abra pelo atalho ""Prospector IA""." -ForegroundColor Green
Write-Host ""
Start-Sleep -Seconds 6
