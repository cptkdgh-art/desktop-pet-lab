#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::{fs, thread, time::Duration};
use tauri::{
    menu::{Menu, MenuBuilder},
    tray::TrayIconBuilder,
    Emitter, Manager, State, WebviewWindow, Wry,
};

fn smoke() -> bool {
    std::env::args_os().any(|s| s == "--pet-smoke")
}

// A loose PNG beside the executable has no mode choices unless buddy.png exists.
// pet.json may describe either layout, so keep its generated menu available.
fn likely_pair_profile() -> bool {
    let Ok(exe) = std::env::current_exe() else {
        return true;
    };
    let json = exe.with_file_name("pet.json");
    let pet = exe.with_file_name("pet.png");
    json.is_file() || !pet.is_file() || exe.with_file_name("buddy.png").is_file()
}

// Only these three optional files beside the executable are exposed to the webview.
#[tauri::command]
fn local_asset(name: String) -> Result<tauri::ipc::Response, String> {
    let limit = match name.as_str() {
        "pet.png" | "buddy.png" => 16 * 1024 * 1024,
        "pet.json" => 46 * 1024 * 1024,
        _ => return Err("허용되지 않은 파일".into()),
    };
    let file = std::env::current_exe()
        .map_err(|e| e.to_string())?
        .with_file_name(&name);
    let info = match fs::symlink_metadata(&file) {
        Ok(info) => info,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
            return Ok(tauri::ipc::Response::new(Vec::<u8>::new()))
        }
        Err(e) => return Err(e.to_string()),
    };
    if !info.is_file() || info.len() == 0 || info.len() > limit {
        return Err(format!("{name} 파일과 크기를 확인하세요."));
    }
    let data = fs::read(file).map_err(|e| e.to_string())?;
    if name.ends_with(".png") && !data.starts_with(b"\x89PNG\r\n\x1a\n") {
        return Err(format!("{name} 파일이 PNG가 아닙니다."));
    }
    Ok(tauri::ipc::Response::new(data))
}

#[tauri::command]
fn smoke_mode() -> bool {
    smoke()
}

#[tauri::command]
fn smoke_result(app: tauri::AppHandle, ok: bool, source: String) {
    if smoke() {
        let expected = std::env::var("PET_EXPECT").unwrap_or_default();
        app.exit(if ok && (expected.is_empty() || expected == source) {
            0
        } else {
            1
        });
    }
}

#[tauri::command]
fn set_ignore(window: WebviewWindow, ignore: bool) -> Result<(), String> {
    window
        .set_ignore_cursor_events(ignore)
        .map_err(|e| e.to_string())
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
        let Ok(origin) = pet.inner_position() else {
            break;
        };
        let (Ok(p), Ok(scale)) = (pet.cursor_position(), pet.scale_factor()) else {
            continue;
        };
        let xy = [
            (p.x - f64::from(origin.x)) / scale,
            (p.y - f64::from(origin.y)) / scale,
        ];
        if pet.emit("cursor", xy).is_err() {
            break;
        }
    });
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            set_ignore,
            show_menu,
            local_asset,
            smoke_mode,
            smoke_result
        ])
        .setup(|app| {
            let pet = app.get_webview_window("pet").ok_or("펫 창이 없습니다")?;
            let primary = pet
                .primary_monitor()?
                .ok_or("주 모니터를 찾을 수 없습니다")?;
            if smoke() {
                pet.set_position(tauri::PhysicalPosition::new(-30000, -30000))?;
                pet.set_size(tauri::LogicalSize::new(820, 640))?;
                let handle = app.handle().clone();
                thread::spawn(move || {
                    thread::sleep(Duration::from_secs(35));
                    handle.exit(2);
                });
            } else {
                pet.set_position(tauri::PhysicalPosition::new(
                    primary.work_area().position.x,
                    primary.work_area().position.y,
                ))?;
                pet.set_size(tauri::PhysicalSize::new(
                    primary.work_area().size.width,
                    primary.work_area().size.height,
                ))?;
            }
            pet.set_ignore_cursor_events(true)?;

            let builder = MenuBuilder::new(app);
            let builder = if likely_pair_profile() {
                builder
                    .text("together", "둘이 함께")
                    .text("icy", "주인공")
                    .text("tteru", "친구")
                    .separator()
            } else {
                builder
            };
            let menu = builder.text("quit", "종료").build()?;
            if !smoke() {
                if let Some(icon) = app.default_window_icon() {
                    if let Err(error) = TrayIconBuilder::with_id("moka")
                        .icon(icon.clone())
                        .tooltip("Moka Pet Lab")
                        .menu(&menu)
                        .build(app)
                    {
                        eprintln!("트레이 아이콘을 만들지 못했습니다: {error}");
                    }
                } else {
                    eprintln!("트레이 아이콘을 만들지 못했습니다: 기본 아이콘이 없습니다");
                }
            }
            app.manage(menu);
            pet.show()?;
            watch_cursor(pet);
            Ok(())
        })
        .on_menu_event(|app, event| match event.id().as_ref() {
            "quit" => app.exit(0),
            id @ ("together" | "icy" | "tteru") => {
                if let Err(error) = app.emit_to("pet", "mode", id.to_owned()) {
                    eprintln!("모드 변경을 전달하지 못했습니다: {error}");
                }
            }
            _ => {}
        })
        .run(tauri::generate_context!())
        .expect("Moka Pet Lab을 시작하지 못했습니다");
}
