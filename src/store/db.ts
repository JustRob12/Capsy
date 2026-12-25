import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

const KEY = 'capsy.db.key';
let db: SQLiteDatabase | undefined;

const secret = () => {
  const options = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };
  const saved = SecureStore.getItem(KEY, options);
  if (saved) return saved;
  const made = [...Crypto.getRandomBytes(32)].map((b) => b.toString(16).padStart(2, '0')).join('');
  SecureStore.setItem(KEY, made, options);
  return made;
};

const open = () => {
  if (db) return db;
  const next = openDatabaseSync('capsy.db');
  // Without SQLCipher in the build, PRAGMA key does nothing and says nothing. Expo Go is the usual reason.
  if (next.getFirstSync('PRAGMA cipher_version')) next.execSync(`PRAGMA key = "x'${secret()}'"`);
  else if (!__DEV__) throw new Error('This build cannot encrypt its data.');
  next.execSync('PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS docs (kind TEXT NOT NULL, id TEXT NOT NULL, json TEXT NOT NULL, PRIMARY KEY (kind, id));');
  db = next;
  return next;
};

export type Change = { kind: string; id: string; json: string | null };

export const readAll = () => open().getAllSync<{ kind: string; id: string; json: string }>('SELECT kind, id, json FROM docs');
export const write = (changes: Change[]) => {
  const d = open();
  d.withTransactionSync(() => {
    for (const c of changes)
      if (c.json === null) d.runSync('DELETE FROM docs WHERE kind = ? AND id = ?', c.kind, c.id);
      else d.runSync('INSERT INTO docs (kind, id, json) VALUES (?, ?, ?) ON CONFLICT (kind, id) DO UPDATE SET json = excluded.json', c.kind, c.id, c.json);
  });
};
