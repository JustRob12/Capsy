// The web version is only for previewing screens, so it uses the browser's own storage.
export type Change = { kind: string; id: string; json: string | null };
const PREFIX = 'capsy:';

export const readAll = () => {
  if (typeof localStorage === 'undefined') return [];
  return Object.keys(localStorage)
    .filter((k) => k.startsWith(PREFIX))
    .map((k) => {
      const [kind, id] = k.slice(PREFIX.length).split('/');
      return { kind, id, json: localStorage.getItem(k)! };
    });
};
export const write = (changes: Change[]) => {
  for (const c of changes)
    if (c.json === null) localStorage.removeItem(`${PREFIX}${c.kind}/${c.id}`);
    else localStorage.setItem(`${PREFIX}${c.kind}/${c.id}`, c.json);
};
