// No console window next to the app.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::Manager;

fn main() {
    tauri::Builder::default()
        // Two copies would save over each other. Opening it again shows the one that runs.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_notification::init())
        // Links to other sites open in the browser.
        .plugin(tauri_plugin_opener::init())
        .run(tauri::generate_context!())
        .expect("LifeOS could not start");
}
