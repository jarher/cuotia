import { QueryTypes, type Sequelize } from 'sequelize'

type Migration = {
  name: string
  sql: string
}

const MIGRATIONS: Migration[] = [
  {
    name: '001-create-borrowers-and-loans',
    sql: `
      CREATE TABLE IF NOT EXISTS borrowers (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
        name VARCHAR(100) NOT NULL CHECK (char_length(btrim(name)) > 0),
        phone VARCHAR(20),
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE INDEX IF NOT EXISTS borrowers_user_id_idx ON borrowers (user_id);

      CREATE TABLE IF NOT EXISTS loans (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        borrower_id BIGINT NOT NULL REFERENCES borrowers (id) ON DELETE RESTRICT,
        scheme VARCHAR(10) NOT NULL CHECK (scheme IN ('simple', 'none')),
        principal NUMERIC(14,2) NOT NULL CHECK (principal > 0),
        loan_date DATE NOT NULL,
        status VARCHAR(10) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paid')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE INDEX IF NOT EXISTS loans_borrower_id_idx ON loans (borrower_id);
    `,
  },
]

export async function migrateDomain(sequelize: Sequelize): Promise<void> {
  await sequelize.query(
    `CREATE TABLE IF NOT EXISTS domain_migrations (
       name TEXT PRIMARY KEY,
       applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
     )`,
    { type: QueryTypes.RAW },
  )

  for (const migration of MIGRATIONS) {
    const applied = await sequelize.query<{ name: string }>(
      'SELECT name FROM domain_migrations WHERE name = $name',
      { type: QueryTypes.SELECT, bind: { name: migration.name } },
    )

    if (applied.length > 0) {
      continue
    }

    await sequelize.transaction(async (transaction) => {
      await sequelize.query(migration.sql, { type: QueryTypes.RAW, transaction })
      await sequelize.query('INSERT INTO domain_migrations (name) VALUES ($name)', {
        type: QueryTypes.RAW,
        bind: { name: migration.name },
        transaction,
      })
    })
  }
}
