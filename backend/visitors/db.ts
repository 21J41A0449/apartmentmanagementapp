import { SQLDatabase } from 'encore.dev/storage/sqldb';

export const visitorsDB = new SQLDatabase("visitors", {
  migrations: "./migrations",
});
