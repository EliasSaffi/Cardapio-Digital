CREATE INDEX `audit_tenant_time` ON `audit` (`tenant_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `calls_tenant_time` ON `calls` (`tenant_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `calls_pending_unique` ON `calls` (`tenant_id`,`table_id`,`kind`) WHERE status = 'pending';--> statement-breakpoint
CREATE INDEX `members_user` ON `members` (`user_id`);--> statement-breakpoint
CREATE INDEX `orders_tenant_time` ON `orders` (`tenant_id`,`created_at`);