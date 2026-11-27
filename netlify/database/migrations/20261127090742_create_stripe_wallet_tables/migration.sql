CREATE TABLE "wallet_bill_payments" (
	"payment_id" text PRIMARY KEY,
	"wallet_id" text NOT NULL,
	"payment_rail" text NOT NULL,
	"biller_category" text NOT NULL,
	"biller_provider" text NOT NULL,
	"subscriber_account" text NOT NULL,
	"amount_cents" bigint NOT NULL,
	"currency" text DEFAULT 'usd' NOT NULL,
	"idempotency_key" text NOT NULL UNIQUE,
	"provider_reference" text,
	"status" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wallet_virtual_cards" (
	"card_record_id" text PRIMARY KEY,
	"wallet_id" text NOT NULL,
	"stripe_card_id" text NOT NULL UNIQUE,
	"network_brand" text NOT NULL,
	"cardholder_name" text,
	"cardholder_email" text,
	"spending_limit_cents" bigint NOT NULL,
	"currency" text DEFAULT 'usd' NOT NULL,
	"last4" text,
	"exp_month" integer,
	"exp_year" integer,
	"status" text DEFAULT 'ACTIVE' NOT NULL,
	"idempotency_key" text UNIQUE,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
