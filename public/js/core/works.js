// One line about a saved work, for the list on the first page.
export function about(w, at) {
  const L = w.projects || [], p = L.find((x) => x.id === w.sel) || L[0], v = p && p.video, t = (w.settings || {}).topic || {};
  return { id: w.id, name: w.name, count: L.length, videos: L.filter((x) => x.video).length, layout: v ? v.layout : "", kind: p ? p.problem.kind : "", head1: (v && v.head1) || "", head2: (v && v.head2) || "", q: String((v && v.question) || (p && p.problem.title) || "").slice(0, 160), cls: t.cls || "", sub: t.sub || "", at };
}
