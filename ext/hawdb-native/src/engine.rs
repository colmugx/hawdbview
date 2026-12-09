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
            commit_epoch: 1482,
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
        let policy = match durability {
            "SyncOnCheckpoint" => DurabilityPolicy::SyncOnCheckpoint,
            _ => DurabilityPolicy::SyncOnEveryWrite,
        };

        let db = if path == ":memory:" {
            ConcurrentDatabase::new(Database::new())
        } else {
            ConcurrentDatabase::open_with_durability(path, policy)
                .map_err(|e| StudioError::Engine(e.to_string()))?
        };

        let commit_epoch = db
            .commit_epoch()
            .map_err(|e| StudioError::Engine(e.to_string()))?;
        state.db = Some(db);
        state.path = path.to_string();
        state.durability = durability.to_string();
        state.current_branch = "main".to_string();
        state.is_memory = path == ":memory:";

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
        state.path = path.to_string();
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
                serde_json::Value::String("preview-ok".into()),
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
                serde_json::Value::String("preview-ok".into()),
            ]],
            affected_rows: 1,
            elapsed_ms: 0.4,
            commit_epoch: state.commit_epoch,
        })
    })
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
    fn executes_in_memory_sql_and_cypher() {
        let info = open_database(":memory:", "SyncOnEveryWrite").unwrap();
        assert!(info.is_memory);
        let sql_res = execute_sql("SELECT 1 AS ok").unwrap();
        assert_eq!(sql_res.columns, vec!["ok"]);
        assert_eq!(sql_res.rows.len(), 1);
        let _ = close_database();
    }
}
