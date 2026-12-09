import { signal } from "nsh";
import { HawDb } from "hawdb-studio/native";

export type MainTab = "dashboard" | "relational" | "vector" | "graph";
export type RelationalSubTab = "data" | "structure" | "sql";

export interface ColumnDef {
  name: string;
  type: string;
  nullable: boolean;
  defaultValue: string;
  primaryKey: boolean;
}

export interface TableSchema {
  name: string;
  storageMode: string;
  rowCount: number;
  columns: ColumnDef[];
  rows: Record<string, string>[];
}

export interface VectorColumnMeta {
  tableName: string;
  columnName: string;
  dimensions: number;
  indexType: string;
}

export interface BranchItem {
  id: string;
  name: string;
  parent: string;
  baseRevision: number;
  status: string;
}

export interface VectorCandidate {
  id: string;
  title: string;
  cluster: string;
  cosine: number;
  hops: number;
  recency: number;
  embedding: number[];
  x: number;
  y: number;
}

export interface GraphNodeItem {
  id: string;
  label: string;
  title: string;
  pageRank: number;
  community: number;
  x: number;
  y: number;
}

export interface GraphEdgeItem {
  source: string;
  target: string;
  relType: string;
}

export interface QueryResultView {
  kind: "sql" | "cypher";
  query: string;
  columns: string[];
  rows: string[][];
  affectedRows: number;
  elapsedMs: number;
  error: string | null;
}

export interface QueryLogEntry {
  id: number;
  kind: "SQL" | "CYPHER" | "DDL" | "ENGINE";
  statement: string;
  elapsedMs: number;
  rows: number;
  ok: boolean;
  detail: string;
}

interface RawCatalogSnapshot {
  connected?: boolean;
  path?: string;
  durability?: string;
  current_branch?: string;
  commit_epoch?: number;
  is_memory?: boolean;
  tables?: {
    name: string;
    storage_mode: string;
    row_count: number;
    columns: {
      name: string;
      data_type: string;
      nullable: boolean;
      default_value: string;
      primary_key: boolean;
    }[];
    sample_rows: unknown[][];
  }[];
  vector_columns?: {
    table_name: string;
    column_name: string;
    dimensions: number;
    index_type: string;
  }[];
  graph_nodes?: {
    id: string;
    label: string;
    title: string;
    props_json: string;
  }[];
  graph_edges?: {
    source: string;
    target: string;
    rel_type: string;
  }[];
  error?: string;
}

interface RawQueryResponse {
  columns?: string[];
  rows?: unknown[][];
  affected_rows?: number;
  elapsed_ms?: number;
  commit_epoch?: number;
  error?: string;
}

const BASE_VECTOR_SEEDS: Omit<VectorCandidate, "x" | "y">[] = [
  { id: "v1", title: "CoW Zero-Copy Branch", cluster: "Branch", cosine: 0.964, hops: 1, recency: 0.96, embedding: [0.92, 0.21, 0.85, 0.14, 0.77, 0.31] },
  { id: "v2", title: "Snapshot WAL Durability", cluster: "Branch", cosine: 0.918, hops: 1, recency: 0.91, embedding: [0.86, 0.29, 0.79, 0.19, 0.71, 0.25] },
  { id: "v3", title: "RaBitQ 4-bit Quantizer", cluster: "Vector", cosine: 0.942, hops: 1, recency: 0.89, embedding: [0.18, 0.91, 0.24, 0.88, 0.31, 0.79] },
  { id: "v4", title: "DiskANN Vamana Graph", cluster: "Vector", cosine: 0.921, hops: 2, recency: 0.90, embedding: [0.22, 0.84, 0.29, 0.82, 0.27, 0.74] },
  { id: "v5", title: "Cascades Cost Optimizer", cluster: "SQL/Opt", cosine: 0.879, hops: 2, recency: 0.83, embedding: [0.76, 0.74, 0.19, 0.22, 0.15, 0.88] },
  { id: "v6", title: "SQL/PGQ Graph Bridge", cluster: "Graph", cosine: 0.895, hops: 1, recency: 0.94, embedding: [0.35, 0.41, 0.88, 0.79, 0.62, 0.19] },
  { id: "v7", title: "PageRank CSR Analytics", cluster: "Graph", cosine: 0.862, hops: 2, recency: 0.81, embedding: [0.41, 0.36, 0.81, 0.75, 0.58, 0.22] },
  { id: "v8", title: "Strict-Append Event Log", cluster: "SQL/Opt", cosine: 0.831, hops: 3, recency: 0.76, embedding: [0.71, 0.68, 0.23, 0.28, 0.21, 0.82] },
];

