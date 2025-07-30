import { SQLDatabase } from 'encore.dev/storage/sqldb';

export const amenitiesDB = new SQLDatabase("amenities", {
  migrations: "./migrations",
});
