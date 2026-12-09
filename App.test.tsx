import { expect, open, test } from "nsh/test";

test("navigates across Dashboard, Relational, Vector, and Graph views", async () => {
  const app = await open("./App.tsx", {
    width: 1280,
    height: 800,
    platform: "macos",
  });

  await app.waitFor("Commit Epoch");
  expect(app.shows("Agent Copy-on-Write Branches")).toBe(true);

  await app.press("Relational (SQL)");
  await app.waitFor("Structure / Columns");

  await app.press("Structure / Columns");
  await app.waitFor("Column Definitions");

  await app.press("Vector Studio");
  await app.waitFor("2D Embedding Space Projection (PCA)");

  await app.press("Graph Explorer");
  await app.waitFor("Interactive Graph Nodes");
});
