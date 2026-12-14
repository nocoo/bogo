-- Migration 0010: persons.is_starred
--
-- Allows starring key people on the org chart so Collapse All can keep
-- their hierarchy expanded by default.

PRAGMA foreign_keys = ON;

ALTER TABLE persons ADD COLUMN is_starred INTEGER NOT NULL DEFAULT 0;
