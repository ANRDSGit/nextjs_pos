#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::{
  env,
  net::{SocketAddr, TcpStream},
  path::{Path, PathBuf},
  process::{Child, Command, Stdio},
  sync::Mutex,
  time::{Duration, Instant},
};

use tauri::{Manager, RunEvent};

struct ServerState(Mutex<Option<Child>>);

fn npm_command_name() -> &'static str {
  if cfg!(windows) {
    "npm.cmd"
  } else {
    "npm"
  }
}

fn node_command_name() -> &'static str {
  if cfg!(windows) {
    "node.exe"
  } else {
    "node"
  }
}

fn ensure_dir(path: &Path) -> Result<(), String> {
  std::fs::create_dir_all(path).map_err(|e| format!("Failed to create {}: {e}", path.display()))
}

fn copy_dir_recursive(src: &Path, dst: &Path) -> Result<(), String> {
  ensure_dir(dst)?;
  let entries = std::fs::read_dir(src)
    .map_err(|e| format!("Failed to read dir {}: {e}", src.display()))?;

  for entry in entries {
    let entry = entry.map_err(|e| format!("Failed to read entry in {}: {e}", src.display()))?;
    let file_type = entry
      .file_type()
      .map_err(|e| format!("Failed to stat {}: {e}", entry.path().display()))?;
    let from = entry.path();
    let to = dst.join(entry.file_name());

    if file_type.is_dir() {
      copy_dir_recursive(&from, &to)?;
    } else if file_type.is_file() {
      if let Some(parent) = to.parent() {
        ensure_dir(parent)?;
      }
      std::fs::copy(&from, &to)
        .map_err(|e| format!("Failed to copy {} -> {}: {e}", from.display(), to.display()))?;
    }
  }

  Ok(())
}

#[derive(Default, Clone)]
struct RuntimePaths {
  nextapp_dir: Option<PathBuf>,
  node_exe: Option<PathBuf>,
}

fn ensure_runtime_resources(app: &tauri::AppHandle) -> Result<RuntimePaths, String> {
  if cfg!(debug_assertions) {
    return Ok(RuntimePaths::default());
  }

  let runtime_root = app
    .path_resolver()
    .app_data_dir()
    .ok_or_else(|| "Failed to resolve app data dir".to_string())?
    .join("runtime");

  let version = app.package_info().version.to_string();
  let version_marker = runtime_root.join("version.txt");
  if let Ok(existing) = std::fs::read_to_string(&version_marker) {
    if existing.trim() == version {
      let nextapp_dir = runtime_root.join("nextapp");
      let node_exe = runtime_root.join("node").join(node_command_name());
      return Ok(RuntimePaths {
        nextapp_dir: nextapp_dir.exists().then_some(nextapp_dir),
        node_exe: node_exe.exists().then_some(node_exe),
      });
    }
  }

  if runtime_root.exists() {
    std::fs::remove_dir_all(&runtime_root)
      .map_err(|e| format!("Failed to clear runtime dir {}: {e}", runtime_root.display()))?;
  }
  ensure_dir(&runtime_root)?;

  let mut out = RuntimePaths::default();

  if let Some(src_nextapp) = app.path_resolver().resolve_resource("resources/nextapp") {
    let dst_nextapp = runtime_root.join("nextapp");
    copy_dir_recursive(&src_nextapp, &dst_nextapp)?;
    out.nextapp_dir = Some(dst_nextapp);
  }

  if let Some(src_node) = app.path_resolver().resolve_resource("resources/node") {
    let dst_node = runtime_root.join("node");
    copy_dir_recursive(&src_node, &dst_node)?;
    let node_exe = dst_node.join(node_command_name());
    if node_exe.exists() {
      out.node_exe = Some(node_exe);
    }
  }

  std::fs::write(&version_marker, version)
    .map_err(|e| format!("Failed to write version marker {}: {e}", version_marker.display()))?;

  Ok(out)
}

fn parse_port() -> u16 {
  env::var("POS_PORT")
    .ok()
    .and_then(|v| v.parse::<u16>().ok())
    .filter(|p| *p > 0)
    .unwrap_or(3210)
}

fn installed_nextapp_near_exe() -> Option<PathBuf> {
  let exe = std::env::current_exe().ok()?;
  let dir = exe.parent()?;
  let installed = dir.join("nextapp");
  installed.exists().then_some(installed)
}

fn apply_env_file_if_present(next_dir: &Path, cmd: &mut Command) {
  let env_path = next_dir.join(".env");
  if !env_path.exists() {
    return;
  }

  // Load env vars from nextapp/.env (packaged by the installer).
  // We do NOT print values to avoid leaking secrets.
  if let Ok(iter) = dotenvy::from_path_iter(&env_path) {
    for item in iter.flatten() {
      cmd.env(item.0, item.1);
    }
  }
}

