-- Migration: 028_add_triage_notes_to_support_requests.sql
-- Purpose  : Add internal triage note and structured triage history JSON on support_requests
--            for audited Admin Support Requests workflow (Screen 63)
-- SRS Refs : FR-ADMIN-01..04, BR-15, §11 `support_requests`
-- Depends  : 014_create_admin_audit_and_governance.sql
-- Rollback : ALTER TABLE `support_requests`
--              DROP COLUMN `triage_notes_json`,
--              DROP COLUMN `internal_note`;

ALTER TABLE `support_requests`
  ADD COLUMN `internal_note` VARCHAR(1000) NULL AFTER `assigned_admin_id`,
  ADD COLUMN `triage_notes_json` JSON NULL AFTER `internal_note`;
