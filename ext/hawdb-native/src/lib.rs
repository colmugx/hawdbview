pub mod engine;
pub mod pca;
pub mod workspace;

use nsh_core::prelude::*;

/// Embedded HawDB engine, workspace, and native file I/O bridge exposed to TSX as `HawDb`.
#[module]
pub struct HawDb;

#[module]
impl HawDb {
    /// Opens a persistent HawDB directory or `:memory:` database.
    pub fn open_database(path: String, durability: String) -> String {
        match engine::open_database(&path, &durability) {
            Ok(info) => serde_json::to_string(&info).unwrap_or_else(|e| format!("{{\"error\":\"{e}\"}}")),
            Err(e) => format!("{{\"error\":\"{e}\"}}"),
        }
    }

    /// Closes the active embedded HawDB instance.
    pub fn close_database() -> String {
        match engine::close_database() {
            Ok(()) => "{\"ok\":true}".to_string(),
            Err(e) => format!("{{\"error\":\"{e}\"}}"),
        }
    }

    /// Introspects live tables, columns, rows, vector columns, and property graph from the open HawDB database.
    pub fn inspect_catalog() -> String {
        match engine::inspect_catalog() {
            Ok(snap) => serde_json::to_string(&snap).unwrap_or_else(|e| format!("{{\"error\":\"{e}\"}}")),
            Err(e) => format!("{{\"error\":\"{e}\"}}"),
        }
    }

    /// Seeds sample relational tables and graph nodes/edges into the open HawDB database and returns the live catalog.
    pub fn seed_sample_workspace() -> String {
        match engine::seed_sample_workspace() {
            Ok(snap) => serde_json::to_string(&snap).unwrap_or_else(|e| format!("{{\"error\":\"{e}\"}}")),
            Err(e) => format!("{{\"error\":\"{e}\"}}"),
        }
    }

    /// Executes a PostgreSQL-dialect SQL or SQL/PGQ statement.
    pub fn query_sql(sql: String) -> String {
        match engine::execute_sql(&sql) {
            Ok(res) => serde_json::to_string(&res).unwrap_or_else(|e| format!("{{\"error\":\"{e}\"}}")),
            Err(e) => format!("{{\"error\":\"{e}\"}}"),
        }
    }

    /// Executes a parameterized Cypher query against the canonical property graph.
    pub fn query_cypher(cypher: String, params_json: String) -> String {
        match engine::execute_cypher(&cypher, &params_json) {
            Ok(res) => serde_json::to_string(&res).unwrap_or_else(|e| format!("{{\"error\":\"{e}\"}}")),
            Err(e) => format!("{{\"error\":\"{e}\"}}"),
        }
    }

    /// Alters a table column (add, rename, alter_type, drop) via PostgreSQL DDL.
    pub fn alter_table_column(request_json: String) -> String {
        let req: engine::ColumnAlterRequest = match serde_json::from_str(&request_json) {
            Ok(r) => r,
            Err(e) => return format!("{{\"error\":\"{e}\"}}"),
        };
        let ddl = match engine::build_alter_column_ddl(&req) {
            Ok(d) => d,
            Err(e) => return format!("{{\"error\":\"{e}\"}}"),
        };
        match engine::execute_sql(&ddl) {
            Ok(res) => serde_json::to_string(&res).unwrap_or_else(|e| format!("{{\"error\":\"{e}\"}}")),
            Err(e) => format!("{{\"error\":\"{e}\"}}"),
        }
    }

    /// Creates a copy-on-write agent branch from a parent branch at current revision.
    pub fn create_branch(from_branch: String, name: String, request_key: String) -> String {
        let opt_name = if name.trim().is_empty() {
            None
        } else {
            Some(name.as_str())
        };
        match engine::create_branch(&from_branch, opt_name, &request_key) {
            Ok(res) => serde_json::to_string(&res).unwrap_or_else(|e| format!("{{\"error\":\"{e}\"}}")),
            Err(e) => format!("{{\"error\":\"{e}\"}}"),
        }
    }

    /// Switches active session to a branch ID.
    pub fn use_branch(branch_id: String) -> String {
        match engine::use_branch(&branch_id) {
            Ok(res) => serde_json::to_string(&res).unwrap_or_else(|e| format!("{{\"error\":\"{e}\"}}")),
            Err(e) => format!("{{\"error\":\"{e}\"}}"),
        }
    }

