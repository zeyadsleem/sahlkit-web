ALTER TABLE `booking` ADD COLUMN `service_id` text;--> statement-breakpoint
ALTER TABLE `booking` ADD COLUMN `provider_id` text;--> statement-breakpoint
ALTER TABLE `booking` ADD COLUMN `price_piasters` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `booking` ADD COLUMN `paid_piasters` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `booking` ADD COLUMN `idempotency_key` text;--> statement-breakpoint
DROP INDEX IF EXISTS `booking_slot_claim_uq`;--> statement-breakpoint
CREATE UNIQUE INDEX `booking_slot_claim_uq` ON `booking` (`organization_id`,`provider_id`,`starts_at`) WHERE `status` = 'confirmed';--> statement-breakpoint
CREATE UNIQUE INDEX `booking_idem_uq` ON `booking` (`organization_id`,`idempotency_key`) WHERE `idempotency_key` IS NOT NULL;
