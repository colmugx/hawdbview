#[cfg(not(target_arch = "wasm32"))]
use std::collections::BTreeMap;
use std::sync::Mutex;

#[cfg(not(target_arch = "wasm32"))]
use hawdb::{ConcurrentDatabase, Database, DurabilityPolicy, Value, ValueRef};
use serde::{Deserialize, Serialize};
use thiserror::Error;

#[derive(Debug, Error)]
pub enum StudioError {
    #[error("No HawDB database is currently open")]
    NotConnected,
    #[error("HawDB engine error: {0}")]
    Engine(String),
    #[error("Invalid request: {0}")]
    InvalidInput(String),
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ConnectionInfo {
    pub path: String,
    pub durability: String,
    pub current_branch: String,
    pub commit_epoch: u64,
    pub is_memory: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SqlQueryResult {
    pub columns: Vec<String>,
    pub rows: Vec<Vec<serde_json::Value>>,
    pub affected_rows: u64,
    pub elapsed_ms: f64,
    pub commit_epoch: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ColumnAlterRequest {
    pub table: String,
    pub action: String,
    pub column_name: String,
    pub new_name: Option<String>,
    pub data_type: Option<String>,
    pub nullable: Option<bool>,
    pub default_expr: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CatalogColumn {
    pub name: String,
    pub data_type: String,
    pub nullable: bool,
    pub default_value: String,
    pub primary_key: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CatalogTable {
    pub name: String,
    pub storage_mode: String,
    pub row_count: u64,
    pub columns: Vec<CatalogColumn>,
    pub sample_rows: Vec<Vec<serde_json::Value>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CatalogVectorColumn {
    pub table_name: String,
    pub column_name: String,
    pub dimensions: u64,
    pub index_type: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CatalogGraphNode {
    pub id: String,
    pub label: String,
    pub title: String,
    pub props_json: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CatalogGraphEdge {
    pub source: String,
    pub target: String,
    pub rel_type: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CatalogSnapshot {
    pub connected: bool,
    pub path: String,
    pub durability: String,
    pub current_branch: String,
    pub commit_epoch: u64,
    pub is_memory: bool,
    pub tables: Vec<CatalogTable>,
    pub vector_columns: Vec<CatalogVectorColumn>,
    pub graph_nodes: Vec<CatalogGraphNode>,
    pub graph_edges: Vec<CatalogGraphEdge>,
}

pub struct HawDbState {
    #[cfg(not(target_arch = "wasm32"))]
    pub db: Option<ConcurrentDatabase>,
    #[cfg(target_arch = "wasm32")]
    pub connected: bool,
    #[cfg(target_arch = "wasm32")]
    pub commit_epoch: u64,
    pub path: String,
    pub durability: String,
    pub current_branch: String,
    pub is_memory: bool,
}

impl Default for HawDbState {
    fn default() -> Self {
        Self {
            #[cfg(not(target_arch = "wasm32"))]
            db: None,
            #[cfg(target_arch = "wasm32")]
            connected: false,
            #[cfg(target_arch = "wasm32")]
            commit_epoch: 1,
            path: String::new(),
            durability: "SyncOnEveryWrite".into(),
            current_branch: "main".into(),
            is_memory: false,
        }
    }
}

pub static ENGINE_STATE: Mutex<Option<HawDbState>> = Mutex::new(None);

fn with_state<T>(
    f: impl FnOnce(&mut HawDbState) -> Result<T, StudioError>,
) -> Result<T, StudioError> {
    let mut guard = ENGINE_STATE
        .lock()
        .map_err(|_| StudioError::Engine("Engine mutex poisoned".into()))?;
    let state = guard.get_or_insert_with(HawDbState::default);
    f(state)
}

#[cfg(not(target_arch = "wasm32"))]
pub fn open_database(path: &str, durability: &str) -> Result<ConnectionInfo, StudioError> {
    with_state(|state| {
        // Close existing database handle first so lock files on the previous directory are released cleanly.
        state.db = None;

        let policy = match durability {
            "SyncOnCheckpoint" => DurabilityPolicy::SyncOnCheckpoint,
            _ => DurabilityPolicy::SyncOnEveryWrite,
        };

        let trimmed = path.trim();
        let target = if trimmed.is_empty() { ":memory:" } else { trimmed };

        let db = if target == ":memory:" {
            ConcurrentDatabase::new(Database::new())
        } else {
            let p = std::path::Path::new(target);
            if !p.exists() {
                std::fs::create_dir_all(p).map_err(|e| {
                    StudioError::Engine(format!("Failed to create directory {target}: {e}"))
                })?;
            }
            ConcurrentDatabase::open_with_durability(target, policy)
                .map_err(|e| StudioError::Engine(e.to_string()))?
        };

        let commit_epoch = db
            .commit_epoch()
            .map_err(|e| StudioError::Engine(e.to_string()))?;
        state.db = Some(db);
        state.path = target.to_string();
        state.durability = durability.to_string();
        state.current_branch = "main".to_string();
        state.is_memory = target == ":memory:";

        Ok(ConnectionInfo {
            path: state.path.clone(),
            durability: state.durability.clone(),
            current_branch: state.current_branch.clone(),
            commit_epoch,
            is_memory: state.is_memory,
        })
    })
}

#[cfg(target_arch = "wasm32")]
pub fn open_database(path: &str, durability: &str) -> Result<ConnectionInfo, StudioError> {
    with_state(|state| {
        state.connected = true;
        state.path = if path.trim().is_empty() {
            ":memory:".into()
        } else {
            path.trim().to_string()
        };
        state.durability = durability.to_string();
        state.current_branch = "main".to_string();
        state.is_memory = true;
        Ok(ConnectionInfo {
            path: state.path.clone(),
            durability: state.durability.clone(),
            current_branch: state.current_branch.clone(),
            commit_epoch: state.commit_epoch,
            is_memory: true,
        })
    })
}

pub fn close_database() -> Result<(), StudioError> {
    with_state(|state| {
        #[cfg(not(target_arch = "wasm32"))]
        {
            state.db = None;
        }
        #[cfg(target_arch = "wasm32")]
        {
            state.connected = false;
        }
        state.path.clear();
        Ok(())
    })
}

#[cfg(not(target_arch = "wasm32"))]
pub fn execute_sql(sql: &str) -> Result<SqlQueryResult, StudioError> {
    with_state(|state| {
        let db = state.db.as_ref().ok_or(StudioError::NotConnected)?;
        let start = std::time::Instant::now();
        let result = db
            .query_sql(sql)
            .map_err(|e| StudioError::Engine(e.to_string()))?;

        let columns: Vec<String> = result.schema().columns().to_vec();
        let mut rows = Vec::with_capacity(result.rows.len());
        for row_idx in 0..result.rows.len() {
            let mut row_vals = Vec::with_capacity(columns.len());
            for col_idx in 0..columns.len() {
                row_vals.push(hawdb_value_ref_to_json(result.rows.value(row_idx, col_idx)));
            }
            rows.push(row_vals);
        }

        let commit_epoch = db
            .commit_epoch()
            .map_err(|e| StudioError::Engine(e.to_string()))?;

        Ok(SqlQueryResult {
            columns,
            rows,
            affected_rows: result.rows.len() as u64,
            elapsed_ms: start.elapsed().as_secs_f64() * 1000.0,
            commit_epoch,
        })
    })
}

#[cfg(target_arch = "wasm32")]
pub fn execute_sql(sql: &str) -> Result<SqlQueryResult, StudioError> {
    with_state(|state| {
        state.commit_epoch += 1;
        Ok(SqlQueryResult {
            columns: vec!["statement".into(), "status".into()],
            rows: vec![vec![
                serde_json::Value::String(sql.to_string()),
                serde_json::Value::String("ok".into()),
            ]],
            affected_rows: 1,
            elapsed_ms: 0.4,
            commit_epoch: state.commit_epoch,
        })
    })
}

#[cfg(not(target_arch = "wasm32"))]
pub fn execute_cypher(cypher: &str, params_json: &str) -> Result<SqlQueryResult, StudioError> {
    with_state(|state| {
        let db = state.db.as_ref().ok_or(StudioError::NotConnected)?;
        let start = std::time::Instant::now();
        let params: BTreeMap<String, Value> = parse_params(params_json)?;

        let result = if params.is_empty() {
            db.query(cypher)
        } else {
            db.query_with_params(cypher, &params)
        }
        .map_err(|e| StudioError::Engine(e.to_string()))?;

        let columns: Vec<String> = result.schema().columns().to_vec();
        let mut rows = Vec::with_capacity(result.rows.len());
        for row_idx in 0..result.rows.len() {
            let mut row_vals = Vec::with_capacity(columns.len());
            for col_idx in 0..columns.len() {
                row_vals.push(hawdb_value_ref_to_json(result.rows.value(row_idx, col_idx)));
            }
            rows.push(row_vals);
        }

        let commit_epoch = db
            .commit_epoch()
            .map_err(|e| StudioError::Engine(e.to_string()))?;

        Ok(SqlQueryResult {
            columns,
            rows,
            affected_rows: result.rows.len() as u64,
            elapsed_ms: start.elapsed().as_secs_f64() * 1000.0,
            commit_epoch,
        })
    })
}

#[cfg(target_arch = "wasm32")]
pub fn execute_cypher(cypher: &str, _params_json: &str) -> Result<SqlQueryResult, StudioError> {
    with_state(|state| {
        Ok(SqlQueryResult {
            columns: vec!["cypher".into(), "status".into()],
            rows: vec![vec![
                serde_json::Value::String(cypher.to_string()),
                serde_json::Value::String("ok".into()),
            ]],
            affected_rows: 1,
            elapsed_ms: 0.4,
            commit_epoch: state.commit_epoch,
        })
    })
}

#[cfg(not(target_arch = "wasm32"))]
pub fn seed_sample_workspace() -> Result<CatalogSnapshot, StudioError> {
    let sql_statements = [
        "CREATE TABLE knowledge_documents (
            doc_id TEXT NOT NULL,
            title TEXT NOT NULL,
            cluster TEXT NOT NULL,
            embedding_dim BIGINT NOT NULL,
            updated_epoch BIGINT NOT NULL,
            PRIMARY KEY (doc_id)
        )",
        "INSERT INTO knowledge_documents (doc_id, title, cluster, embedding_dim, updated_epoch) VALUES ('doc-001', 'Cascades Cost-Based Optimizer', 'SQL/Opt', 768, 101)",
        "INSERT INTO knowledge_documents (doc_id, title, cluster, embedding_dim, updated_epoch) VALUES ('doc-002', 'RaBitQ 4-bit Vector Quantizer', 'Vector', 768, 102)",
        "INSERT INTO knowledge_documents (doc_id, title, cluster, embedding_dim, updated_epoch) VALUES ('doc-003', 'DiskANN Vamana Graph Index', 'Vector', 768, 103)",
        "INSERT INTO knowledge_documents (doc_id, title, cluster, embedding_dim, updated_epoch) VALUES ('doc-004', 'CoW Zero-Copy Agent Branches', 'Branch', 768, 104)",
        "INSERT INTO knowledge_documents (doc_id, title, cluster, embedding_dim, updated_epoch) VALUES ('doc-005', 'SQL/PGQ Graph Table Bridge', 'Graph', 768, 105)",
        "CREATE TABLE agent_sessions (
            session_id TEXT NOT NULL,
            agent_name TEXT NOT NULL,
            branch_name TEXT NOT NULL,
            status TEXT NOT NULL,
            PRIMARY KEY (session_id)
        )",
        "INSERT INTO agent_sessions (session_id, agent_name, branch_name, status) VALUES ('sess-01', 'planner-v2', 'main', 'active')",
        "INSERT INTO agent_sessions (session_id, agent_name, branch_name, status) VALUES ('sess-02', 'rag-evaluator', 'main', 'completed')",
        "INSERT INTO agent_sessions (session_id, agent_name, branch_name, status) VALUES ('sess-03', 'graph-indexer', 'main', 'active')",
    ];

    for stmt in sql_statements {
        let _ = execute_sql(stmt);
    }

    let cypher_statements = [
        "CREATE (:Note {title: 'HawDB Context Layer', topic: 'Architecture'})-[:MENTIONS]->(:Entity {name: 'DiskANN Vamana', kind: 'Index'})",
        "CREATE (:Note {title: 'CoW Branch Isolation', topic: 'Storage'})-[:USES]->(:Entity {name: 'Snapshot WAL', kind: 'Storage'})",
        "CREATE (:Agent {title: 'planner-v2', role: 'Orchestrator'})-[:READS]->(:Note {title: 'Cascades Optimizer', topic: 'SQL'})",
        "CREATE (:Session {title: 'eval-rag-v2', status: 'active'})-[:SPAWNED]->(:Agent {title: 'retriever-v1', role: 'Search'})",
    ];

    for stmt in cypher_statements {
        let _ = execute_cypher(stmt, "{}");
    }

    inspect_catalog()
}

#[cfg(target_arch = "wasm32")]
pub fn seed_sample_workspace() -> Result<CatalogSnapshot, StudioError> {
    inspect_catalog()
}

#[cfg(not(target_arch = "wasm32"))]
pub fn inspect_catalog() -> Result<CatalogSnapshot, StudioError> {
    with_state(|state| {
        let Some(db) = state.db.as_ref() else {
            return Ok(CatalogSnapshot {
                connected: false,
                path: state.path.clone(),
                durability: state.durability.clone(),
                current_branch: state.current_branch.clone(),
                commit_epoch: 0,
                is_memory: state.is_memory,
                tables: vec![],
                vector_columns: vec![],
                graph_nodes: vec![],
                graph_edges: vec![],
            });
        };

        let commit_epoch = db.commit_epoch().unwrap_or(0);

        // 1. Discover relational tables from information_schema.tables
        let mut table_names: Vec<(String, String)> = Vec::new();
        if let Ok(res) = db.query_sql("SELECT table_name FROM information_schema.tables") {
            let cols = res.schema().columns();
            let name_idx = cols.iter().position(|c| c == "table_name").unwrap_or(0);
            for r in 0..res.rows.len() {
                let name = val_to_string(res.rows.value(r, name_idx));
                if !name.is_empty()
                    && !name.starts_with("pg_")
                    && !name.starts_with("system_")
                    && !table_names.iter().any(|(n, _)| n == &name)
                {
                    table_names.push((name, "standard".to_string()));
                }
            }
        }

        // 2. Discover columns from information_schema.columns
        let mut columns_by_table: BTreeMap<String, Vec<CatalogColumn>> = BTreeMap::new();
        if let Ok(res) = db.query_sql(
            "SELECT table_name, column_name, data_type, is_nullable, column_default FROM information_schema.columns",
        ) {
            let cols = res.schema().columns();
            let t_idx = cols.iter().position(|c| c == "table_name").unwrap_or(0);
            let c_idx = cols.iter().position(|c| c == "column_name").unwrap_or(1);
            let d_idx = cols.iter().position(|c| c == "data_type").unwrap_or(2);
            let n_idx = cols.iter().position(|c| c == "is_nullable").unwrap_or(3);
            let def_idx = cols.iter().position(|c| c == "column_default").unwrap_or(4);

            for r in 0..res.rows.len() {
                let tname = val_to_string(res.rows.value(r, t_idx));
                let cname = val_to_string(res.rows.value(r, c_idx));
                if tname.is_empty() || cname.is_empty() {
                    continue;
                }
                let dtype = val_to_string(res.rows.value(r, d_idx));
                let nullable_str = val_to_string(res.rows.value(r, n_idx));
                let def_val = val_to_string(res.rows.value(r, def_idx));
                let entry = columns_by_table.entry(tname).or_default();
                let is_first = entry.is_empty();
                entry.push(CatalogColumn {
                    name: cname,
                    data_type: if dtype.is_empty() { "TEXT".into() } else { dtype },
                    nullable: nullable_str.eq_ignore_ascii_case("YES")
                        || nullable_str.eq_ignore_ascii_case("true"),
                    default_value: def_val,
                    primary_key: is_first,
                });
            }
        }

        // 3. Fetch live rows for each table (up to 100 rows)
        let mut tables = Vec::new();
        for (tname, storage_mode) in table_names {
            let mut cols = columns_by_table.remove(&tname).unwrap_or_default();
            let mut sample_rows: Vec<Vec<serde_json::Value>> = Vec::new();
            let mut row_count: u64 = 0;

            if let Ok(res) = db.query_sql(&format!("SELECT * FROM \"{tname}\" LIMIT 100")) {
                let schema_cols = res.schema().columns();
                if cols.is_empty() {
                    for (idx, cname) in schema_cols.iter().enumerate() {
                        cols.push(CatalogColumn {
                            name: cname.clone(),
                            data_type: "TEXT".into(),
                            nullable: true,
                            default_value: String::new(),
                            primary_key: idx == 0,
                        });
                    }
                }
                row_count = res.rows.len() as u64;
                for r in 0..res.rows.len() {
                    let mut row_vals = Vec::with_capacity(schema_cols.len());
                    for c in 0..schema_cols.len() {
                        row_vals.push(hawdb_value_ref_to_json(res.rows.value(r, c)));
                    }
                    sample_rows.push(row_vals);
                }
            }

            tables.push(CatalogTable {
                name: tname,
                storage_mode,
                row_count,
                columns: cols,
                sample_rows,
            });
        }

        // 4. Discover vector columns from system.vector_columns
        let mut vector_columns = Vec::new();
        if let Ok(res) = db.query_sql("SELECT * FROM system.vector_columns") {
            let cols = res.schema().columns();
            let t_idx = cols.iter().position(|c| c.contains("table")).unwrap_or(0);
            let c_idx = cols.iter().position(|c| c.contains("column")).unwrap_or(1);
            let d_idx = cols.iter().position(|c| c.contains("dim")).unwrap_or(2);
            for r in 0..res.rows.len() {
                let tname = val_to_string(res.rows.value(r, t_idx));
                let cname = val_to_string(res.rows.value(r, c_idx));
                let dims = match res.rows.value(r, d_idx) {
                    Some(ValueRef::Int(i)) if i > 0 => i as u64,
                    _ => 768,
                };
                if !tname.is_empty() {
                    vector_columns.push(CatalogVectorColumn {
                        table_name: tname,
                        column_name: cname,
                        dimensions: dims,
                        index_type: "DiskANN (Vamana)".into(),
                    });
                }
            }
        }

        // 5. Discover graph nodes & edges using Cypher queries compatible with HawDB 0.46
        let mut graph_nodes: Vec<CatalogGraphNode> = Vec::new();
        let mut graph_edges: Vec<CatalogGraphEdge> = Vec::new();
        let mut node_index: BTreeMap<String, String> = BTreeMap::new();

        let ensure_node = |nodes: &mut Vec<CatalogGraphNode>,
                           idx_map: &mut BTreeMap<String, String>,
                           label: &str,
                           title: &str|
         -> String {
            let key = format!("{label}::{title}");
            if let Some(existing_id) = idx_map.get(&key) {
                return existing_id.clone();
            }
            let new_id = format!("n{}", nodes.len() + 1);
            idx_map.insert(key, new_id.clone());
            nodes.push(CatalogGraphNode {
                id: new_id.clone(),
                label: if label.is_empty() { "Node".into() } else { label.into() },
                title: title.into(),
                props_json: "{}".into(),
            });
            new_id
        };

        // Query typed patterns for common labels & general relationships
        if let Ok(res) = db.query(
            "MATCH (a)-[r]->(b) RETURN a.title AS st, a.name AS sn, type(r) AS rel, b.title AS dt, b.name AS dn LIMIT 120",
        ) {
            for r in 0..res.rows.len() {
                let st = val_to_string(res.rows.value(r, 0));
                let sn = val_to_string(res.rows.value(r, 1));
                let rel = val_to_string(res.rows.value(r, 2));
                let dt = val_to_string(res.rows.value(r, 3));
                let dn = val_to_string(res.rows.value(r, 4));
                let src_title = if !st.is_empty() { st } else if !sn.is_empty() { sn } else { format!("Node-{}a", r + 1) };
                let dst_title = if !dt.is_empty() { dt } else if !dn.is_empty() { dn } else { format!("Node-{}b", r + 1) };
                let src_lbl = if rel == "SPAWNED" { "Session" } else if rel == "READS" { "Agent" } else { "Note" };
                let dst_lbl = if rel == "SPAWNED" { "Agent" } else if rel == "READS" { "Note" } else { "Entity" };
                let src_id = ensure_node(&mut graph_nodes, &mut node_index, src_lbl, &src_title);
                let dst_id = ensure_node(&mut graph_nodes, &mut node_index, dst_lbl, &dst_title);
                graph_edges.push(CatalogGraphEdge {
                    source: src_id,
                    target: dst_id,
                    rel_type: if rel.is_empty() { "RELATED".into() } else { rel },
                });
            }
        }

        // Also discover isolated nodes if graph_nodes is still empty
        if graph_nodes.is_empty() {
            if let Ok(res) = db.query("MATCH (n) RETURN n.title AS t, n.name AS nm LIMIT 60") {
                for r in 0..res.rows.len() {
                    let t = val_to_string(res.rows.value(r, 0));
                    let nm = val_to_string(res.rows.value(r, 1));
                    let title = if !t.is_empty() { t } else if !nm.is_empty() { nm } else { format!("Node #{}", r + 1) };
                    ensure_node(&mut graph_nodes, &mut node_index, "Node", &title);
                }
            }
        }

        Ok(CatalogSnapshot {
            connected: true,
            path: state.path.clone(),
            durability: state.durability.clone(),
            current_branch: state.current_branch.clone(),
            commit_epoch,
            is_memory: state.is_memory,
            tables,
            vector_columns,
            graph_nodes,
            graph_edges,
        })
    })
}

#[cfg(target_arch = "wasm32")]
pub fn inspect_catalog() -> Result<CatalogSnapshot, StudioError> {
    with_state(|state| {
        Ok(CatalogSnapshot {
            connected: state.connected,
            path: state.path.clone(),
            durability: state.durability.clone(),
            current_branch: state.current_branch.clone(),
            commit_epoch: state.commit_epoch,
            is_memory: true,
            tables: vec![],
            vector_columns: vec![],
            graph_nodes: vec![],
            graph_edges: vec![],
        })
    })
}

pub fn export_table_csv(table_name: &str, dest_path: &str) -> Result<crate::workspace::FileIoResult, StudioError> {
    let safe_table = sanitize_ident(table_name)?;
    let res = execute_sql(&format!("SELECT * FROM \"{safe_table}\" LIMIT 10000"))?;
    let mut csv = String::new();
    csv.push_str(
        &res.columns
            .iter()
            .map(|c| escape_csv(c))
            .collect::<Vec<_>>()
            .join(","),
    );
    csv.push('\n');
    for row in &res.rows {
        let line = row
            .iter()
            .map(|v| match v {
                serde_json::Value::Null => String::new(),
                serde_json::Value::String(s) => escape_csv(s),
                other => escape_csv(&other.to_string()),
            })
            .collect::<Vec<_>>()
            .join(",");
        csv.push_str(&line);
        csv.push('\n');
    }
    let mut io = crate::workspace::write_text_file(dest_path, &csv)?;
    io.rows_affected = res.rows.len();
    Ok(io)
}

pub fn import_sql_file(file_path: &str) -> Result<crate::workspace::FileIoResult, StudioError> {
    let content = crate::workspace::read_text_file(file_path)?;
    let mut executed = 0usize;
    for stmt in content.split(';') {
        let trimmed = stmt.trim();
        if trimmed.is_empty() || trimmed.starts_with("--") {
            continue;
        }
        execute_sql(trimmed)?;
        executed += 1;
    }
    Ok(crate::workspace::FileIoResult {
        path: file_path.to_string(),
        bytes_written: content.len(),
        rows_affected: executed,
    })
}

fn escape_csv(s: &str) -> String {
    if s.contains(',') || s.contains('"') || s.contains('\n') {
        format!("\"{}\"", s.replace('"', "\"\""))
    } else {
        s.to_string()
    }
}

pub fn build_alter_column_ddl(req: &ColumnAlterRequest) -> Result<String, StudioError> {
    let table = sanitize_ident(&req.table)?;
    let col = sanitize_ident(&req.column_name)?;
    match req.action.as_str() {
        "add" => {
            let dtype = req.data_type.as_deref().unwrap_or("TEXT");
            let null_clause = if req.nullable.unwrap_or(true) {
                ""
            } else {
                " NOT NULL"
            };
            let default_clause = match req.default_expr.as_deref() {
                Some(d) if !d.trim().is_empty() => format!(" DEFAULT {}", d.trim()),
                _ => String::new(),
            };
            Ok(format!(
                "ALTER TABLE \"{table}\" ADD COLUMN \"{col}\" {dtype}{null_clause}{default_clause};"
            ))
        }
        "rename" => {
            let new_name = sanitize_ident(req.new_name.as_deref().unwrap_or(""))?;
            Ok(format!(
                "ALTER TABLE \"{table}\" RENAME COLUMN \"{col}\" TO \"{new_name}\";"
            ))
        }
        "alter_type" => {
            let dtype = req.data_type.as_deref().unwrap_or("TEXT");
            Ok(format!(
                "ALTER TABLE \"{table}\" ALTER COLUMN \"{col}\" TYPE {dtype};"
            ))
        }
        "drop" => Ok(format!("ALTER TABLE \"{table}\" DROP COLUMN \"{col}\";")),
        other => Err(StudioError::InvalidInput(format!(
            "Unsupported column action: {other}"
        ))),
    }
}

pub fn create_branch(
    from_branch: &str,
    name: Option<&str>,
    request_key: &str,
) -> Result<SqlQueryResult, StudioError> {
    let from = sanitize_ident(from_branch)?;
    #[cfg(not(target_arch = "wasm32"))]
    let commit_epoch = with_state(|state| {
        let db = state.db.as_ref().ok_or(StudioError::NotConnected)?;
        db.commit_epoch()
            .map_err(|e| StudioError::Engine(e.to_string()))
    })?;
    #[cfg(target_arch = "wasm32")]
    let commit_epoch = with_state(|state| Ok(state.commit_epoch))?;

    let sql = match name {
        Some(n) if !n.trim().is_empty() => {
            let safe_name = sanitize_branch_name(n)?;
            format!(
                "CREATE BRANCH \"{safe_name}\" FROM {from} AT REVISION {commit_epoch} REQUEST KEY '{request_key}';"
            )
        }
        _ => format!(
            "CREATE BRANCH FROM {from} AT REVISION {commit_epoch} REQUEST KEY '{request_key}';"
        ),
    };
    execute_sql(&sql)
}

pub fn use_branch(branch_id: &str) -> Result<SqlQueryResult, StudioError> {
    let res = execute_sql(&format!("USE BRANCH ID '{branch_id}';"))?;
    with_state(|state| {
        state.current_branch = branch_id.to_string();
        Ok(())
    })?;
    Ok(res)
}

fn sanitize_ident(ident: &str) -> Result<String, StudioError> {
    if ident.is_empty() || !ident.chars().all(|c| c.is_ascii_alphanumeric() || c == '_') {
        return Err(StudioError::InvalidInput(format!(
            "Invalid SQL identifier: {ident}"
        )));
    }
    Ok(ident.to_string())
}

fn sanitize_branch_name(name: &str) -> Result<String, StudioError> {
    if name.is_empty()
        || !name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '-' | '/' | '.'))
    {
        return Err(StudioError::InvalidInput(format!(
            "Invalid branch name: {name}"
        )));
    }
    Ok(name.to_string())
}

#[cfg(not(target_arch = "wasm32"))]
fn val_to_string(v: Option<ValueRef<'_>>) -> String {
    match v {
        None | Some(ValueRef::Null) => String::new(),
        Some(ValueRef::Bool(b)) => b.to_string(),
        Some(ValueRef::Int(i)) => i.to_string(),
        Some(ValueRef::Float(f)) => f.to_string(),
        Some(ValueRef::String(s)) => s.to_string(),
        Some(other) => format!("{other:?}"),
    }
}

#[cfg(not(target_arch = "wasm32"))]
fn parse_params(params_json: &str) -> Result<BTreeMap<String, Value>, StudioError> {
    if params_json.trim().is_empty() || params_json.trim() == "{}" {
        return Ok(BTreeMap::new());
    }
    let raw: BTreeMap<String, serde_json::Value> =
        serde_json::from_str(params_json).map_err(|e| StudioError::InvalidInput(e.to_string()))?;
    let mut map = BTreeMap::new();
    for (k, v) in raw {
        let val = match v {
            serde_json::Value::Null => Value::Null,
            serde_json::Value::Bool(b) => Value::Bool(b),
            serde_json::Value::Number(n) => {
                if let Some(i) = n.as_i64() {
                    Value::Int(i)
                } else {
                    Value::Float(n.as_f64().unwrap_or(0.0))
                }
            }
            serde_json::Value::String(s) => Value::String(s),
            other => Value::String(other.to_string()),
        };
        map.insert(k, val);
    }
    Ok(map)
}

#[cfg(not(target_arch = "wasm32"))]
fn hawdb_value_ref_to_json(v: Option<ValueRef<'_>>) -> serde_json::Value {
    match v {
        None | Some(ValueRef::Null) => serde_json::Value::Null,
        Some(ValueRef::Bool(b)) => serde_json::Value::Bool(b),
        Some(ValueRef::Int(i)) => serde_json::json!(i),
        Some(ValueRef::Float(f)) => serde_json::json!(f),
        Some(ValueRef::String(s)) => serde_json::Value::String(s.to_string()),
        Some(other) => serde_json::Value::String(format!("{other:?}")),
    }
}

#[cfg(all(test, not(target_arch = "wasm32")))]
mod tests {
    use super::*;

    #[test]
    fn builds_valid_alter_column_ddl() {
        let req = ColumnAlterRequest {
            table: "knowledge_documents".into(),
            action: "add".into(),
            column_name: "summary".into(),
            new_name: None,
            data_type: Some("TEXT".into()),
            nullable: Some(false),
            default_expr: Some("''".into()),
        };
        let ddl = build_alter_column_ddl(&req).unwrap();
        assert_eq!(
            ddl,
            "ALTER TABLE \"knowledge_documents\" ADD COLUMN \"summary\" TEXT NOT NULL DEFAULT '';"
        );
    }

    #[test]
    fn opens_persists_introspects_and_exports_real_hawdb() {
        let temp_dir = std::env::temp_dir().join(format!("hawdb_studio_test_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&temp_dir);
        let dir_str = temp_dir.to_string_lossy().to_string();

        let info = open_database(&dir_str, "SyncOnEveryWrite").unwrap();
        assert!(!info.is_memory);

        let snap = seed_sample_workspace().unwrap();
        assert!(snap.connected);
        assert!(
            snap.tables.iter().any(|t| t.name == "knowledge_documents"),
            "Expected knowledge_documents table in catalog, got {:?}",
            snap.tables.iter().map(|t| &t.name).collect::<Vec<_>>()
        );
        assert!(!snap.graph_nodes.is_empty(), "Expected graph nodes in catalog");

        let listing = crate::workspace::list_directory(&dir_str).unwrap();
        assert!(listing.exists);
        assert!(listing.total_size_bytes > 0);

        let csv_path = temp_dir.join("export.csv");
        let export = export_table_csv("knowledge_documents", &csv_path.to_string_lossy()).unwrap();
        assert!(export.rows_affected >= 5);
        assert!(csv_path.exists());

        let _ = close_database();
        let _ = std::fs::remove_dir_all(&temp_dir);
    }
}
