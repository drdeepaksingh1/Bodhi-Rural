export type CategoryBranch = { parent_id: string | null };

export function belongsToCategory(id: string | null, root: string, byId: ReadonlyMap<string, CategoryBranch>) {
  const visited = new Set<string>();
  while (id && !visited.has(id)) {
    if (id === root) return true;
    visited.add(id);
    id = byId.get(id)?.parent_id ?? null;
  }
  return false;
}

