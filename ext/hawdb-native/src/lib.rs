pub mod engine;
pub mod pca;

use nsh_core::prelude::*;

/// Embedded HawDB engine bridge exposed to TSX as `HawDb`.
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
}

#[native_module("hawdb-studio/native")]
fn native(registry: &mut Registry) {
    registry.module::<HawDb>();
}
