import { create } from "zustand";
import type { Language } from "./types";

type Dict = Record<string, string>;

const en: Dict = {
  // TopBar
  "top.import": "Import from folder",
  "top.settings": "Settings",
  // StartScreen
  "start.tagline":
    "A local vault for all your environment variables. Organize them by project and environment, then sync to .env, user-secrets and .envrc.",
  "start.newProject": "New project",
  "start.import": "Import from a folder",
  "start.scanning": "Scanning…",
  "start.syncsTo": "Syncs to",
  "start.card.dotenv": "Node / Vite / Next / Python",
  "start.card.dotnet": "from your .csproj",
  "start.card.direnv": ".envrc per folder",
  "start.mcpHint": "Or drive it all from an AI assistant — set up MCP in Settings.",
  // Prompts
  "prompt.newProject.title": "New project",
  "prompt.newProject.label": "Project name",
  "prompt.newEnv.title": "New environment",
  "prompt.newEnv.label": "Environment name",
  "prompt.create": "Create",
  "prompt.rename": "Rename",
  // Sidebar
  "side.projects": "Projects",
  "side.newProject": "New project",
  "side.newEnv": "New environment",
  "side.import": "Import from folder",
  "side.rename": "Rename",
  "side.delete": "Delete",
  // Workspace
  "ws.variables": "Variables",
  "ws.targets": "Targets",
  "ws.add": "Add",
  "ws.addVariable": "Add variable",
  "ws.noVars": "No variables yet — click to add one",
  "ws.copyDotenv": "Copy as .env",
  "ws.copied": "Copied",
  "ws.bindTarget": "Bind target",
  "ws.chooseFile": "Choose a file…",
  "ws.scanFolder": "Scan project folder…",
  "ws.detected": "Detected",
  "ws.noTargets":
    "No targets bound. Bind a .env, .csproj (user-secrets) or .envrc to sync this environment out.",
  "ws.selectEnv": "Select an environment from the sidebar.",
  "ws.deleteEnv": "Delete environment",
  "ws.sync": "Sync →",
  "ws.pull": "← Pull",
  "ws.reveal": "Reveal",
  "ws.unbind": "Unbind",
  "ws.secret": "Secret (masked)",
  "ws.plain": "Plain value",
  "ws.inSync": "In sync",
  "ws.outOfSync": "out of sync",
  "ws.missing": "missing",
  // Import dialog
  "imp.title": "Import from folder",
  "imp.projectName": "Project name",
  "imp.detected": "Detected sources",
  "imp.pull": "Pull current values from the selected files into the vault",
  "imp.cancel": "Cancel",
  "imp.create": "Create project",
  "imp.empty": "No env sources found in this folder.",
  // Status bar
  "status.vault": "env vault",
  "status.projects": "Projects",
  "status.environments": "Environments",
  "status.vars": "vars",
  "status.targets": "targets",
  "status.saving": "saving…",
  "status.saved": "saved",
  // Settings — shell
  "set.title": "Settings",
  "set.group.general": "General",
  "set.group.integrations": "Integrations",
  "set.group.about": "About",
  "set.appearance": "Appearance",
  "set.mcp": "MCP",
  "set.updates": "Updates",
  "set.about": "About & updates",
  // Settings — appearance
  "set.theme": "Theme",
  "set.themeLight": "Light",
  "set.themeDark": "Dark",
  "set.themeSystem": "System",
  "set.language": "Language",
  "set.startup": "Reopen last environment on launch",
  "set.startupHint": "When enabled, the app reselects whatever you had open last.",
  // Settings — MCP
  "set.mcp.title": "Connect to your AI",
  "set.mcp.hint":
    "Register tucano-env's built-in MCP server so an assistant can create, edit and sync your whole vault by chatting. Restart the client after toggling.",
  "set.mcp.installed": "installed",
  "set.mcp.refresh": "Refresh",
  "set.mcp.empty": "No supported MCP clients found.",
  // Settings — updates
  "set.updates.title": "Updates",
  "set.currentVersion": "Current version",
  "set.checkUpdates": "View releases on GitHub",
  "set.updates.hint": "Releases are published on GitHub. Check there for new versions.",
  "set.updateStatus": "Status",
  "set.upToDate": "You're up to date",
  // Settings — about
  "set.about.desc": "A local environment-variable vault — sync to .env, .NET user-secrets and direnv.",
  "set.license": "License",
  "set.repo": "GitHub repository",
};

