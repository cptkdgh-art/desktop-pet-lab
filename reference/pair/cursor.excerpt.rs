// 펫 창을 주 모니터 작업 영역(작업 표시줄 제외)에 맞춘다
fn fit_to_work_area(win: &WebviewWindow) {
    if let Ok(Some(monitor)) = win.primary_monitor() {
        let area = monitor.work_area();
        let _ = win.set_position(PhysicalPosition::new(area.position.x, area.position.y));
        let _ = win.set_size(PhysicalSize::new(area.size.width, area.size.height));
    }
}

// 클릭 통과 중엔 웹뷰가 마우스를 못 받으므로, 커서 위치를 30fps 로 보내 JS 가 캐릭터 위인지 판단하게 한다
fn watch_cursor(win: WebviewWindow) {
    thread::spawn(move || {
        let mut last = (f64::NAN, f64::NAN);
        loop {
            thread::sleep(Duration::from_millis(33));
            let (Ok(cursor), Ok(origin), Ok(scale)) = (win.cursor_position(), win.outer_position(), win.scale_factor()) else {
                continue;
            };
            let pos = ((cursor.x - origin.x as f64) / scale, (cursor.y - origin.y as f64) / scale);
            if pos != last {
                last = pos;
                let _ = win.emit("cursor", pos);
            }
        }
    });
}

#[tauri::command]
fn set_ignore(window: WebviewWindow, ignore: bool) {
    let _ = window.set_ignore_cursor_events(ignore);
}
