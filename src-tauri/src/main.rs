#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::{thread, time::Duration};
use tauri::{
    menu::{Menu, MenuBuilder},
    tray::TrayIconBuilder,
    Emitter, Manager, State, WebviewWindow, Wry,
};

#[tauri::command]
fn set_ignore(window: WebviewWindow, ignore: bool) -> Result<(), String> {
    window.set_ignore_cursor_events(ignore).map_err(|e| e.to_string())
}

#[tauri::command]
fn show_menu(window: WebviewWindow, menu: State<'_, Menu<Wry>>) -> Result<(), String> {
    window.popup_menu(menu.inner()).map_err(|e| e.to_string())
}

// 창이 클릭을 통과시키는 동안에도 커서를 감지한다. 펫이 정지한 커서
// 아래로 걸어올 수 있으므로 위치가 같아도 다시 검사한다.
fn watch_cursor(pet: WebviewWindow) {
    thread::spawn(move || loop {
        thread::sleep(Duration::from_millis(33));
        let Ok(origin) = pet.inner_position() else { break };
        let (Ok(p), Ok(scale)) = (pet.cursor_position(), pet.scale_factor()) else {
            continue;
        };
        let xy = [(p.x - f64::from(origin.x)) / scale, (p.y - f64::from(origin.y)) / scale];
        let _ = pet.emit("cursor", xy);
    });
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![set_ignore, show_menu])
        .setup(|app| {
            let pet = app.get_webview_window("pet").ok_or("펫 창이 없습니다")?;
            let primary = pet.primary_monitor()?.ok_or("주 모니터를 찾을 수 없습니다")?;
            pet.set_position(primary.work_area().position)?;
            pet.set_size(primary.work_area().size)?;
            pet.set_ignore_cursor_events(true)?;

            let menu = MenuBuilder::new(app)
                .text("together", "둘이 함께")
                .text("icy", "주인공")
                .text("tteru", "친구")
                .separator()
                .text("quit", "종료")
                .build()?;
            TrayIconBuilder::with_id("moka")
                .icon(app.default_window_icon().ok_or("아이콘이 없습니다")?.clone())
                .tooltip("Moka Pet Lab")
                .menu(&menu)
                .build(app)?;
            app.manage(menu);
            pet.show()?;
            watch_cursor(pet);
            Ok(())
        })
        .on_menu_event(|app, event| match event.id().as_ref() {
            "quit" => app.exit(0),
            id @ ("together" | "icy" | "tteru") => {
                let _ = app.emit_to("pet", "mode", id.to_owned());
            }
            _ => {}
        })
        .run(tauri::generate_context!())
        .expect("Moka Pet Lab을 시작하지 못했습니다");
}