const pt: Dict = {
  // TopBar
  "top.import": "Importar de pasta",
  "top.settings": "Configurações",
  // StartScreen
  "start.tagline":
    "Um cofre local para todas as suas variáveis de ambiente. Organize por projeto e ambiente e sincronize para .env, user-secrets e .envrc.",
  "start.newProject": "Novo projeto",
  "start.import": "Importar de uma pasta",
  "start.scanning": "Escaneando…",
  "start.syncsTo": "Sincroniza com",
  "start.card.dotenv": "Node / Vite / Next / Python",
  "start.card.dotnet": "do seu .csproj",
  "start.card.direnv": ".envrc por pasta",
  "start.mcpHint": "Ou faça tudo por um assistente de IA — configure o MCP nas Configurações.",
  // Prompts
  "prompt.newProject.title": "Novo projeto",
  "prompt.newProject.label": "Nome do projeto",
  "prompt.newEnv.title": "Novo ambiente",
  "prompt.newEnv.label": "Nome do ambiente",
  "prompt.create": "Criar",
  "prompt.rename": "Renomear",
  // Sidebar
  "side.projects": "Projetos",
  "side.newProject": "Novo projeto",
  "side.newEnv": "Novo ambiente",
  "side.import": "Importar de pasta",
  "side.rename": "Renomear",
  "side.delete": "Excluir",
  // Workspace
  "ws.variables": "Variáveis",
  "ws.targets": "Destinos",
  "ws.add": "Adicionar",
  "ws.addVariable": "Adicionar variável",
  "ws.noVars": "Nenhuma variável ainda — clique para adicionar",
  "ws.copyDotenv": "Copiar como .env",
  "ws.copied": "Copiado",
  "ws.bindTarget": "Vincular destino",
  "ws.chooseFile": "Escolher um arquivo…",
  "ws.scanFolder": "Escanear pasta do projeto…",
  "ws.detected": "Detectados",
  "ws.noTargets":
    "Nenhum destino vinculado. Vincule um .env, .csproj (user-secrets) ou .envrc para sincronizar este ambiente.",
  "ws.selectEnv": "Selecione um ambiente na barra lateral.",
  "ws.deleteEnv": "Excluir ambiente",
  "ws.sync": "Sincronizar →",
  "ws.pull": "← Puxar",
  "ws.reveal": "Revelar",
  "ws.unbind": "Desvincular",
  "ws.secret": "Secreto (oculto)",
  "ws.plain": "Valor visível",
  "ws.inSync": "Sincronizado",
  "ws.outOfSync": "fora de sincronia",
  "ws.missing": "ausente",
  // Import dialog
  "imp.title": "Importar de pasta",
  "imp.projectName": "Nome do projeto",
  "imp.detected": "Fontes detectadas",
  "imp.pull": "Puxar os valores atuais dos arquivos selecionados para o cofre",
  "imp.cancel": "Cancelar",
  "imp.create": "Criar projeto",
  "imp.empty": "Nenhuma fonte de ambiente encontrada nesta pasta.",
  // Status bar
  "status.vault": "cofre de ambiente",
  "status.projects": "Projetos",
  "status.environments": "Ambientes",
  "status.vars": "variáveis",
  "status.targets": "destinos",
  "status.saving": "salvando…",
  "status.saved": "salvo",
  // Settings — shell
  "set.title": "Configurações",
  "set.group.general": "Geral",
  "set.group.integrations": "Integrações",
  "set.group.about": "Sobre",
  "set.appearance": "Aparência",
  "set.mcp": "MCP",
  "set.updates": "Atualizações",
  "set.about": "Sobre e atualizações",
  // Settings — appearance
  "set.theme": "Tema",
  "set.themeLight": "Claro",
  "set.themeDark": "Escuro",
  "set.themeSystem": "Sistema",
  "set.language": "Idioma",
  "set.startup": "Reabrir o último ambiente ao iniciar",
  "set.startupHint": "Quando ativado, o app reabre o que você tinha aberto por último.",
  // Settings — MCP
  "set.mcp.title": "Conecte sua IA",
  "set.mcp.hint":
    "Registre o servidor MCP embutido do tucano-env para que um assistente crie, edite e sincronize todo o cofre conversando. Reinicie o cliente após alternar.",
  "set.mcp.installed": "instalado",
  "set.mcp.refresh": "Atualizar",
  "set.mcp.empty": "Nenhum cliente MCP compatível encontrado.",
  // Settings — updates
  "set.updates.title": "Atualizações",
  "set.currentVersion": "Versão atual",
  "set.checkUpdates": "Ver releases no GitHub",
  "set.updates.hint": "As versões são publicadas no GitHub. Verifique lá por novidades.",
  "set.updateStatus": "Status",
  "set.upToDate": "Você está atualizado",
  // Settings — about
  "set.about.desc":
    "Um cofre local de variáveis de ambiente — sincroniza para .env, .NET user-secrets e direnv.",
  "set.license": "Licença",
  "set.repo": "Repositório no GitHub",
};

