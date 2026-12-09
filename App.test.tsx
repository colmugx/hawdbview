import { expect, open, test } from "nsh/test";

test("connects to real HawDB and navigates across Dashboard, Relational, Vector, and Graph views", async () => {
  const app = await open("./App.tsx", {
    width: 1280,
    height: 800,
    platform: "macos",
  });

  await app.waitFor("Commit Epoch");
  expect(app.shows("HawDB Engine Connection")).toBe(true);
  expect(app.shows("Agent Copy-on-Write Branches")).toBe(true);

  await app.press("Relational (SQL)");
  await app.waitFor("Structure / Columns");
  expect(app.shows("Table Rows")).toBe(true);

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
