-- Migration: 027_add_checkout_tracking_and_invoice_payment_link.sql
-- Purpose  : Add provider customer reference & cancellation metadata on subscriptions,
--            idempotent checkout tracking & masked display metadata on payments,
--            and 1:1 payment_id foreign key on invoices to eliminate join fan-out
-- SRS Refs : §8.2, §8.3, BR-09, BR-10, BR-13, §11 `subscriptions`, `payments`, `invoices`, §15
-- Depends  : 011_create_subscriptions_and_entitlements.sql, 012_create_payments_and_invoices.sql
-- Rollback : ALTER TABLE `invoices`
--              DROP FOREIGN KEY `fk_invoices_payment`,
--              DROP INDEX `uq_invoices_payment_id`,
--              DROP COLUMN `payment_id`;
--            ALTER TABLE `payments`
--              DROP INDEX `uq_payments_idempotency`,
--              DROP INDEX `uq_payments_checkout_session`,
--              DROP COLUMN `card_last4`,
--              DROP COLUMN `card_brand`,
--              DROP COLUMN `failure_reason`,
--              DROP COLUMN `idempotency_key`,
--              DROP COLUMN `checkout_session_id`;
--            ALTER TABLE `subscriptions`
--              DROP COLUMN `cancellation_feedback`,
--              DROP COLUMN `cancellation_reason`,
--              DROP COLUMN `provider_customer_id`;

ALTER TABLE `subscriptions`
  ADD COLUMN `provider_customer_id` VARCHAR(160) NULL AFTER `provider_reference`,
  ADD COLUMN `cancellation_reason` VARCHAR(250) NULL AFTER `cancelled_at`,
  ADD COLUMN `cancellation_feedback` VARCHAR(1000) NULL AFTER `cancellation_reason`;

ALTER TABLE `payments`
  ADD COLUMN `checkout_session_id` VARCHAR(160) NULL AFTER `provider_transaction_id`,
  ADD COLUMN `idempotency_key` VARCHAR(128) NULL AFTER `checkout_session_id`,
  ADD COLUMN `failure_reason` VARCHAR(255) NULL AFTER `paid_at`,
  ADD COLUMN `card_brand` VARCHAR(32) NULL AFTER `failure_reason`,
  ADD COLUMN `card_last4` CHAR(4) NULL AFTER `card_brand`,
  ADD UNIQUE KEY `uq_payments_checkout_session` (`provider`, `checkout_session_id`),
  ADD UNIQUE KEY `uq_payments_idempotency` (`idempotency_key`);

ALTER TABLE `invoices`
  ADD COLUMN `payment_id` BIGINT UNSIGNED NULL AFTER `subscription_id`,
  ADD UNIQUE KEY `uq_invoices_payment_id` (`payment_id`),
  ADD CONSTRAINT `fk_invoices_payment`
    FOREIGN KEY (`payment_id`) REFERENCES `payments` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;
