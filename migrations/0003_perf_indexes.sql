-- Performance indexes (speed-engineer gate, docs/performance.md):
-- SQLite does not index foreign keys automatically, and the tenant
-- column (organization_id) must lead an index on every app table.
-- Additive only; bootstrap applies idempotently (IF NOT EXISTS).
CREATE INDEX `session_user_idx` ON `session` (`user_id`);--> statement-breakpoint
CREATE INDEX `account_user_idx` ON `account` (`user_id`);--> statement-breakpoint
CREATE INDEX `two_factor_user_idx` ON `two_factor` (`user_id`);--> statement-breakpoint
CREATE INDEX `outbox_org_status_idx` ON `outbox` (`organization_id`,`status`);--> statement-breakpoint
CREATE INDEX `notification_org_created_idx` ON `notification` (`organization_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `cart_org_status_idx` ON `cart` (`organization_id`,`status`);--> statement-breakpoint
CREATE INDEX `cart_item_org_idx` ON `cart_item` (`organization_id`,`cart_id`);--> statement-breakpoint
CREATE INDEX `order_item_org_order_idx` ON `shop_order_item` (`organization_id`,`order_id`);--> statement-breakpoint
CREATE INDEX `order_item_order_idx` ON `shop_order_item` (`order_id`);
