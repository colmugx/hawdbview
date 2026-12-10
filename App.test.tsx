import { expect, open, test } from "nsh/test";

test("renders native 3-pane Finder/TablePro layout and navigates Data, Structure, SQL, Vector, and Graph", async () => {
  const app = await open("./App.tsx", {
    width: 1240,
    height: 820,
    platform: "macos",
  });

  await app.waitFor("HawDB Studio");
  expect(app.shows("LOCATIONS")).toBe(true);
  expect(app.shows("TABLES")).toBe(true);
  expect(app.shows("Row Inspector")).toBe(true);
  expect(app.shows("Row Details")).toBe(true);
  expect(app.shows("System Metadata")).toBe(true);

  await app.press("Structure");
  await app.waitFor("Add Column:");

  await app.press("SQL");
  await app.waitFor("Run Query");
  expect(app.shows("Import .sql…")).toBe(true);

  await app.press("Vector");
  await app.waitFor("2D Embedding Space Projection (PCA)");

  await app.press("Graph");
  await app.waitFor("Run Cypher");
});
