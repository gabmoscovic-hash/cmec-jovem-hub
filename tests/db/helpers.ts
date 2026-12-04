import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";

/**
 * Banco de TESTE isolado (nunca o banco real). Configure TEST_DATABASE_URL
 * apontando para um PostgreSQL descartável; o banco é recriado a cada execução.
 */
export const ADMIN_URL = process.env.TEST_DATABASE_ADMIN_URL ?? "postgresql://postgres@localhost:54329/postgres?host=/tmp/pg";
export const DB_NAME = "hub_test_auto";

export async function recriarBanco(): Promise<Client> {
  const admin = new Client({ connectionString: ADMIN_URL });
  await admin.connect();
  await admin.query(`drop database if exists ${DB_NAME} with (force)`);
  await admin.query(`create database ${DB_NAME}`);
  await admin.end();

  const url = ADMIN_URL.replace(/\/postgres(\?|$)/, `/${DB_NAME}$1`);
  const db = new Client({ connectionString: url });
  await db.connect();
  const raiz = join(__dirname, "..", "..");
  await db.query(readFileSync(join(raiz, "tests/db/supabase_stub.sql"), "utf8"));
  const pasta = join(raiz, "supabase/migrations");
  for (const arq of readdirSync(pasta).filter((f) => f.endsWith(".sql")).sort()) {
    await db.query(readFileSync(join(pasta, arq), "utf8"));
  }
  return db;
}

/** Cria uma usuária de teste com papel definido (como faria a administração). */
export async function criarUsuaria(db: Client, papel: string, nome: string, area: string | null = null): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    `insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), $1, jsonb_build_object('nome', $2::text)) returning id`,
    [`${nome.toLowerCase().replace(/\s/g, ".")}@teste.local`, nome],
  );
  const id = rows[0].id;
  await db.query(`update public.perfis set papel = $1, area = $3 where id = $2`, [papel, id, area]);
  return id;
}

/** Executa consultas como uma usuária autenticada (RLS ativa). */
export async function como<T>(db: Client, uid: string | null, fn: () => Promise<T>): Promise<T> {
  await db.query("begin");
  try {
    await db.query(`set local role ${uid ? "authenticated" : "anon"}`);
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid ?? ""]);
    const r = await fn();
    await db.query("commit");
    return r;
  } catch (e) {
    await db.query("rollback");
    throw e;
  }
}
