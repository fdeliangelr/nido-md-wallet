CREATE TABLE "transaction_deletion_audit" (
	"id" serial PRIMARY KEY NOT NULL,
	"transaction_id" integer NOT NULL,
	"user_id" integer,
	"couple_id" integer,
	"title" text NOT NULL,
	"amount" numeric(10, 2) NOT NULL,
	"currency" text NOT NULL,
	"type" text NOT NULL,
	"category" text NOT NULL,
	"paid_by" text NOT NULL,
	"reason" text,
	"deleted_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "deletion_reason" text;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "deleted_at" timestamp;