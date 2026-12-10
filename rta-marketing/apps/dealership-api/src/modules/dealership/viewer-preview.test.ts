import { test } from "node:test";
import assert from "node:assert/strict";
import { viewerPreview, viewerPreviewPaths } from "./viewer-preview.js";

void test("viewer preview is fictional and internally consistent", () => {
  const preview = viewerPreview();
  assert.equal(preview.metrics.leads, preview.stages.reduce((sum, stage) => sum + stage.count, 0));
  assert.equal(preview.metrics.funded, 2);
  assert.equal(preview.metrics.revenue, 61100);
  assert.equal(preview.metrics.grossProfit, 6300);
  assert.equal(preview.metrics.commission, 630);
  assert.equal(viewerPreviewPaths.has("/app/documents"), false);
  assert.equal(viewerPreviewPaths.has("/app/source-control"), false);
  assert.equal(viewerPreviewPaths.has("/app/configuration"), false);
  assert.ok(preview.sections.every(section => section.rows.every(row => row.length === section.columns.length)));
});
