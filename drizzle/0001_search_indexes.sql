-- দ্রুত সার্চের জন্য trigram ইনডেক্স (নাম, কোড, বাড়তি ঘরের যেকোনো অংশ লিখলেই পাওয়া যাবে)
CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS products_search_trgm ON products USING gin (search_text gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS parties_search_trgm ON parties USING gin (search_text gin_trgm_ops);
