import { SQLDatabase } from 'encore.dev/storage/sqldb';

export const complaintsDB = new SQLDatabase("complaints", {
  migrations: "./migrations",
});
