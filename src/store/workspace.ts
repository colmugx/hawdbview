import { computed, signal } from "nsh";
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
  storageMode: "standard" | "strict_append";
  rowCount: number;
  columns: ColumnDef[];
  rows: Record<string, string>[];
}

export interface BranchItem {
  id: string;
  name: string;
  parent: string;
  baseRevision: number;
  walKb: number;
}

export interface VectorCandidate {
  id: string;
  title: string;
  cluster: string;
  cosine: number;
  hops: number;
  recency: number;
}

export interface GraphNodeItem {
  id: string;
  label: "Note" | "Entity" | "Agent" | "Session";
  title: string;
  pageRank: number;
  community: number;
}

const INITIAL_TABLES: TableSchema[] = [
  {
    name: "knowledge_documents",
    storageMode: "standard",
    rowCount: 3240,
    columns: [
      { name: "doc_id", type: "UUID", nullable: false, defaultValue: "gen_random_uuid()", primaryKey: true },
      { name: "title", type: "TEXT", nullable: false, defaultValue: "", primaryKey: false },
      { name: "embedding_dim", type: "INTEGER", nullable: false, defaultValue: "768", primaryKey: false },
      { name: "updated_epoch", type: "BIGINT", nullable: false, defaultValue: "1482", primaryKey: false },
    ],
    rows: [
      { doc_id: "8f31a9c0-11b4", title: "Cascades Optimizer Rules", embedding_dim: "768", updated_epoch: "1479" },
      { doc_id: "2c90d4e2-7a01", title: "RaBitQ 4-bit Vector Spec", embedding_dim: "768", updated_epoch: "1480" },
      { doc_id: "9b14e7f1-44c8", title: "CoW Branching Storage", embedding_dim: "768", updated_epoch: "1482" },
    ],
  },
  {
    name: "agent_events",
    storageMode: "strict_append",
    rowCount: 14820,
    columns: [
      { name: "stream_id", type: "TEXT", nullable: false, defaultValue: "", primaryKey: true },
      { name: "sequence", type: "BIGINT", nullable: false, defaultValue: "commit_sequence()", primaryKey: true },
      { name: "agent_id", type: "TEXT", nullable: false, defaultValue: "", primaryKey: false },
      { name: "event_type", type: "TEXT", nullable: false, defaultValue: "'observation'", primaryKey: false },
    ],
    rows: [
      { stream_id: "mem/core-01", sequence: "1041", agent_id: "planner-v2", event_type: "context_hydrate" },
      { stream_id: "mem/core-01", sequence: "1042", agent_id: "planner-v2", event_type: "graph_expand" },
    ],
  },
];

const INITIAL_BRANCHES: BranchItem[] = [
  { id: "br-main", name: "main", parent: "-", baseRevision: 0, walKb: 4820 },
  { id: "br-plan", name: "agent/plan-4f9a", parent: "main", baseRevision: 1478, walKb: 184 },
  { id: "br-rag", name: "agent/eval-rag-v2", parent: "main", baseRevision: 1480, walKb: 92 },
];

const VECTOR_CANDIDATES: VectorCandidate[] = [
  { id: "vec_1", title: "CoW Branch Snapshot", cluster: "Branch", cosine: 0.964, hops: 1, recency: 0.95 },
  { id: "vec_2", title: "RaBitQ 4-bit Quantizer", cluster: "Vector", cosine: 0.931, hops: 1, recency: 0.88 },
  { id: "vec_3", title: "DiskANN Vamana Graph", cluster: "Vector", cosine: 0.912, hops: 2, recency: 0.90 },
  { id: "vec_4", title: "Cascades Optimizer", cluster: "SQL/Opt", cosine: 0.874, hops: 2, recency: 0.82 },
];

