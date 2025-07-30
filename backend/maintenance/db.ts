import { SQLDatabase } from 'encore.dev/storage/sqldb';

export const maintenanceDB = new SQLDatabase("maintenance", {
  migrations: "./migrations",
});
