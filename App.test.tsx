import { expect, open, test } from "nsh/test";

test("connects to real HawDB, exposes Workspace & File I/O, and navigates all views", async () => {
  const app = await open("./App.tsx", {
    width: 1280,
    height: 800,
    platform: "macos",
  });

  await app.waitFor("Commit Epoch");
  expect(app.shows("HawDB Engine Connection & Workspace Manager")).toBe(true);
  expect(app.shows("Saved Workspaces & Directory Files")).toBe(true);
  expect(app.shows("Open Folder…")).toBe(true);

  await app.press("Relational (SQL)");
  await app.waitFor("Structure / Columns");
  expect(app.shows("Export CSV…")).toBe(true);

  await app.press("Structure / Columns");
  await app.waitFor("Column Definitions");
  expect(app.shows("Create New Table")).toBe(true);

  await app.press("Vector Studio");
  await app.waitFor("2D Embedding Space Projection (PCA)");
  expect(app.shows("Top-K Reranked Candidates")).toBe(true);

  await app.press("Graph Explorer");
  await app.waitFor("Interactive Graph Nodes");
  expect(app.shows("Interactive Graph Canvas")).toBe(true);
});
