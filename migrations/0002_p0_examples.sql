ALTER TABLE `organization` ADD COLUMN `brand_color` text;--> statement-breakpoint
ALTER TABLE `organization` ADD COLUMN `whatsapp_phone` text;--> statement-breakpoint
ALTER TABLE `organization` ADD COLUMN `timezone` text DEFAULT 'Africa/Cairo' NOT NULL;--> statement-breakpoint
ALTER TABLE `organization` ADD COLUMN `public_enabled` integer DEFAULT true NOT NULL;--> statement-breakpoint
CREATE TABLE `customer` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`name` text NOT NULL,
	`phone` text,
	`email` text,
	`notes` text DEFAULT '' NOT NULL,
	`tags` text DEFAULT '' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`last_contact_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE INDEX `customer_org_idx` ON `customer` (`organization_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `customer_org_phone_uq` ON `customer` (`organization_id`,`phone`);--> statement-breakpoint
CREATE TABLE `booking` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`customer_id` text,
	`customer_name` text NOT NULL,
	`phone` text NOT NULL,
	`service_name` text DEFAULT '' NOT NULL,
	`starts_at` integer NOT NULL,
	`ends_at` integer NOT NULL,
	`timezone` text DEFAULT 'Africa/Cairo' NOT NULL,
	`status` text DEFAULT 'confirmed' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE INDEX `booking_org_start_idx` ON `booking` (`organization_id`,`starts_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `booking_slot_claim_uq` ON `booking` (`organization_id`,`starts_at`) WHERE `status` = 'confirmed';--> statement-breakpoint
CREATE TABLE `product` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`name_ar` text NOT NULL,
	`name_en` text DEFAULT '' NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE INDEX `product_org_idx` ON `product` (`organization_id`,`active`);--> statement-breakpoint
CREATE TABLE `product_variant` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`product_id` text NOT NULL,
	`weight_grams` integer NOT NULL,
	`price_piasters` integer NOT NULL,
	`stock` integer DEFAULT 0 NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE UNIQUE INDEX `variant_product_weight_uq` ON `product_variant` (`product_id`,`weight_grams`);--> statement-breakpoint
CREATE INDEX `variant_org_idx` ON `product_variant` (`organization_id`);--> statement-breakpoint
CREATE TABLE `cart` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`customer_name` text DEFAULT '' NOT NULL,
	`phone` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);--> statement-breakpoint
CREATE TABLE `cart_item` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`cart_id` text NOT NULL,
	`variant_id` text NOT NULL,
	`qty` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`cart_id`) REFERENCES `cart`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE UNIQUE INDEX `cart_item_cart_variant_uq` ON `cart_item` (`cart_id`,`variant_id`);--> statement-breakpoint
CREATE TABLE `shop_order` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`cart_id` text NOT NULL,
	`customer_name` text DEFAULT '' NOT NULL,
	`phone` text DEFAULT '' NOT NULL,
	`total_piasters` integer NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`checkout_nonce` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX `order_org_nonce_uq` ON `shop_order` (`organization_id`,`checkout_nonce`);--> statement-breakpoint
CREATE INDEX `order_org_created_idx` ON `shop_order` (`organization_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `shop_order_item` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`order_id` text NOT NULL,
	`variant_id` text NOT NULL,
	`product_name` text NOT NULL,
	`weight_grams` integer NOT NULL,
	`unit_price_piasters` integer NOT NULL,
	`qty` integer NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `shop_order`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE TABLE `manual_payment` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`purpose` text NOT NULL,
	`customer_name` text DEFAULT '' NOT NULL,
	`phone` text DEFAULT '' NOT NULL,
	`method` text DEFAULT 'instapay' NOT NULL,
	`amount_piasters` integer NOT NULL,
	`unique_amount_piasters` integer NOT NULL,
	`reference_code` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`proof_note` text,
	`proof_url` text,
	`submitted_at` integer,
	`reviewed_by` text,
	`reviewed_at` integer,
	`review_note` text,
	`activated_at` integer,
	`version` integer DEFAULT 1 NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE UNIQUE INDEX `manual_payment_reference_uq` ON `manual_payment` (`reference_code`);--> statement-breakpoint
CREATE INDEX `manual_payment_org_status_idx` ON `manual_payment` (`organization_id`,`status`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `manual_payment_unique_amount_uq` ON `manual_payment` (`organization_id`,`unique_amount_piasters`) WHERE `status` IN ('pending','proof_submitted');--> statement-breakpoint
CREATE TABLE `reminder_claim` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`phone` text NOT NULL,
	`kind` text NOT NULL,
	`day_key` text NOT NULL,
	`created_at` integer NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX `reminder_claim_uq` ON `reminder_claim` (`organization_id`,`phone`,`kind`,`day_key`);