    /// Projects raw float32 embedding vectors into normalized 2D PCA coordinates.
    pub fn project_embeddings_2d(vectors_json: String) -> String {
        let vectors: Vec<Vec<f32>> = match serde_json::from_str(&vectors_json) {
            Ok(v) => v,
            Err(e) => return format!("{{\"error\":\"{e}\"}}"),
        };
        let coords = pca::project_vectors_2d(&vectors);
        serde_json::to_string(&coords).unwrap_or_else(|e| format!("{{\"error\":\"{e}\"}}"))
    }

    /// Opens the native OS folder chooser dialog and returns JSON `{ path }` or `{ cancelled: true }`.
    pub fn pick_directory(prompt: String) -> String {
        match workspace::pick_directory(&prompt) {
            Ok(Some(path)) => serde_json::json!({ "path": path, "cancelled": false }).to_string(),
            Ok(None) => serde_json::json!({ "cancelled": true }).to_string(),
            Err(e) => format!("{{\"error\":\"{e}\"}}"),
        }
    }

    /// Opens the native OS open-file dialog and returns JSON `{ path }` or `{ cancelled: true }`.
    pub fn pick_open_file(prompt: String) -> String {
        match workspace::pick_open_file(&prompt) {
            Ok(Some(path)) => serde_json::json!({ "path": path, "cancelled": false }).to_string(),
            Ok(None) => serde_json::json!({ "cancelled": true }).to_string(),
            Err(e) => format!("{{\"error\":\"{e}\"}}"),
        }
    }

    /// Opens the native OS save-file dialog and returns JSON `{ path }` or `{ cancelled: true }`.
    pub fn pick_save_file(default_name: String) -> String {
        match workspace::pick_save_file(&default_name) {
            Ok(Some(path)) => serde_json::json!({ "path": path, "cancelled": false }).to_string(),
            Ok(None) => serde_json::json!({ "cancelled": true }).to_string(),
            Err(e) => format!("{{\"error\":\"{e}\"}}"),
        }
    }

    /// Lists files and disk usage inside a local HawDB directory.
    pub fn list_directory(path: String) -> String {
        match workspace::list_directory(&path) {
            Ok(listing) => serde_json::to_string(&listing).unwrap_or_else(|e| format!("{{\"error\":\"{e}\"}}")),
            Err(e) => format!("{{\"error\":\"{e}\"}}"),
        }
    }

    /// Creates a new local HawDB directory on disk and returns `{ path }`.
    pub fn create_database_dir(parent_dir: String, name: String) -> String {
        match workspace::create_database_dir(&parent_dir, &name) {
            Ok(path) => serde_json::json!({ "path": path }).to_string(),
            Err(e) => format!("{{\"error\":\"{e}\"}}"),
        }
    }

    /// Lists saved persistent workspace profiles from app data_dir.
    pub fn list_workspaces() -> String {
        let list = workspace::load_workspaces();
        serde_json::to_string(&list).unwrap_or_else(|_| "[]".into())
    }

    /// Saves or updates a workspace profile to disk (`workspaces.json`).
    pub fn save_workspace(profile_json: String) -> String {
        let profile: workspace::WorkspaceProfile = match serde_json::from_str(&profile_json) {
            Ok(p) => p,
            Err(e) => return format!("{{\"error\":\"{e}\"}}"),
        };
        match workspace::save_workspace(profile) {
            Ok(list) => serde_json::to_string(&list).unwrap_or_else(|_| "[]".into()),
            Err(e) => format!("{{\"error\":\"{e}\"}}"),
        }
    }

    /// Deletes a saved workspace profile by ID.
    pub fn delete_workspace(id: String) -> String {
        match workspace::delete_workspace(&id) {
            Ok(list) => serde_json::to_string(&list).unwrap_or_else(|_| "[]".into()),
            Err(e) => format!("{{\"error\":\"{e}\"}}"),
        }
    }

    /// Exports a HawDB table to a CSV file on disk.
    pub fn export_table_csv(table_name: String, dest_path: String) -> String {
        match engine::export_table_csv(&table_name, &dest_path) {
            Ok(io) => serde_json::to_string(&io).unwrap_or_else(|e| format!("{{\"error\":\"{e}\"}}")),
            Err(e) => format!("{{\"error\":\"{e}\"}}"),
        }
    }

    /// Imports and executes a `.sql` script file from disk against the open HawDB database.
    pub fn import_sql_file(file_path: String) -> String {
        match engine::import_sql_file(&file_path) {
            Ok(io) => serde_json::to_string(&io).unwrap_or_else(|e| format!("{{\"error\":\"{e}\"}}")),
            Err(e) => format!("{{\"error\":\"{e}\"}}"),
        }
    }
}

#[native_module("hawdb-studio/native")]
fn native(registry: &mut Registry) {
    registry.module::<HawDb>();
}