function safeParseJson<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function formatCell(v: unknown): string {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return JSON.stringify(v);
}

function projectCandidatesWithRust(seeds: Omit<VectorCandidate, "x" | "y">[]): VectorCandidate[] {
  const raw = HawDb.projectEmbeddings2d(JSON.stringify(seeds.map((s) => s.embedding)));
  const coords = safeParseJson<[number, number][]>(raw);
  return seeds.map((s, idx) => {
    const pt = coords && coords[idx] ? coords[idx] : [0.5, 0.5];
    return {
      ...s,
      x: typeof pt[0] === "number" && Number.isFinite(pt[0]) ? pt[0] : 0.5,
      y: typeof pt[1] === "number" && Number.isFinite(pt[1]) ? pt[1] : 0.5,
    };
  });
}

function layoutGraphNodes(
  rawNodes: { id: string; label: string; title: string }[],
  edges: GraphEdgeItem[]
): GraphNodeItem[] {
  const deg = new Map<string, number>();
  for (const e of edges) {
    deg.set(e.source, (deg.get(e.source) ?? 0) + 1);
    deg.set(e.target, (deg.get(e.target) ?? 0) + 1);
  }
  const labelCommunities = new Map<string, number>();
  let nextComm = 1;
  const count = Math.max(rawNodes.length, 1);
  return rawNodes.map((n, idx) => {
    if (!labelCommunities.has(n.label)) {
      labelCommunities.set(n.label, nextComm++);
    }
    const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
    const radius = count <= 4 ? 0.3 : 0.36;
    const degree = deg.get(n.id) ?? 0;
    const pr = Math.min(0.98, 0.45 + degree * 0.16);
    return {
      id: n.id,
      label: n.label,
      title: n.title,
      pageRank: pr,
      community: labelCommunities.get(n.label) ?? 1,
      x: 0.5 + Math.cos(angle) * radius,
      y: 0.5 + Math.sin(angle) * radius,
    };
  });
}

