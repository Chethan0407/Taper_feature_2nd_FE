/// Save a file the web UI produced (e.g. the sign-off PDF) into ~/Downloads and open it.
/// The webview can't do <a download> blob saves on its own.
#[tauri::command]
fn save_download(filename: String, data: Vec<u8>) -> Result<String, String> {
  let home = std::env::var("HOME").map_err(|e| e.to_string())?;
  let dir = std::path::Path::new(&home).join("Downloads");
  std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
  let safe: String = filename
    .chars()
    .map(|c| if c.is_ascii_alphanumeric() || "._-".contains(c) { c } else { '_' })
    .collect();
  let safe = if safe.trim_matches('.').is_empty() { "download.pdf".to_string() } else { safe };
  let (stem, ext) = match safe.rfind('.') {
    Some(i) if i > 0 => (safe[..i].to_string(), safe[i..].to_string()),
    _ => (safe.clone(), String::new()),
  };
  let mut path = dir.join(&safe);
  let mut n = 1;
  while path.exists() {
    path = dir.join(format!("{stem} ({n}){ext}"));
    n += 1;
  }
  std::fs::write(&path, data).map_err(|e| e.to_string())?;
  #[cfg(target_os = "macos")]
  let _ = std::process::Command::new("open").arg(&path).spawn();
  #[cfg(target_os = "windows")]
  let _ = std::process::Command::new("cmd").args(["/C", "start", ""]).arg(&path).spawn();
  Ok(path.to_string_lossy().into_owned())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .invoke_handler(tauri::generate_handler![save_download])
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