const es: Dict = {
  // TopBar
  "top.import": "Importar de carpeta",
  "top.settings": "Configuración",
  // StartScreen
  "start.tagline":
    "Una bóveda local para todas tus variables de entorno. Organízalas por proyecto y entorno, y sincroniza con .env, user-secrets y .envrc.",
  "start.newProject": "Nuevo proyecto",
  "start.import": "Importar de una carpeta",
  "start.scanning": "Escaneando…",
  "start.syncsTo": "Sincroniza con",
  "start.card.dotenv": "Node / Vite / Next / Python",
  "start.card.dotnet": "desde tu .csproj",
  "start.card.direnv": ".envrc por carpeta",
  "start.mcpHint": "O hazlo todo desde un asistente de IA — configura MCP en Ajustes.",
  // Prompts
  "prompt.newProject.title": "Nuevo proyecto",
  "prompt.newProject.label": "Nombre del proyecto",
  "prompt.newEnv.title": "Nuevo entorno",
  "prompt.newEnv.label": "Nombre del entorno",
  "prompt.create": "Crear",
  "prompt.rename": "Renombrar",
  // Sidebar
  "side.projects": "Proyectos",
  "side.newProject": "Nuevo proyecto",
  "side.newEnv": "Nuevo entorno",
  "side.import": "Importar de carpeta",
  "side.rename": "Renombrar",
  "side.delete": "Eliminar",
  // Workspace
  "ws.variables": "Variables",
  "ws.targets": "Destinos",
  "ws.add": "Añadir",
  "ws.addVariable": "Añadir variable",
  "ws.noVars": "Aún no hay variables — haz clic para añadir una",
  "ws.copyDotenv": "Copiar como .env",
  "ws.copied": "Copiado",
  "ws.bindTarget": "Vincular destino",
  "ws.chooseFile": "Elegir un archivo…",
  "ws.scanFolder": "Escanear carpeta del proyecto…",
  "ws.detected": "Detectados",
  "ws.noTargets":
    "Ningún destino vinculado. Vincula un .env, .csproj (user-secrets) o .envrc para sincronizar este entorno.",
  "ws.selectEnv": "Selecciona un entorno en la barra lateral.",
  "ws.deleteEnv": "Eliminar entorno",
  "ws.sync": "Sincronizar →",
  "ws.pull": "← Traer",
  "ws.reveal": "Mostrar en Finder",
  "ws.unbind": "Desvincular",
  "ws.secret": "Secreto (oculto)",
  "ws.plain": "Valor visible",
  "ws.inSync": "Sincronizado",
  "ws.outOfSync": "desincronizado",
  "ws.missing": "ausente",
  // Import dialog
  "imp.title": "Importar de carpeta",
  "imp.projectName": "Nombre del proyecto",
  "imp.detected": "Fuentes detectadas",
  "imp.pull": "Traer los valores actuales de los archivos seleccionados a la bóveda",
  "imp.cancel": "Cancelar",
  "imp.create": "Crear proyecto",
  "imp.empty": "No se encontraron fuentes de entorno en esta carpeta.",
  // Status bar
  "status.vault": "bóveda de entornos",
  "status.projects": "Proyectos",
  "status.environments": "Entornos",
  "status.vars": "variables",
  "status.targets": "destinos",
  "status.saving": "guardando…",
  "status.saved": "guardado",
  // Settings — shell
  "set.title": "Configuración",
  "set.group.general": "General",
  "set.group.integrations": "Integraciones",
  "set.group.about": "Acerca de",
  "set.appearance": "Apariencia",
  "set.mcp": "MCP",
  "set.updates": "Actualizaciones",
  "set.about": "Acerca de y actualizaciones",
  // Settings — appearance
  "set.theme": "Tema",
  "set.themeLight": "Claro",
  "set.themeDark": "Oscuro",
  "set.themeSystem": "Sistema",
  "set.language": "Idioma",
  "set.startup": "Reabrir el último entorno al iniciar",
  "set.startupHint": "Cuando está activado, la app reabre lo que tenías abierto.",
  // Settings — MCP
  "set.mcp.title": "Conecta tu IA",
  "set.mcp.hint":
    "Registra el servidor MCP integrado de tucano-env para que un asistente cree, edite y sincronice toda la bóveda conversando. Reinicia el cliente tras alternar.",
  "set.mcp.installed": "instalado",
  "set.mcp.refresh": "Actualizar",
  "set.mcp.empty": "No se encontraron clientes MCP compatibles.",
  // Settings — updates
  "set.updates.title": "Actualizaciones",
  "set.currentVersion": "Versión actual",
  "set.checkUpdates": "Ver releases en GitHub",
  "set.updates.hint": "Las versiones se publican en GitHub. Búscalas allí.",
  "set.updateStatus": "Estado",
  "set.upToDate": "Estás al día",
  // Settings — about
  "set.about.desc":
    "Una bóveda local de variables de entorno — sincroniza con .env, .NET user-secrets y direnv.",
  "set.license": "Licencia",
  "set.repo": "Repositorio en GitHub",
};

const DICTS: Record<Language, Dict> = { en, pt, es };

type I18nState = {
  lang: Language;
  setLang: (l: Language) => void;
};

export const useI18n = create<I18nState>((set) => ({
  lang: "en",
  setLang: (lang) => set({ lang }),
}));

/** Imperative translate (outside React). */
export const translate = (key: string): string => {
  const lang = useI18n.getState().lang;
  return DICTS[lang]?.[key] ?? en[key] ?? key;
};

/** Hook returning a `t()` bound to the current language (re-renders on change). */
export const useT = () => {
  const lang = useI18n((s) => s.lang);
  return (key: string): string => DICTS[lang]?.[key] ?? en[key] ?? key;
};
