# HawDB Studio (`hawdbview`)

A native desktop database manager purpose-built for [HawDB](https://github.com/nowledge-co/hawdb) using [Native Shell (NSH)](https://github.com/longbridge/nsh) (`mixed` mode: TSX UI + embedded Rust `ext/hawdb-native` crate).

## Why Native Shell + Embedded Rust?
HawDB is a single-process embedded multi-model engine combining PostgreSQL-dialect SQL, Cypher property graphs, DiskANN/RaBitQ vector projections, BM25 lexical search, and copy-on-write agent branches. Traditional SQL drivers only expose one slice of the engine. By embedding `hawdb = "0.42.0"` directly inside `ext/hawdb-native`, HawDB Studio speaks to the canonical snapshot, optimizer, projections, and branch catalog natively.

## Features
1. **Multi-Model Engine Dashboard**: Commit epoch, projection sync lag, WAL durability policy (`SyncOnEveryWrite` / `SyncOnCheckpoint`), Read/Payload budget status, multi-model latency/storage overview, and Copy-on-Write branch lineage.
2. **TablePro-Style Relational Manager (PostgreSQL SQL & SQL/PGQ)**:
   - Database / Branch / Table / `strict_append` Stream explorer
   - Editable data grid with staged pending changes (`Commit` / `Discard`), quick filter, and row inspector
   - **Column Structure Designer**: Add, rename, alter type/nullability, and drop columns with live PostgreSQL DDL preview
   - **SQL & SQL/PGQ Console**: Parameterized SQL, `GRAPH_TABLE`, and Cascades `EXPLAIN` plan viewer
3. **Milvus-Inspired Vector Studio**:
   - DiskANN (Vamana) + RaBitQ (1-bit / 4-bit) projection status
   - 2D PCA embedding space projection (computed natively in Rust) + Top-K neighbor ranking
   - `retrieve_knowledge` `ScoringSpec` rerank weight controls
4. **Graph Explorer (Cypher + Analytics)**:
   - Interactive knowledge graph explorer with PageRank sizing, Louvain community coloring, and `shortestPath` highlighting
   - Cypher query bar and live node/edge property inspector

## Quick Start

```bash
# Install Native Shell CLI
curl -fsSL https://nsh.dev/install.sh | sh

# Type-check Rust bridge + TSX UI
nsh check

# Bundle & run headless tests
nsh build
nsh test

# Launch native desktop app
nsh run --target macos   # or --target gpui / linux / windows / web
```

## Interactive Browser Preview
Open `preview/index.html` directly in any browser to explore the high-fidelity visual prototype with sample multi-model data.
