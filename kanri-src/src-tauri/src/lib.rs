// SPDX-FileCopyrightText: 2019-2022, The Tauri Programme in the Commons Conservancy
// SPDX-FileCopyrightText: Copyright (c) 2022-2025 trobonox <hello@trobo.dev>
//
// SPDX-License-Identifier: Apache-2.0
// SPDX-License-Identifier: MIT

#![cfg_attr(
    all(not(debug_assertions), target_os = "windows"),
    windows_subsystem = "windows"
)]

mod card_files;
mod agent_requests;
mod git_history;
mod map_routes;
mod map_weather;
mod offline_maps;
mod voice_input;
mod google_calendar;
mod mcp_connector;
mod providers;
mod planner_attachments;
mod planner_images;
mod planner_spreadsheets;
mod trello;
mod trello_callback;

use tauri::Manager;
use tauri_plugin_autostart::MacosLauncher;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[cfg(target_os = "linux")]
    {
        if std::path::Path::new("/dev/dri").exists()
            && std::env::var("WAYLAND_DISPLAY").is_err()
            && std::env::var("XDG_SESSION_TYPE").unwrap_or_default() == "x11"
        {
            std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
        }
        std::env::set_var("WEBKIT_DISABLE_COMPOSITING_MODE", "1");
    }

    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            card_files::pick_card_attachment,
            card_files::open_card_attachment,
            card_files::open_card_link,
            card_files::card_deadline_notice,
            card_files::read_agent_replies,
            card_files::read_agent_card_jobs,
            agent_requests::run_agent_mention,
            agent_requests::plan_board,
            planner_attachments::pick_planner_sources,
            planner_images::remove_planner_images,
            git_history::pick_git_repository,
            git_history::read_git_history,
            git_history::read_git_commit,
            map_routes::calculate_map_route,
            map_weather::map_weather,
            offline_maps::read_offline_map_resource,
            offline_maps::download_offline_map_resources,
            offline_maps::offline_greece_available,
            voice_input::voice_input_status,
            voice_input::start_voice_input,
            voice_input::finish_voice_input,
            google_calendar::calendar_feed,
            google_calendar::disconnect_calendar_feed,
            trello::trello_connections,
            trello::trello_save_connection,
            trello::trello_browser_connect,
            trello::trello_request,
            trello::trello_open_attachment,
            trello::trello_attachment_preview,
            trello::local_attachment_preview,
            providers::provider_key,
            providers::test_provider,
            mcp_connector::mcp_connector_info,
        ])
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_log::Builder::new().build())
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_store::Builder::default().build())
        .plugin(tauri_plugin_persisted_scope::init())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            None,
        ))
        .setup(|app| {
            #[cfg(desktop)]
            let _ = app.handle().plugin(tauri_plugin_single_instance::init(|app, _args,_cwd| {
                let _ = app.get_webview_window("main")
                       .expect("no main window")
                       .set_focus();
            }));
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
