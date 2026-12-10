use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

use crate::engine::StudioError;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SavedQuery {
    pub id: String,
    pub name: String,
    pub language: String, // "sql" | "cypher"
    pub text: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WorkspaceProfile {
    pub id: String,
    pub name: String,
    pub path: String,
    pub durability: String,
    pub last_opened_epoch_ms: u64,
    #[serde(default)]
    pub saved_queries: Vec<SavedQuery>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DirEntryInfo {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub size_bytes: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DirectoryListing {
    pub path: String,
    pub exists: bool,
    pub total_size_bytes: u64,
    pub file_count: usize,
    pub entries: Vec<DirEntryInfo>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FileIoResult {
    pub path: String,
    pub bytes_written: usize,
    pub rows_affected: usize,
}

#[cfg(not(target_arch = "wasm32"))]
fn workspaces_file_path() -> PathBuf {
    let base = nsh_core::data_dir()
        .or_else(|| std::env::var_os("HOME").map(|h| PathBuf::from(h).join(".hawdb-studio")))
        .or_else(|| std::env::var_os("USERPROFILE").map(|h| PathBuf::from(h).join(".hawdb-studio")))
        .unwrap_or_else(|| std::env::temp_dir().join("hawdb-studio"));
    let _ = std::fs::create_dir_all(&base);
    base.join("workspaces.json")
}

#[cfg(not(target_arch = "wasm32"))]
pub fn load_workspaces() -> Vec<WorkspaceProfile> {
    let path = workspaces_file_path();
    let Ok(text) = std::fs::read_to_string(&path) else {
        return Vec::new();
    };
    serde_json::from_str(&text).unwrap_or_default()
}

#[cfg(target_arch = "wasm32")]
pub fn load_workspaces() -> Vec<WorkspaceProfile> {
    Vec::new()
}

#[cfg(not(target_arch = "wasm32"))]
pub fn save_workspace(profile: WorkspaceProfile) -> Result<Vec<WorkspaceProfile>, StudioError> {
    let mut list = load_workspaces();
    if let Some(existing) = list.iter_mut().find(|w| w.id == profile.id || w.path == profile.path) {
        *existing = profile;
    } else {
        list.insert(0, profile);
    }
    let path = workspaces_file_path();
    let json = serde_json::to_string_pretty(&list)
        .map_err(|e| StudioError::Engine(format!("Failed to serialize workspaces: {e}")))?;
    std::fs::write(&path, json)
        .map_err(|e| StudioError::Engine(format!("Failed to write {}: {e}", path.display())))?;
    Ok(list)
}

#[cfg(target_arch = "wasm32")]
pub fn save_workspace(profile: WorkspaceProfile) -> Result<Vec<WorkspaceProfile>, StudioError> {
    Ok(vec![profile])
}

#[cfg(not(target_arch = "wasm32"))]
pub fn delete_workspace(id: &str) -> Result<Vec<WorkspaceProfile>, StudioError> {
    let mut list = load_workspaces();
    list.retain(|w| w.id != id);
    let path = workspaces_file_path();
    let json = serde_json::to_string_pretty(&list)
        .map_err(|e| StudioError::Engine(format!("Failed to serialize workspaces: {e}")))?;
    std::fs::write(&path, json)
        .map_err(|e| StudioError::Engine(format!("Failed to write {}: {e}", path.display())))?;
    Ok(list)
}

#[cfg(target_arch = "wasm32")]
pub fn delete_workspace(_id: &str) -> Result<Vec<WorkspaceProfile>, StudioError> {
    Ok(Vec::new())
}

#[cfg(not(target_arch = "wasm32"))]
pub fn list_directory(dir_path: &str) -> Result<DirectoryListing, StudioError> {
    let trimmed = dir_path.trim();
    if trimmed.is_empty() || trimmed == ":memory:" {
        return Ok(DirectoryListing {
            path: ":memory:".into(),
            exists: false,
            total_size_bytes: 0,
            file_count: 0,
            entries: vec![],
        });
    }

    let p = Path::new(trimmed);
    if !p.exists() {
        return Ok(DirectoryListing {
            path: trimmed.to_string(),
            exists: false,
            total_size_bytes: 0,
            file_count: 0,
            entries: vec![],
        });
    }

    let mut entries = Vec::new();
    let mut total_size: u64 = 0;
    let mut file_count: usize = 0;

    let rd = std::fs::read_dir(p)
        .map_err(|e| StudioError::Engine(format!("Failed to read directory {}: {e}", p.display())))?;
    for item in rd.flatten() {
        let ep = item.path();
        let meta = item.metadata().ok();
        let is_dir = meta.as_ref().map(|m| m.is_dir()).unwrap_or(false);
        let size_bytes = if is_dir {
            dir_size_recursive(&ep)
        } else {
            file_count += 1;
            meta.as_ref().map(|m| m.len()).unwrap_or(0)
        };
        total_size += size_bytes;
        entries.push(DirEntryInfo {
            name: item.file_name().to_string_lossy().to_string(),
            path: ep.to_string_lossy().to_string(),
            is_dir,
            size_bytes,
        });
    }

    entries.sort_by(|a, b| b.is_dir.cmp(&a.is_dir).then_with(|| a.name.cmp(&b.name)));

    Ok(DirectoryListing {
        path: p.to_string_lossy().to_string(),
        exists: true,
        total_size_bytes: total_size,
        file_count,
        entries,
    })
}

#[cfg(target_arch = "wasm32")]
pub fn list_directory(dir_path: &str) -> Result<DirectoryListing, StudioError> {
    Ok(DirectoryListing {
        path: dir_path.to_string(),
        exists: false,
        total_size_bytes: 0,
        file_count: 0,
        entries: vec![],
    })
}

#[cfg(not(target_arch = "wasm32"))]
fn dir_size_recursive(path: &Path) -> u64 {
    let mut total = 0;
    if let Ok(rd) = std::fs::read_dir(path) {
        for entry in rd.flatten() {
            if let Ok(meta) = entry.metadata() {
                if meta.is_dir() {
                    total += dir_size_recursive(&entry.path());
                } else {
                    total += meta.len();
                }
            }
        }
    }
    total
}

#[cfg(not(target_arch = "wasm32"))]
pub fn create_database_dir(parent_dir: &str, name: &str) -> Result<String, StudioError> {
    let safe_name: String = name
        .trim()
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '-' | '.'))
        .collect();
    if safe_name.is_empty() {
        return Err(StudioError::InvalidInput("Database folder name is empty".into()));
    }
    let base = if parent_dir.trim().is_empty() {
        default_databases_dir()
    } else {
        PathBuf::from(parent_dir.trim())
    };
    let target = base.join(safe_name);
    std::fs::create_dir_all(&target)
        .map_err(|e| StudioError::Engine(format!("Failed to create {}: {e}", target.display())))?;
    Ok(target.to_string_lossy().to_string())
}

#[cfg(target_arch = "wasm32")]
pub fn create_database_dir(_parent_dir: &str, name: &str) -> Result<String, StudioError> {
    Ok(format!("./{name}"))
}

#[cfg(not(target_arch = "wasm32"))]
pub fn default_databases_dir() -> PathBuf {
    let base = nsh_core::data_dir()
        .or_else(|| std::env::var_os("HOME").map(|h| PathBuf::from(h).join("HawDBStudio")))
        .or_else(|| std::env::var_os("USERPROFILE").map(|h| PathBuf::from(h).join("HawDBStudio")))
        .unwrap_or_else(|| std::env::temp_dir().join("HawDBStudio"));
    let dbs = base.join("databases");
    let _ = std::fs::create_dir_all(&dbs);
    dbs
}

/// Native OS directory picker (macOS Finder / Windows Explorer / Linux GTK or KDE).
/// Returns `Ok(Some(path))` when chosen, `Ok(None)` when cancelled.
#[cfg(target_os = "macos")]
pub fn pick_directory(prompt: &str) -> Result<Option<String>, StudioError> {
    let safe_prompt = prompt.replace('"', "'");
    let script = format!(
        "POSIX path of (choose folder with prompt \"{safe_prompt}\")"
    );
    let output = std::process::Command::new("osascript")
        .arg("-e")
        .arg(&script)
        .output()
        .map_err(|e| StudioError::Engine(format!("Failed to launch macOS folder picker: {e}")))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        if stderr.contains("-128") || stderr.to_lowercase().contains("cancel") {
            return Ok(None);
        }
        return Err(StudioError::Engine(stderr.trim().to_string()));
    }

    let picked = String::from_utf8_lossy(&output.stdout)
        .trim()
        .trim_end_matches('/')
        .to_string();
    if picked.is_empty() {
        Ok(None)
    } else {
        Ok(Some(picked))
    }
}

#[cfg(target_os = "windows")]
pub fn pick_directory(prompt: &str) -> Result<Option<String>, StudioError> {
    let safe_prompt = prompt.replace('\'', "");
    let script = format!(
        "Add-Type -AssemblyName System.Windows.Forms; \
         $d = New-Object System.Windows.Forms.FolderBrowserDialog; \
         $d.Description = '{safe_prompt}'; \
         $d.ShowNewFolderButton = $true; \
         if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {{ Write-Output $d.SelectedPath }}"
    );
    let output = std::process::Command::new("powershell")
        .args(["-NoProfile", "-STA", "-Command", &script])
        .output()
        .map_err(|e| StudioError::Engine(format!("Failed to launch Windows folder picker: {e}")))?;
    let picked = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if picked.is_empty() {
        Ok(None)
    } else {
        Ok(Some(picked))
    }
}

#[cfg(target_os = "linux")]
pub fn pick_directory(prompt: &str) -> Result<Option<String>, StudioError> {
    if let Ok(output) = std::process::Command::new("zenity")
        .args(["--file-selection", "--directory", "--title", prompt])
        .output()
    {
        if output.status.success() {
            let picked = String::from_utf8_lossy(&output.stdout).trim().to_string();
            return Ok(if picked.is_empty() { None } else { Some(picked) });
        }
        return Ok(None);
    }
    if let Ok(output) = std::process::Command::new("kdialog")
        .args(["--getexistingdirectory", ".", "--title", prompt])
        .output()
    {
        if output.status.success() {
            let picked = String::from_utf8_lossy(&output.stdout).trim().to_string();
            return Ok(if picked.is_empty() { None } else { Some(picked) });
        }
        return Ok(None);
    }
    Err(StudioError::Engine(
        "No Linux native folder picker found (install zenity or kdialog, or enter path directly)".into(),
    ))
}

#[cfg(target_arch = "wasm32")]
pub fn pick_directory(_prompt: &str) -> Result<Option<String>, StudioError> {
    Ok(None)
}

/// Native OS open-file picker (for importing .sql scripts).
#[cfg(target_os = "macos")]
pub fn pick_open_file(prompt: &str) -> Result<Option<String>, StudioError> {
    let safe_prompt = prompt.replace('"', "'");
    let script = format!("POSIX path of (choose file with prompt \"{safe_prompt}\")");
    let output = std::process::Command::new("osascript")
        .arg("-e")
        .arg(&script)
        .output()
        .map_err(|e| StudioError::Engine(format!("Failed to launch macOS file picker: {e}")))?;
    if !output.status.success() {
        return Ok(None);
    }
    let picked = String::from_utf8_lossy(&output.stdout).trim().to_string();
    Ok(if picked.is_empty() { None } else { Some(picked) })
}

#[cfg(target_os = "windows")]
pub fn pick_open_file(prompt: &str) -> Result<Option<String>, StudioError> {
    let safe_prompt = prompt.replace('\'', "");
    let script = format!(
        "Add-Type -AssemblyName System.Windows.Forms; \
         $d = New-Object System.Windows.Forms.OpenFileDialog; \
         $d.Title = '{safe_prompt}'; \
         $d.Filter = 'SQL / JSON Files (*.sql;*.json;*.csv)|*.sql;*.json;*.csv|All Files (*.*)|*.*'; \
         if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {{ Write-Output $d.FileName }}"
    );
    let output = std::process::Command::new("powershell")
        .args(["-NoProfile", "-STA", "-Command", &script])
        .output()
        .map_err(|e| StudioError::Engine(format!("Failed to launch Windows file picker: {e}")))?;
    let picked = String::from_utf8_lossy(&output.stdout).trim().to_string();
    Ok(if picked.is_empty() { None } else { Some(picked) })
}

#[cfg(target_os = "linux")]
pub fn pick_open_file(prompt: &str) -> Result<Option<String>, StudioError> {
    if let Ok(output) = std::process::Command::new("zenity")
        .args(["--file-selection", "--title", prompt])
        .output()
    {
        if output.status.success() {
            let picked = String::from_utf8_lossy(&output.stdout).trim().to_string();
            return Ok(if picked.is_empty() { None } else { Some(picked) });
        }
    }
    Ok(None)
}

#[cfg(target_arch = "wasm32")]
pub fn pick_open_file(_prompt: &str) -> Result<Option<String>, StudioError> {
    Ok(None)
}

/// Native OS save-file picker (for exporting .csv / .json).
#[cfg(target_os = "macos")]
pub fn pick_save_file(default_name: &str) -> Result<Option<String>, StudioError> {
    let safe_name = default_name.replace('"', "'");
    let script = format!(
        "POSIX path of (choose file name with prompt \"Export File\" default name \"{safe_name}\")"
    );
    let output = std::process::Command::new("osascript")
        .arg("-e")
        .arg(&script)
        .output()
        .map_err(|e| StudioError::Engine(format!("Failed to launch macOS save dialog: {e}")))?;
    if !output.status.success() {
        return Ok(None);
    }
    let picked = String::from_utf8_lossy(&output.stdout).trim().to_string();
    Ok(if picked.is_empty() { None } else { Some(picked) })
}

#[cfg(target_os = "windows")]
pub fn pick_save_file(default_name: &str) -> Result<Option<String>, StudioError> {
    let safe_name = default_name.replace('\'', "");
    let script = format!(
        "Add-Type -AssemblyName System.Windows.Forms; \
         $d = New-Object System.Windows.Forms.SaveFileDialog; \
         $d.FileName = '{safe_name}'; \
         if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {{ Write-Output $d.FileName }}"
    );
    let output = std::process::Command::new("powershell")
        .args(["-NoProfile", "-STA", "-Command", &script])
        .output()
        .map_err(|e| StudioError::Engine(format!("Failed to launch Windows save dialog: {e}")))?;
    let picked = String::from_utf8_lossy(&output.stdout).trim().to_string();
    Ok(if picked.is_empty() { None } else { Some(picked) })
}

#[cfg(target_os = "linux")]
pub fn pick_save_file(default_name: &str) -> Result<Option<String>, StudioError> {
    if let Ok(output) = std::process::Command::new("zenity")
        .args(["--file-selection", "--save", "--confirm-overwrite", "--filename", default_name])
        .output()
    {
        if output.status.success() {
            let picked = String::from_utf8_lossy(&output.stdout).trim().to_string();
            return Ok(if picked.is_empty() { None } else { Some(picked) });
        }
    }
    Ok(None)
}

#[cfg(target_arch = "wasm32")]
pub fn pick_save_file(_default_name: &str) -> Result<Option<String>, StudioError> {
    Ok(None)
}

#[cfg(not(target_arch = "wasm32"))]
pub fn write_text_file(path: &str, content: &str) -> Result<FileIoResult, StudioError> {
    let p = Path::new(path);
    if let Some(parent) = p.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    std::fs::write(p, content)
        .map_err(|e| StudioError::Engine(format!("Failed to write {}: {e}", p.display())))?;
    Ok(FileIoResult {
        path: p.to_string_lossy().to_string(),
        bytes_written: content.len(),
        rows_affected: content.lines().count(),
    })
}

#[cfg(target_arch = "wasm32")]
pub fn write_text_file(path: &str, content: &str) -> Result<FileIoResult, StudioError> {
    Ok(FileIoResult {
        path: path.to_string(),
        bytes_written: content.len(),
        rows_affected: content.lines().count(),
    })
}

#[cfg(not(target_arch = "wasm32"))]
pub fn read_text_file(path: &str) -> Result<String, StudioError> {
    std::fs::read_to_string(path)
        .map_err(|e| StudioError::Engine(format!("Failed to read {path}: {e}")))
}

#[cfg(target_arch = "wasm32")]
pub fn read_text_file(_path: &str) -> Result<String, StudioError> {
    Err(StudioError::Engine("Filesystem read unavailable on web target".into()))
}
