/* ============================================================================
   Cartesian Art: the ready-made pictures and models that were deleted
   ----------------------------------------------------------------------------
   They ship with the page, so deleting one is a note that it is not wanted.
   The admin's note is kept with the puzzles and holds for everybody; anybody
   else's holds in their own browser. Either can be taken back.
   ========================================================================== */
import { db } from "/firebase-init.js";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { isAdminUser } from "./puzzles.js";

const MINE = "ca-removed-v1", ALL = "ca-removed-all-v1";
const read = (k) => { try { const v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? v : []; } catch { return []; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* not kept */ } };
const note = () => doc(db, "cartesianArt", "removed-presets"); // no createdAt, so it is never listed as a puzzle

let everybody = read(ALL), mine = read(MINE);
export const isRemoved = (id) => everybody.includes(id) || mine.includes(id);
/** Those the person here may bring back. */
export const canRestore = (kind) => (isAdminUser() ? [...everybody, ...mine] : mine).some((id) => id.startsWith("3d:") === (kind === "3d"));

/** Ask what the admin has deleted. What was known last time holds until then. */
export async function loadRemoved() {
  try {
    const d = await getDoc(note());
    everybody = (d.exists() && d.data().ids) || [];
    write(ALL, everybody);
  } catch { /* signed out or offline: as it was */ }
}
export async function removePreset(id) {
  if (!isAdminUser()) { mine = [...new Set([...mine, id])]; return write(MINE, mine); }
  await loadRemoved();
  const ids = [...new Set([...everybody, id])];
  await setDoc(note(), { ids });
  write(ALL, (everybody = ids));
}
export async function restorePresets(kind) {
  const keep = (id) => id.startsWith("3d:") !== (kind === "3d");
  write(MINE, (mine = mine.filter(keep)));
  if (!isAdminUser() || everybody.every(keep)) return;
  const ids = everybody.filter(keep);
  await setDoc(note(), { ids });
  write(ALL, (everybody = ids));
}