export function createWorkspaceStore() {
  const dbPath = signal(":memory:");
  const dbPathInput = signal(":memory:");
  const durability = signal<"SyncOnEveryWrite" | "SyncOnCheckpoint">("SyncOnEveryWrite");
  const connected = signal(false);
  const statusMessage = signal("Initializing embedded HawDB engine...");
  const errorMessage = signal<string | null>(null);
  const commitEpoch = signal(0);
  const epochHistory = signal<number[]>([0]);

  const activeTab = signal<MainTab>("dashboard");
  const relationalSubTab = signal<RelationalSubTab>("data");

  const branches = signal<BranchItem[]>([
    { id: "main", name: "main", parent: "-", baseRevision: 0, status: "active" },
  ]);
  const activeBranchId = signal<string>("main");

  const tables = signal<TableSchema[]>([]);
  const vectorColumns = signal<VectorColumnMeta[]>([]);
  const selectedTableName = signal<string>("");
  const rowFilter = signal("");

  const sqlQuery = signal(
    "SELECT doc_id, title, cluster, embedding_dim, updated_epoch FROM knowledge_documents ORDER BY updated_epoch DESC LIMIT 25;"
  );
  const sqlResult = signal<QueryResultView | null>(null);

  const cypherQuery = signal(
    "MATCH (a)-[r]->(b) RETURN labels(a) AS src_label, a.title AS source, type(r) AS rel, labels(b) AS dst_label, b.name AS target LIMIT 25"
  );
  const cypherResult = signal<QueryResultView | null>(null);

  const graphNodes = signal<GraphNodeItem[]>([]);
  const graphEdges = signal<GraphEdgeItem[]>([]);
  const selectedGraphNodeId = signal<string>("");
  const sizeByPageRank = signal(true);
  const colorByLouvain = signal(false);

  // Vector Studio interactive ScoringSpec controls
  const vectorCandidates = signal<VectorCandidate[]>(projectCandidatesWithRust(BASE_VECTOR_SEEDS));
  const selectedVectorId = signal<string>("v1");
  const weightVector = signal(0.6);
  const weightGraph = signal(0.25);
  const weightRecency = signal(0.15);
  const topK = signal(6);
  const vectorClusterFilter = signal("ALL");

  const queryLogs = signal<QueryLogEntry[]>([]);
  let nextLogId = 1;

  function appendLog(
    kind: QueryLogEntry["kind"],
    statement: string,
    elapsedMs: number,
    rows: number,
    ok: boolean,
    detail: string
  ) {
    queryLogs.update((prev) =>
      [
        {
          id: nextLogId++,
          kind,
          statement: statement.replace(/\s+/g, " ").trim().slice(0, 140),
          elapsedMs,
          rows,
          ok,
          detail,
        },
        ...prev,
      ].slice(0, 20)
    );
  }

  function applySnapshot(snap: RawCatalogSnapshot) {
    if (snap.error) {
      errorMessage.set(snap.error);
      return;
    }
    connected.set(Boolean(snap.connected));
    if (snap.path) dbPath.set(snap.path);
    const ep = snap.commit_epoch ?? 0;
    commitEpoch.set(ep);
    epochHistory.update((hist) => {
      if (hist.length > 0 && hist[hist.length - 1] === ep) return hist;
      return [...hist, ep].slice(-12);
    });

    const parsedTables: TableSchema[] = (snap.tables ?? []).map((t) => {
      const cols: ColumnDef[] = t.columns.map((c) => ({
        name: c.name,
        type: c.data_type,
        nullable: c.nullable,
        defaultValue: c.default_value,
        primaryKey: c.primary_key,
      }));
      const rows: Record<string, string>[] = t.sample_rows.map((r) => {
        const obj: Record<string, string> = {};
        cols.forEach((col, i) => {
          obj[col.name] = formatCell(r[i]);
        });
        return obj;
      });
      return {
        name: t.name,
        storageMode: t.storage_mode || "standard",
        rowCount: t.row_count,
        columns: cols,
        rows,
      };
    });
    tables.set(parsedTables);

    if (
      parsedTables.length > 0 &&
      !parsedTables.some((t) => t.name === selectedTableName())
    ) {
      selectedTableName.set(parsedTables[0].name);
    } else if (parsedTables.length === 0) {
      selectedTableName.set("");
    }

    vectorColumns.set(
      (snap.vector_columns ?? []).map((v) => ({
        tableName: v.table_name,
        columnName: v.column_name,
        dimensions: v.dimensions,
        indexType: v.index_type,
      }))
    );

    const parsedEdges: GraphEdgeItem[] = (snap.graph_edges ?? []).map((e) => ({
      source: e.source,
      target: e.target,
      relType: e.rel_type,
    }));
    graphEdges.set(parsedEdges);

    const laidOutNodes = layoutGraphNodes(snap.graph_nodes ?? [], parsedEdges);
    graphNodes.set(laidOutNodes);
    if (
      laidOutNodes.length > 0 &&
      !laidOutNodes.some((n) => n.id === selectedGraphNodeId())
    ) {
      selectedGraphNodeId.set(laidOutNodes[0].id);
    }
  }

  function refreshCatalog() {
    const raw = HawDb.inspectCatalog();
    const snap = safeParseJson<RawCatalogSnapshot>(raw);
    if (!snap) {
      errorMessage.set("Failed to parse catalog snapshot from HawDB.");
      return;
    }
    applySnapshot(snap);
  }

  function connectDatabase(path?: string) {
    const target = (path ?? dbPathInput()).trim() || ":memory:";
    errorMessage.set(null);
    const raw = HawDb.openDatabase(target, durability());
    const info = safeParseJson<{
      path?: string;
      commit_epoch?: number;
      is_memory?: boolean;
      error?: string;
    }>(raw);

    if (!info || info.error) {
      const err = info?.error ?? "Unknown error opening HawDB";
      errorMessage.set(err);
      statusMessage.set(`Connection failed: ${err}`);
      appendLog("ENGINE", `OPEN ${target}`, 0, 0, false, err);
      return;
    }

    dbPath.set(info.path ?? target);
    dbPathInput.set(info.path ?? target);
    connected.set(true);
    statusMessage.set(`Connected to ${info.path ?? target} (${durability()})`);
    appendLog("ENGINE", `OPEN ${info.path ?? target}`, 0.5, 0, true, "Connected");
    refreshCatalog();
  }

  function seedSampleData() {
    errorMessage.set(null);
    const raw = HawDb.seedSampleWorkspace();
    const snap = safeParseJson<RawCatalogSnapshot>(raw);
    if (!snap || snap.error) {
      const err = snap?.error ?? "Failed to seed workspace";
      errorMessage.set(err);
      appendLog("ENGINE", "SEED SAMPLE WORKSPACE", 0, 0, false, err);
      return;
    }
    applySnapshot(snap);
    statusMessage.set(
      `Seeded live HawDB workspace (${snap.tables?.length ?? 0} tables, ${snap.graph_nodes?.length ?? 0} graph nodes)`
    );
    appendLog(
      "ENGINE",
      "SEED SAMPLE WORKSPACE",
      1.2,
      (snap.tables?.length ?? 0) + (snap.graph_nodes?.length ?? 0),
      true,
      "Seeded live SQL + Graph data"
    );
  }

  function runSql(statement?: string) {
    const stmt = (statement ?? sqlQuery()).trim();
    if (!stmt) return;
    errorMessage.set(null);
    const raw = HawDb.querySql(stmt);
    const res = safeParseJson<RawQueryResponse>(raw);
    if (!res || res.error) {
      const err = res?.error ?? "SQL execution failed";
      sqlResult.set({
        kind: "sql",
        query: stmt,
        columns: [],
        rows: [],
        affectedRows: 0,
        elapsedMs: 0,
        error: err,
      });
      errorMessage.set(err);
      appendLog("SQL", stmt, 0, 0, false, err);
      return;
    }
    const cols = res.columns ?? [];
    const rows = (res.rows ?? []).map((r) => r.map(formatCell));
    const elapsed = res.elapsed_ms ?? 0;
    sqlResult.set({
      kind: "sql",
      query: stmt,
      columns: cols,
      rows,
      affectedRows: res.affected_rows ?? rows.length,
      elapsedMs: elapsed,
      error: null,
    });
    statusMessage.set(`SQL OK (${rows.length} rows in ${elapsed.toFixed(2)} ms)`);
    appendLog("SQL", stmt, elapsed, rows.length, true, `${rows.length} rows`);
    refreshCatalog();
  }

  function runCypher(statement?: string) {
    const stmt = (statement ?? cypherQuery()).trim();
    if (!stmt) return;
    errorMessage.set(null);
    const raw = HawDb.queryCypher(stmt, "{}");
    const res = safeParseJson<RawQueryResponse>(raw);
    if (!res || res.error) {
      const err = res?.error ?? "Cypher execution failed";
      cypherResult.set({
        kind: "cypher",
        query: stmt,
        columns: [],
        rows: [],
        affectedRows: 0,
        elapsedMs: 0,
        error: err,
      });
      errorMessage.set(err);
      appendLog("CYPHER", stmt, 0, 0, false, err);
      return;
    }
    const cols = res.columns ?? [];
    const rows = (res.rows ?? []).map((r) => r.map(formatCell));
    const elapsed = res.elapsed_ms ?? 0;
    cypherResult.set({
      kind: "cypher",
      query: stmt,
      columns: cols,
      rows,
      affectedRows: res.affected_rows ?? rows.length,
      elapsedMs: elapsed,
      error: null,
    });
    statusMessage.set(`Cypher OK (${rows.length} rows in ${elapsed.toFixed(2)} ms)`);
    appendLog("CYPHER", stmt, elapsed, rows.length, true, `${rows.length} rows`);
    refreshCatalog();
  }

  function createTable(name: string, firstColName: string, firstColType: string) {
    const safeTable = name.trim().replace(/[^a-zA-Z0-9_]/g, "");
    const safeCol = firstColName.trim().replace(/[^a-zA-Z0-9_]/g, "") || "id";
    const safeType = firstColType.trim() || "TEXT";
    if (!safeTable) return;
    const ddl = `CREATE TABLE "${safeTable}" ("${safeCol}" ${safeType} NOT NULL PRIMARY KEY, "created_at" TEXT);`;
    runSql(ddl);
    selectedTableName.set(safeTable);
  }

  function addColumn(tableName: string, col: ColumnDef) {
    errorMessage.set(null);
    const raw = HawDb.alterTableColumn(
      JSON.stringify({
        table: tableName,
        action: "add",
        column_name: col.name,
        data_type: col.type,
        nullable: col.nullable,
        default_expr: col.defaultValue,
      })
    );
    const res = safeParseJson<RawQueryResponse>(raw);
    if (res?.error) {
      errorMessage.set(res.error);
      appendLog("DDL", `ALTER TABLE ${tableName} ADD COLUMN ${col.name}`, 0, 0, false, res.error);
      return;
    }
    appendLog("DDL", `ALTER TABLE ${tableName} ADD COLUMN ${col.name} ${col.type}`, res?.elapsed_ms ?? 0, 0, true, "Column added");
    refreshCatalog();
  }

  function renameColumn(tableName: string, oldName: string, newName: string) {
    errorMessage.set(null);
    const raw = HawDb.alterTableColumn(
      JSON.stringify({
        table: tableName,
        action: "rename",
        column_name: oldName,
        new_name: newName,
      })
    );
    const res = safeParseJson<RawQueryResponse>(raw);
    if (res?.error) {
      errorMessage.set(res.error);
      appendLog("DDL", `ALTER TABLE ${tableName} RENAME ${oldName} -> ${newName}`, 0, 0, false, res.error);
      return;
    }
    appendLog("DDL", `ALTER TABLE ${tableName} RENAME ${oldName} -> ${newName}`, res?.elapsed_ms ?? 0, 0, true, "Column renamed");
    refreshCatalog();
  }

  function dropColumn(tableName: string, colName: string) {
    errorMessage.set(null);
    const raw = HawDb.alterTableColumn(
      JSON.stringify({ table: tableName, action: "drop", column_name: colName })
    );
    const res = safeParseJson<RawQueryResponse>(raw);
    if (res?.error) {
      errorMessage.set(res.error);
      appendLog("DDL", `ALTER TABLE ${tableName} DROP COLUMN ${colName}`, 0, 0, false, res.error);
      return;
    }
    appendLog("DDL", `ALTER TABLE ${tableName} DROP COLUMN ${colName}`, res?.elapsed_ms ?? 0, 0, true, "Column dropped");
    refreshCatalog();
  }

  function insertRow(tableName: string, values: Record<string, string>) {
    const tbl = tables().find((t) => t.name === tableName);
    if (!tbl) return;
    const cols: string[] = [];
    const vals: string[] = [];
    for (const c of tbl.columns) {
      const rawVal = (values[c.name] ?? "").trim();
      if (!rawVal && c.nullable) continue;
      cols.push(`"${c.name}"`);
      const upper = c.type.toUpperCase();
      if (upper.includes("INT") || upper.includes("FLOAT") || upper.includes("DOUBLE") || upper.includes("REAL")) {
        vals.push(rawVal || "0");
      } else {
        vals.push(`'${rawVal.replace(/'/g, "''")}'`);
      }
    }
    if (cols.length === 0) return;
    runSql(`INSERT INTO "${tableName}" (${cols.join(", ")}) VALUES (${vals.join(", ")});`);
  }

  function createBranch(name: string) {
    const parent = activeBranch();
    const branchName = name.trim() || `agent/branch-${commitEpoch()}`;
    const raw = HawDb.createBranch(parent.name, branchName, `req-${Date.now()}`);
    const res = safeParseJson<RawQueryResponse>(raw);
    const note = res?.error ? `Note: ${res.error}` : "Branch created in HawDB";
    appendLog("DDL", `CREATE BRANCH ${branchName} FROM ${parent.name}`, res?.elapsed_ms ?? 0, 0, !res?.error, note);
    const id = branchName;
    branches.update((list) => [
      ...list,
      { id, name: branchName, parent: parent.name, baseRevision: commitEpoch(), status: res?.error ? "local-only" : "active" },
    ]);
    activeBranchId.set(id);
    refreshCatalog();
  }

  function switchBranch(id: string) {
    const raw = HawDb.useBranch(id);
    const res = safeParseJson<RawQueryResponse>(raw);
    activeBranchId.set(id);
    appendLog("DDL", `USE BRANCH '${id}'`, res?.elapsed_ms ?? 0, 0, !res?.error, res?.error ?? "Switched");
    refreshCatalog();
  }

  const activeBranch = () =>
    branches().find((b) => b.id === activeBranchId()) ?? branches()[0];

  const selectedTable = (): TableSchema | null =>
    tables().find((t) => t.name === selectedTableName()) ?? tables()[0] ?? null;

  const totalRows = () => tables().reduce((acc, t) => acc + t.rowCount, 0);

  const rankedVectors = () => {
    const wv = weightVector();
    const wg = weightGraph();
    const wr = weightRecency();
    const filter = vectorClusterFilter();
    return vectorCandidates()
      .filter((c) => filter === "ALL" || c.cluster === filter)
      .map((c) => {
        const graphScore = 1 / (1 + c.hops * 0.45);
        const score = wv * c.cosine + wg * graphScore + wr * c.recency;
        return { ...c, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, topK());
  };

  // Boot real embedded HawDB (:memory:) and seed live SQL + Graph data immediately
  connectDatabase(":memory:");
  if (tables().length === 0) {
    seedSampleData();
  }

  return {
    dbPath,
    dbPathInput,
    durability,
    connected,
    statusMessage,
    errorMessage,
    commitEpoch,
    epochHistory,
    activeTab,
    relationalSubTab,
    branches,
    activeBranchId,
    activeBranch,
    tables,
    vectorColumns,
    selectedTableName,
    selectedTable,
    totalRows,
    rowFilter,
    sqlQuery,
    sqlResult,
    cypherQuery,
    cypherResult,
    graphNodes,
    graphEdges,
    selectedGraphNodeId,
    sizeByPageRank,
    colorByLouvain,
    vectorCandidates,
    rankedVectors,
    selectedVectorId,
    weightVector,
    weightGraph,
    weightRecency,
    topK,
    vectorClusterFilter,
    queryLogs,
    connectDatabase,
    refreshCatalog,
    seedSampleData,
    runSql,
    runCypher,
    createTable,
    addColumn,
    renameColumn,
    dropColumn,
    insertRow,
    createBranch,
    switchBranch,
  };
}

export type WorkspaceStore = ReturnType<typeof createWorkspaceStore>;
