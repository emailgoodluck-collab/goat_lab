import { pgTable, text, timestamp, integer, bigint } from "drizzle-orm/pg-core";

export const walletVirtualCards = pgTable("wallet_virtual_cards", {
  cardRecordId: text("card_record_id").primaryKey(),
  walletId: text("wallet_id").notNull(),
  stripeCardId: text("stripe_card_id").notNull().unique(),
  networkBrand: text("network_brand").notNull(),
  cardholderName: text("cardholder_name"),
  cardholderEmail: text("cardholder_email"),
  spendingLimitCents: bigint("spending_limit_cents", { mode: "number" }).notNull(),
  currency: text("currency").default("usd").notNull(),
  last4: text("last4"),
  expMonth: integer("exp_month"),
  expYear: integer("exp_year"),
  status: text("status").default("ACTIVE").notNull(),
  idempotencyKey: text("idempotency_key").unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const walletBillPayments = pgTable("wallet_bill_payments", {
  paymentId: text("payment_id").primaryKey(),
  walletId: text("wallet_id").notNull(),
  paymentRail: text("payment_rail").notNull(),
  billerCategory: text("biller_category").notNull(),
  billerProvider: text("biller_provider").notNull(),
  subscriberAccount: text("subscriber_account").notNull(),
  amountCents: bigint("amount_cents", { mode: "number" }).notNull(),
  currency: text("currency").default("usd").notNull(),
  idempotencyKey: text("idempotency_key").notNull().unique(),
  providerReference: text("provider_reference"),
  status: text("status").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
