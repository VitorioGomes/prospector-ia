/**
 * "Abrir no Claude" (decisao do dono, 03/12/2026): a pessoa conversa com o Claude sobre o
 * Prospector sem achar pasta e sem terminal. Ela usa o Claude pelo aplicativo ou pelo VS Code.
 *
 *  - Com o aplicativo do Claude: abre o Claude Code ja nesta pasta, pelo link
 *    claude://code/new?folder=... (o app pede para a pessoa confirmar a pasta).
 *  - Sem o app, com o VS Code e a extensao do Claude: abre a pasta no VS Code e, em seguida, a
 *    conversa do Claude nela (vscode://anthropic.claude-code/open abre na janela em foco).
 *
 * O app vem primeiro: e o caminho mais simples para quem e leigo.
 */
import { exec, spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { RAIZ } from "./arquivos.mjs";

/** A pasta do Prospector: a de cima de sistema/, onde estao o CLAUDE.md e o roteiro. */
export const PASTA_DO_PROSPECTOR = path.dirname(RAIZ);
const NO_WINDOWS = process.platform === "win32";
const NO_MAC = process.platform === "darwin";

let visto = { em: 0, onde: null };

/** "app", "vscode" ou null. Confere de novo a cada minuto (a pessoa pode instalar). */
export function ondeAbrir() {
  if (Date.now() - visto.em < 60_000) return visto.onde;
  visto = { em: Date.now(), onde: temApp() ? "app" : codigoDoVsCode() && temExtensao() ? "vscode" : null };
  return visto.onde;
}

function temApp() {
  if (NO_WINDOWS) {
    // O app registra o endereco claude:// no Windows.
    return ["HKCU\\Software\\Classes\\claude", "HKCR\\claude"].some(
      (chave) => spawnSync("reg", ["query", chave], { windowsHide: true }).status === 0,
    );
  }
  if (NO_MAC) return existsSync("/Applications/Claude.app") || existsSync(path.join(os.homedir(), "Applications", "Claude.app"));
  return false;
}

function codigoDoVsCode() {
  const noPath = spawnSync(NO_WINDOWS ? "where" : "which", ["code"], { encoding: "utf8", windowsHide: true });
  // No Windows o "where" lista tambem o "code" sem extensao (script do Git Bash), que nao abre: vale o .cmd.
  const linhas = noPath.status === 0 ? noPath.stdout.split(/\r?\n/).map((l) => l.trim()).filter(Boolean) : [];
  const achado = NO_WINDOWS ? linhas.find((l) => /\.cmd$/i.test(l)) : linhas[0];
  if (achado) return achado;
  const padroes = NO_WINDOWS
    ? [path.join(process.env.LOCALAPPDATA ?? "", "Programs", "Microsoft VS Code", "bin", "code.cmd"), "C:\\Program Files\\Microsoft VS Code\\bin\\code.cmd"]
    : ["/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code", "/usr/bin/code", "/snap/bin/code"];
  return padroes.find((c) => existsSync(c)) ?? null;
}

function temExtensao() {
  const pasta = path.join(os.homedir(), ".vscode", "extensions");
  return existsSync(pasta) && readdirSync(pasta).some((n) => n.startsWith("anthropic.claude-code-"));
}

function abrirEndereco(endereco) {
  exec(NO_WINDOWS ? `start "" "${endereco}"` : NO_MAC ? `open "${endereco}"` : `xdg-open "${endereco}"`, { windowsHide: true });
}

/** Abre o Claude nesta pasta. Devolve o motivo legivel quando nao da, ou null. */
export function abrirNoClaude() {
  visto.em = 0;
  const onde = ondeAbrir();
  if (onde === "app") {
    abrirEndereco(`claude://code/new?folder=${encodeURIComponent(PASTA_DO_PROSPECTOR)}`);
    return null;
  }
  if (onde === "vscode") {
    exec(`"${codigoDoVsCode()}" "${PASTA_DO_PROSPECTOR}"`, { windowsHide: true });
    // A conversa abre na janela em foco: espera a janela da pasta aparecer.
    setTimeout(() => abrirEndereco("vscode://anthropic.claude-code/open"), 4000);
    return null;
  }
  return "Não achei o aplicativo do Claude nem o VS Code com o Claude neste computador.";
}
