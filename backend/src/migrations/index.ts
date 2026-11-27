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
  {
    name: '002-create-payments',
    sql: `
      ALTER TABLE loans ADD COLUMN IF NOT EXISTS paid_at DATE;

      CREATE TABLE IF NOT EXISTS payments (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        loan_id BIGINT NOT NULL REFERENCES loans (id) ON DELETE CASCADE,
        type VARCHAR(10) NOT NULL CHECK (type IN ('interest', 'capital')),
        amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
        paid_on DATE NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE INDEX IF NOT EXISTS payments_loan_id_idx ON payments (loan_id);
    `,
  },
  {
    name: '003-add-loan-due-date',
    sql: `
      ALTER TABLE loans ADD COLUMN IF NOT EXISTS due_date DATE;

      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'loans_due_date_check'
        ) THEN
          ALTER TABLE loans
            ADD CONSTRAINT loans_due_date_check
            CHECK (due_date IS NULL OR due_date > loan_date);
        END IF;
      END $$;
    `,
  },
  {
    name: '004-add-loan-interest-rate',
    sql: `
      ALTER TABLE loans ADD COLUMN IF NOT EXISTS interest_rate NUMERIC(5,2);

      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'loans_interest_rate_check'
        ) THEN
          ALTER TABLE loans
            ADD CONSTRAINT loans_interest_rate_check
            CHECK (
              (scheme = 'simple' AND interest_rate IS NOT NULL AND interest_rate > 0)
              OR (scheme = 'none' AND interest_rate IS NULL)
            );
        END IF;
      END $$;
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
