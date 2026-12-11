# Monitor de Cotas (Quota Monitor)

Plugin de interface (Sidecar UI) para o **Antigravity 2.0** que adiciona a aba fixa **Cotas** no painel lateral direito (*Auxiliary Pane*) em todas as suas conversas.

## Funcionalidades
- **Detecção Dinâmica de Modelos e Pools:** Lê diretamente a lista ativa retornada pelo servidor (`GetCascadeModelConfigData` e `GetUserStatus`) — inclui automaticamente novos modelos (como **Gemini 4 Carbon**, **Argon**, **Hydrogen**, **Orchestrator**, **Gemini 3.8 Flash**) e remove automaticamente modelos encerrados pela plataforma (como os de terceiros ao expirarem).
- **Agrupamento Real por Cota Compartilhada:** Modelos que dividem a mesma cota e o mesmo horário de renovação aparecem agrupados em um único card, e se dividem automaticamente em cards separados caso passem a ter ciclos distintos.
- **Avisos do Plano & Cronômetro Ao Vivo:** Exibe alertas quando algum grupo tem aviso de encerramento (`Notice`) e mostra o tempo restante até a próxima renovação a cada segundo, sem gastar tokens.

## Instalação

**Pré-requisito:** ter o [Node.js](https://nodejs.org/) instalado.

### Windows (PowerShell)
```powershell
git clone https://github.com/paulognog/quota-monitor.git "$env:USERPROFILE\.gemini\config\plugins\quota-monitor"
```

### macOS / Linux
```bash
git clone https://github.com/paulognog/quota-monitor.git ~/.gemini/config/plugins/quota-monitor
```

Depois de clonar, o Antigravity detecta o plugin automaticamente (caso não apareça na hora, reinicie o aplicativo).
