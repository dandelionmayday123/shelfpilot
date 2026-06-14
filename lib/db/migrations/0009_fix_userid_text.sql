-- Chat.userId and Document.userId and Suggestion.userId were defined as uuid,
-- but the auth system (Prisma auth_users) uses CUID ids (e.g. cmmypwgyc0000n5t0ym6ol91e).
-- PostgreSQL raises 22P02 when comparing a uuid column to a non-UUID string, even on
-- an empty table.  Fix: change User.id and all referencing userId columns to text.

--> statement-breakpoint
ALTER TABLE "Chat" DROP CONSTRAINT "Chat_userId_User_id_fk";
--> statement-breakpoint
ALTER TABLE "Document" DROP CONSTRAINT "Document_userId_User_id_fk";
--> statement-breakpoint
ALTER TABLE "Suggestion" DROP CONSTRAINT "Suggestion_userId_User_id_fk";
--> statement-breakpoint
ALTER TABLE "User" ALTER COLUMN "id" TYPE TEXT USING "id"::TEXT;
--> statement-breakpoint
ALTER TABLE "Chat" ALTER COLUMN "userId" TYPE TEXT USING "userId"::TEXT;
--> statement-breakpoint
ALTER TABLE "Document" ALTER COLUMN "userId" TYPE TEXT USING "userId"::TEXT;
--> statement-breakpoint
ALTER TABLE "Suggestion" ALTER COLUMN "userId" TYPE TEXT USING "userId"::TEXT;
--> statement-breakpoint
ALTER TABLE "Chat" ADD CONSTRAINT "Chat_userId_User_id_fk"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
--> statement-breakpoint
ALTER TABLE "Document" ADD CONSTRAINT "Document_userId_User_id_fk"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
--> statement-breakpoint
ALTER TABLE "Suggestion" ADD CONSTRAINT "Suggestion_userId_User_id_fk"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
