// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    // MCP clients spawn us as `tucano-env mcp-stdio` to drive the vault by
    // conversation. Handle that before booting the Tauri GUI.
    if std::env::args().nth(1).as_deref() == Some("mcp-stdio") {
        tucano_env_lib::run_mcp_stdio();
        return;
    }
    tucano_env_lib::run()
}
