# HawDB Studio — Design System & Motion Inventory

## Visual Direction
TablePro / TablePlus-grade native desktop precision tailored to HawDB's four unified surfaces:
- **Relational (PostgreSQL SQL / SQL-PGQ)**: `model-sql` semantic accent, high-density editable grid, staged-commit bar, column designer.
- **Vector Projections (DiskANN + RaBitQ)**: `model-vector` semantic accent, Milvus Attu-inspired 2D PCA embedding space & `retrieve_knowledge` rerank tuner.
- **Canonical Graph (Cypher + PageRank / Louvain)**: `model-graph` semantic accent, interactive graph explorer & property inspector.
- **Agent CoW Branches**: `model-branch` semantic accent, persistent top-bar branch & commit epoch switcher.

All presentation code consumes semantic theme tokens from `theme.json`.