fn resolve_next_dir(runtime: &RuntimePaths) -> PathBuf {
  if let Ok(v) = env::var("POS_NEXT_DIR") {
    if !v.trim().is_empty() {
      return PathBuf::from(v);
    }
  }

  if let Some(nextapp) = runtime.nextapp_dir.clone() {
    return nextapp;
  }

  if let Some(nextapp) = installed_nextapp_near_exe() {
    return nextapp;
  }

  // Fallback to repo layout:
  // nextjs_pos/desktop-tauri/src-tauri (this crate)
  // nextjs_pos/ (Next.js app)
  Path::new(env!("CARGO_MANIFEST_DIR")).join("..").join("..").to_path_buf()
}

fn is_port_open(port: u16) -> bool {
  let addr: SocketAddr = format!("127.0.0.1:{port}")
    .parse()
    .expect("valid localhost socket addr");

  TcpStream::connect_timeout(&addr, Duration::from_millis(250)).is_ok()
}

fn wait_for_port(port: u16, timeout: Duration) -> bool {
  let start = Instant::now();
  while start.elapsed() < timeout {
    if is_port_open(port) {
      return true;
    }
    std::thread::sleep(Duration::from_millis(250));
  }
  false
}

fn spawn_next_server(
  next_dir: &Path,
  port: u16,
  _dev: bool,
  node_override: Option<&Path>,
) -> std::io::Result<Child> {
  // Always run the standalone Next.js server.js in production mode.
  let server_js = next_dir.join("server.js");
  if !server_js.exists() {
    return Err(std::io::Error::new(
      std::io::ErrorKind::NotFound,
      format!("Standalone server.js not found in {}", next_dir.display()),
    ));
  }

  // Prefer bundled node.exe next to our exe: <InstallDir>\node\node.exe
  let node_path = node_override
    .map(|p| p.to_path_buf())
    .or_else(|| {
      let exe = std::env::current_exe().ok()?;
      let dir = exe.parent()?;
      let bundled = dir.join("node").join(node_command_name());
      bundled.exists().then_some(bundled)
    })
    .unwrap_or_else(|| PathBuf::from(node_command_name()));

  let mut cmd = Command::new(node_path);
  cmd.current_dir(next_dir)
    .arg(server_js)
    .stdin(Stdio::null())
    .stdout(Stdio::null())
    .stderr(Stdio::null());

  cmd.env("HOSTNAME", "127.0.0.1");
  cmd.env("PORT", port.to_string());
  cmd.env("NODE_ENV", "production");

  apply_env_file_if_present(next_dir, &mut cmd);

  cmd.spawn()
}

fn main() {
  tauri::Builder::default()
    .manage(ServerState(Mutex::new(None)))
    .setup(|app| {
      let port = parse_port();
      let handle = app.handle();

      // Do all heavy work in a background thread so the loading page renders
      // immediately. The event loop must not be blocked; blocking setup prevents
      // the webview from painting at all (black / frozen window).
      std::thread::spawn(move || {
        // 1. Extract bundled runtime resources if needed (may copy hundreds of MB
        //    on first launch — must never happen on the main thread).
        let runtime = match ensure_runtime_resources(&handle) {
          Ok(r) => r,
          Err(e) => {
            eprintln!("[desktop] Failed to ensure runtime resources: {e}");
            RuntimePaths::default()
          }
        };

        let next_dir = resolve_next_dir(&runtime);

        // 2. Spawn the Next.js server (unless something is already on the port).
        if !is_port_open(port) {
          match spawn_next_server(&next_dir, port, false, runtime.node_exe.as_deref()) {
            Ok(child) => {
              *handle.state::<ServerState>().0.lock().expect("lock") = Some(child);
            }
            Err(e) => {
              eprintln!(
                "[desktop] Failed to start Next.js server in {}: {e}",
                next_dir.display()
              );
            }
          }
        }

        // 3. Wait for the server to accept connections, then navigate the webview.
        if wait_for_port(port, Duration::from_secs(120)) {
          let url = format!("http://127.0.0.1:{port}/");
          if let Some(window) = handle.get_window("main") {
            let js = format!(
              "window.location.replace({});",
              serde_json::to_string(&url).unwrap()
            );
            if let Err(e) = window.eval(&js) {
              eprintln!("[desktop] Failed to navigate window: {e}");
            }
          }
        } else {
          eprintln!("[desktop] Timed out waiting for Next.js server on port {port}");
        }
      });

      Ok(())
    })
    .build(tauri::generate_context!())
    .expect("error while running tauri application")
    .run(|app_handle, event| {
      if matches!(event, RunEvent::ExitRequested { .. } | RunEvent::Exit) {
        let child = {
          let state = app_handle.state::<ServerState>();
          let mut guard = state.0.lock().expect("lock");
          guard.take()
        };

        if let Some(mut child) = child {
          let _ = child.kill();
        }
      }
    });
}
