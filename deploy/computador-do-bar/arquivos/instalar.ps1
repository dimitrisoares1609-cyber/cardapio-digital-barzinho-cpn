# Instalador do painel de pedidos do Barzinho CPN no computador do bar (Windows 10/11).
#
# O que ele faz:
#   1. Ajuda a escolher a impressora térmica como impressora padrão.
#   2. Cria o atalho "Painel Bar CPN" na Área de Trabalho e na inicialização do Windows.
#      O atalho abre o painel numa janela própria do Chrome (ou Edge) que imprime direto,
#      sem abrir a janela de impressão, e toca o som dos pedidos sem precisar clicar antes.
#   3. Impede o computador de dormir quando está na tomada (senão os pedidos param de chegar).
#   4. Abre o painel.
#
# O sistema continua rodando no servidor (barcpn.tech). Nada do sistema é instalado aqui.

$ErrorActionPreference = 'Stop'
$Host.UI.RawUI.WindowTitle = 'Instalar painel do bar - Barzinho CPN'

$url    = 'https://barcpn.tech/admin?computador=bar'
$perfil = Join-Path $env:LOCALAPPDATA 'BarCPN-Painel'
$nome   = 'Painel Bar CPN'

function Titulo($texto) { Write-Host ''; Write-Host "== $texto ==" -ForegroundColor Yellow }
function Ok($texto)     { Write-Host "  OK  $texto" -ForegroundColor Green }
function Aviso($texto)  { Write-Host "  !!  $texto" -ForegroundColor Red }

Write-Host ''
Write-Host '  BARZINHO CPN - painel de pedidos no computador do bar' -ForegroundColor Cyan
Write-Host '  ------------------------------------------------------'

# ---------- 1. Navegador ----------
Titulo 'Navegador'
$candidatos = @(
  (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'),
  (Join-Path ${env:ProgramFiles(x86)} 'Google\Chrome\Application\chrome.exe'),
  (Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe'),
  (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'),
  (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe')
)
$navegador = $candidatos | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if (-not $navegador) {
  Aviso 'Nao achei o Google Chrome nem o Microsoft Edge neste computador.'
  Aviso 'Instale o Google Chrome (google.com/chrome) e rode este instalador de novo.'
  exit 1
}
Ok "Usando $navegador"

# ---------- 2. Impressora padrão ----------
Titulo 'Impressora de pedidos'
try {
  # O Windows 10/11 troca a impressora padrao sozinho se esta opcao estiver ligada: desliga
  Set-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows NT\CurrentVersion\Windows' -Name 'LegacyDefaultPrinterMode' -Value 1 -Type DWord
} catch { }

$impressoras = @(Get-CimInstance Win32_Printer | Sort-Object -Property Default -Descending)
if ($impressoras.Count -eq 0) {
  Aviso 'Nenhuma impressora instalada. Instale o driver da impressora termica e rode este instalador de novo.'
} else {
  $i = 1
  foreach ($p in $impressoras) {
    $marca = if ($p.Default) { '  <- padrao agora' } else { '' }
    Write-Host ("  {0}. {1}{2}" -f $i, $p.Name, $marca)
    $i++
  }
  Write-Host ''
  $escolha = Read-Host '  Digite o numero da impressora TERMICA dos pedidos (ou so Enter para manter a padrao)'
  if ($escolha -match '^\d+$' -and [int]$escolha -ge 1 -and [int]$escolha -le $impressoras.Count) {
    $alvo = $impressoras[[int]$escolha - 1].Name
    (New-Object -ComObject WScript.Network).SetDefaultPrinter($alvo)
    Ok "Impressora padrao: $alvo"
  } else {
    $padrao = ($impressoras | Where-Object Default | Select-Object -First 1).Name
    if ($padrao -match 'PDF|XPS|OneNote|Fax') {
      Aviso "A impressora padrao e '$padrao', que nao imprime cupom. Rode de novo e escolha a termica."
    } else {
      Ok "Mantida a impressora padrao: $padrao"
    }
  }
}

# ---------- 3. Atalhos ----------
Titulo 'Atalho do painel'
New-Item -ItemType Directory -Force -Path $perfil | Out-Null
$icone = Join-Path $perfil 'painel-bar-cpn.ico'
Copy-Item -Force (Join-Path $PSScriptRoot 'painel-bar-cpn.ico') $icone

$argumentos = @(
  "--user-data-dir=`"$perfil`"",                 # perfil separado: nao mexe no Chrome do dia a dia
  '--kiosk-printing',                             # imprime direto na impressora padrao, sem janela
  '--autoplay-policy=no-user-gesture-required',   # som de pedido novo sem precisar clicar antes
  '--disable-background-timer-throttling',        # continua recebendo pedido com a janela atras de outra
  '--disable-renderer-backgrounding',
  '--disable-features=CalculateNativeWinOcclusion',
  '--no-first-run',
  '--no-default-browser-check',
  '--start-maximized',
  "--app=$url"
) -join ' '

$shell = New-Object -ComObject WScript.Shell
$pastas = @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Startup'))
foreach ($pasta in $pastas) {
  $atalho = $shell.CreateShortcut((Join-Path $pasta "$nome.lnk"))
  $atalho.TargetPath = $navegador
  $atalho.Arguments = $argumentos
  $atalho.WorkingDirectory = Split-Path $navegador
  $atalho.IconLocation = $icone
  $atalho.Description = 'Painel de pedidos do Barzinho CPN (imprime os pedidos sozinho)'
  $atalho.Save()
}
Ok "Atalho '$nome' criado na Area de Trabalho"
Ok 'O painel abre sozinho quando o computador liga'

# ---------- 4. Energia ----------
Titulo 'Energia'
try {
  powercfg /change standby-timeout-ac 0 | Out-Null
  powercfg /change hibernate-timeout-ac 0 | Out-Null
  Ok 'Computador nao dorme mais quando esta na tomada (a tela pode apagar, isso nao atrapalha)'
} catch {
  Aviso 'Nao consegui mudar a energia. Em Configuracoes > Energia, coloque "Suspender" como "Nunca".'
}

# ---------- 5. Abrir ----------
Titulo 'Pronto'
Write-Host '  Agora o painel vai abrir. Entre com o e-mail e a senha do painel,'
Write-Host '  deixe marcado "Manter conectado neste computador" e toque no icone'
Write-Host '  da impressora (no alto) > "Imprimir teste".'
Write-Host ''
# Fecha uma janela antiga do painel (se houver) para as opcoes novas valerem
Get-CimInstance Win32_Process -Filter "Name='chrome.exe' OR Name='msedge.exe'" |
  Where-Object { $_.CommandLine -like "*BarCPN-Painel*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Start-Sleep -Seconds 1
Start-Process -FilePath $navegador -ArgumentList $argumentos
