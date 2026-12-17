/* A tool that lives on the side rail, opened from the canvas. The rail opens it
   when it is there (one panel, the rail's own); where it is not (inside a
   workbook, or hidden from students) the same component gets a panel here. */

import { openPanel, needCss } from "/utils/components/workbook/panels.js";

const until = async (find, ms = 12000) => {
  for (let t = 0; t < ms; t += 100) {
    const hit = find();
    if (hit) return hit;
    await new Promise((r) => setTimeout(r, 100));
  }
  return null;
};

async function ensure(id, find, own) {
  if (!find()) {
    const ask = new CustomEvent("wb-ensure-tool", { detail: { id, done: null } });
    document.dispatchEvent(ask);
    await ask.detail.done;
  }
  if (!find()) await own();
}

// by its address: the site's tooltips take the title off it
const graphFrame = () => document.querySelector('.wb-panel iframe[src*="cartesian-art/?embed=graph"]');
/** Is the Graph tool open? */
export const graphOpen = () => !!graphFrame();

/** Put rows on the Graph tool, in place of the ones sent before. The learner's own rows stay. */
export async function sendToGraph(rows, { open = true } = {}) {
  if (!open && !graphFrame()) return false;
  await ensure("graph", graphFrame, async () => {
    needCss("/utils/components/workbook.css");
    const panel = openPanel({ title: "Graph", size: { w: 980, h: 640 } });
    panel.body.classList.add("wb-panel__body--bare");
    const f = document.createElement("iframe");
    f.src = "/prep-math/activity/cartesian-art/?embed=graph";
    f.title = "Graph";
    f.style.cssText = "display:block;width:100%;height:100%;min-height:420px;border:0;background:#fffdf8";
    panel.body.appendChild(f);
  });
  // the grapher is a page of its own: it has to load (and let this student in) first
  const graph = await until(() => { try { return graphFrame()?.contentWindow?.caGraph; } catch { return null; } }, 25000);
  if (!graph) return false;
  graph.receive(JSON.parse(JSON.stringify(rows)), "algebra-moves");
  return true;
}

/** The moving grid, showing this matrix (and, for AX = B, the point to land on). */
export async function openMatrixGrid(show) {
  const find = () => document.querySelector(".wb-panel .mg");
  await ensure("matrixgrid", find, async () => {
    needCss("/utils/components/workbook.css");
    const { mountMatrixGrid } = await import("/utils/components/workbook/matrixgrid.js");
    const panel = openPanel({ title: "Moving grid", size: { w: 560, h: 660 } });
    panel.body.classList.add("wb-panel__body--bare", "wb-panel__body--scroll");
    mountMatrixGrid(panel.body);
  });
  const el = await until(() => find()?.__grid && find());
  el?.__grid.show(show);
}