const GRAPH_NODES: GraphNodeItem[] = [
  { id: "n1", label: "Note", title: "HawDB Context Layer", pageRank: 0.94, community: 1 },
  { id: "n2", label: "Entity", title: "DiskANN Vamana", pageRank: 0.82, community: 2 },
  { id: "n3", label: "Entity", title: "CoW Agent Branch", pageRank: 0.88, community: 3 },
  { id: "n4", label: "Agent", title: "planner-v2", pageRank: 0.71, community: 3 },
];

export function createWorkspaceStore() {
  const dbPath = signal("./knowledge.hawdb");
  const durability = signal<"SyncOnEveryWrite" | "SyncOnCheckpoint">("SyncOnEveryWrite");
  const commitEpoch = signal(1482);
  const activeTab = signal<MainTab>("dashboard");
  const relationalSubTab = signal<RelationalSubTab>("data");

  const branches = signal<BranchItem[]>(INITIAL_BRANCHES);
  const activeBranchId = signal<string>(INITIAL_BRANCHES[0].id);

  const tables = signal<TableSchema[]>(INITIAL_TABLES);
  const selectedTableName = signal<string>("knowledge_documents");
  const sqlQuery = signal("SELECT doc_id, title, updated_epoch FROM knowledge_documents LIMIT 25;");
  const cypherQuery = signal("MATCH (n:Note)-[r:MENTIONS]->(e:Entity) RETURN n, r, e LIMIT 25");

  const sizeByPageRank = signal(true);
  const colorByLouvain = signal(false);

  const activeBranch = computed(
    () => branches().find((b) => b.id === activeBranchId()) ?? branches()[0]
  );
  const selectedTable = computed(
    () => tables().find((t) => t.name === selectedTableName()) ?? tables()[0]
  );

  function addColumn(tableName: string, col: ColumnDef) {
    HawDb.alterTableColumn(
      JSON.stringify({
        table: tableName,
        action: "add",
        column_name: col.name,
        data_type: col.type,
        nullable: col.nullable,
        default_expr: col.defaultValue,
      })
    );
    tables.update((all) =>
      all.map((t) =>
        t.name === tableName
          ? {
              ...t,
              columns: [...t.columns, col],
              rows: t.rows.map((r) => ({ ...r, [col.name]: col.defaultValue || "NULL" })),
            }
          : t
      )
    );
    commitEpoch.update((ep) => ep + 1);
  }

  function dropColumn(tableName: string, colName: string) {
    HawDb.alterTableColumn(
      JSON.stringify({ table: tableName, action: "drop", column_name: colName })
    );
    tables.update((all) =>
      all.map((t) =>
        t.name === tableName
          ? { ...t, columns: t.columns.filter((c) => c.name !== colName) }
          : t
      )
    );
    commitEpoch.update((ep) => ep + 1);
  }

  function createBranch(name: string) {
    const parent = activeBranch();
    const id = `br-${Math.random().toString(16).slice(2, 7)}`;
    const branchName = name.trim() || `agent/${id.slice(-4)}`;
    HawDb.createBranch(parent.name, branchName, `req-${Date.now()}`);
    branches.update((list) => [
      ...list,
      { id, name: branchName, parent: parent.name, baseRevision: commitEpoch(), walKb: 4 },
    ]);
    activeBranchId.set(id);
  }

  function switchBranch(id: string) {
    HawDb.useBranch(id);
    activeBranchId.set(id);
  }

  return {
    dbPath,
    durability,
    commitEpoch,
    activeTab,
    relationalSubTab,
    branches,
    activeBranchId,
    activeBranch,
    tables,
    selectedTableName,
    selectedTable,
    sqlQuery,
    cypherQuery,
    sizeByPageRank,
    colorByLouvain,
    vectorCandidates: VECTOR_CANDIDATES,
    graphNodes: GRAPH_NODES,
    addColumn,
    dropColumn,
    createBranch,
    switchBranch,
  };
}

export type WorkspaceStore = ReturnType<typeof createWorkspaceStore>;
