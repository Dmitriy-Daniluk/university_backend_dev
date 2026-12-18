-- Down migration for schema
DROP TABLE IF EXISTS transactions;
DROP TABLE IF EXISTS leads;
DROP TABLE IF EXISTS calendar_events;
DROP TABLE IF EXISTS tasks;
DROP TABLE IF EXISTS projects;
DROP TABLE IF EXISTS clients;
DROP TABLE IF EXISTS users;