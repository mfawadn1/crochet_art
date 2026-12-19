-- Same as 2026-12-site-upgrade.sql, as ONE statement for the Vercel/Neon query console.
-- Safe to run more than once. Only adds columns/tables; changes no existing data.
DO $$
BEGIN
  ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "accessToken" TEXT,
  ADD COLUMN IF NOT EXISTS "deliveryFee" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "paymentMethod" TEXT,
  ADD COLUMN IF NOT EXISTS "quoteAcceptedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "quoteNote" TEXT,
  ADD COLUMN IF NOT EXISTS "quoteSentAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "quotedPrice" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "readyBy" TEXT,
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3);
  CREATE TABLE IF NOT EXISTS "ProductMedia" (
      "id" TEXT NOT NULL,
      "productId" TEXT NOT NULL,
      "url" TEXT NOT NULL,
      "type" TEXT NOT NULL DEFAULT 'image',
      "position" INTEGER NOT NULL DEFAULT 0,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
      CONSTRAINT "ProductMedia_pkey" PRIMARY KEY ("id")
  );
  CREATE TABLE IF NOT EXISTS "OrderMedia" (
      "id" TEXT NOT NULL,
      "orderId" TEXT NOT NULL,
      "url" TEXT NOT NULL,
      "type" TEXT NOT NULL DEFAULT 'image',
      "kind" TEXT NOT NULL DEFAULT 'progress',
      "caption" TEXT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
      CONSTRAINT "OrderMedia_pkey" PRIMARY KEY ("id")
  );
  CREATE TABLE IF NOT EXISTS "OrderEvent" (
      "id" TEXT NOT NULL,
      "orderId" TEXT NOT NULL,
      "actor" TEXT NOT NULL,
      "type" TEXT NOT NULL,
      "message" TEXT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
      CONSTRAINT "OrderEvent_pkey" PRIMARY KEY ("id")
  );
  CREATE TABLE IF NOT EXISTS "PaymentProof" (
      "id" TEXT NOT NULL,
      "orderId" TEXT NOT NULL,
      "imageUrl" TEXT NOT NULL,
      "method" TEXT NOT NULL,
      "amount" DOUBLE PRECISION,
      "status" TEXT NOT NULL DEFAULT 'Pending',
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
      CONSTRAINT "PaymentProof_pkey" PRIMARY KEY ("id")
  );
  CREATE TABLE IF NOT EXISTS "Setting" (
      "key" TEXT NOT NULL,
      "value" TEXT NOT NULL,
      "updatedAt" TIMESTAMP(3) NOT NULL,
  
      CONSTRAINT "Setting_pkey" PRIMARY KEY ("key")
  );
  CREATE INDEX IF NOT EXISTS "ProductMedia_productId_position_idx" ON "ProductMedia"("productId", "position");
  CREATE INDEX IF NOT EXISTS "OrderMedia_orderId_idx" ON "OrderMedia"("orderId");
  CREATE INDEX IF NOT EXISTS "OrderEvent_orderId_createdAt_idx" ON "OrderEvent"("orderId", "createdAt");
  CREATE INDEX IF NOT EXISTS "PaymentProof_orderId_idx" ON "PaymentProof"("orderId");
  CREATE UNIQUE INDEX IF NOT EXISTS "Order_accessToken_key" ON "Order"("accessToken");
  BEGIN
    ALTER TABLE "ProductMedia" ADD CONSTRAINT "ProductMedia_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER TABLE "OrderMedia" ADD CONSTRAINT "OrderMedia_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER TABLE "OrderEvent" ADD CONSTRAINT "OrderEvent_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER TABLE "PaymentProof" ADD CONSTRAINT "PaymentProof_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;
