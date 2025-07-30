import { SQLDatabase } from 'encore.dev/storage/sqldb';

export const emergencyDB = new SQLDatabase("emergency", {
  migrations: "./migrations",
});
