-- CreateTable
CREATE TABLE "Keyword" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "value" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "group" TEXT,
    "maxResults" INTEGER NOT NULL DEFAULT 100,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastAnalyzedAt" DATETIME
);

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "externalProductId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "brand" TEXT,
    "categoryId" TEXT,
    "categoryName" TEXT,
    "sellerId" TEXT,
    "firstSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Product_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "Seller" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Seller" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "externalSellerId" TEXT NOT NULL,
    "name" TEXT,
    "officialName" TEXT,
    "url" TEXT
);

-- CreateTable
CREATE TABLE "AnalysisRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME,
    "status" TEXT NOT NULL,
    "keywordCount" INTEGER NOT NULL,
    "successfulKeywords" INTEGER NOT NULL DEFAULT 0,
    "failedKeywords" INTEGER NOT NULL DEFAULT 0,
    "resultCount" INTEGER NOT NULL DEFAULT 0,
    "uniqueProductCount" INTEGER NOT NULL DEFAULT 0,
    "uniqueSellerCount" INTEGER NOT NULL DEFAULT 0,
    "excelPath" TEXT
);

-- CreateTable
CREATE TABLE "SearchObservation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "analysisRunId" TEXT NOT NULL,
    "keywordId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "page" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "sponsored" BOOLEAN,
    "price" REAL,
    "rating" REAL,
    "reviewCount" INTEGER,
    "collectedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SearchObservation_analysisRunId_fkey" FOREIGN KEY ("analysisRunId") REFERENCES "AnalysisRun" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SearchObservation_keywordId_fkey" FOREIGN KEY ("keywordId") REFERENCES "Keyword" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SearchObservation_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProductSnapshot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "productId" TEXT NOT NULL,
    "analysisRunId" TEXT NOT NULL,
    "currentPrice" REAL,
    "originalPrice" REAL,
    "discountPercent" REAL,
    "rating" REAL,
    "reviewCount" INTEGER,
    "favoriteCount" INTEGER,
    "variantCount" INTEGER,
    "sponsoredCount" INTEGER NOT NULL DEFAULT 0,
    "bestRank" INTEGER,
    "keywordAppearances" INTEGER NOT NULL DEFAULT 0,
    "mainImageUrl" TEXT,
    "rawJson" TEXT,
    "collectedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProductSnapshot_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ProductSnapshot_analysisRunId_fkey" FOREIGN KEY ("analysisRunId") REFERENCES "AnalysisRun" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SellerSnapshot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sellerId" TEXT NOT NULL,
    "analysisRunId" TEXT NOT NULL,
    "rating" REAL,
    "productsSeenInAnalysis" INTEGER NOT NULL DEFAULT 0,
    "collectedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SellerSnapshot_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "Seller" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SellerSnapshot_analysisRunId_fkey" FOREIGN KEY ("analysisRunId") REFERENCES "AnalysisRun" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Classification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "productId" TEXT NOT NULL,
    "category" TEXT,
    "theme" TEXT,
    "subtheme" TEXT,
    "audience" TEXT,
    "occasion" TEXT,
    "personalized" BOOLEAN,
    "classificationSource" TEXT NOT NULL,
    "classificationModel" TEXT,
    "classificationVersion" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Classification_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CollectionError" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "analysisRunId" TEXT NOT NULL,
    "keywordValue" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CollectionError_analysisRunId_fkey" FOREIGN KEY ("analysisRunId") REFERENCES "AnalysisRun" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Keyword_value_key" ON "Keyword"("value");

-- CreateIndex
CREATE UNIQUE INDEX "Product_externalProductId_key" ON "Product"("externalProductId");

-- CreateIndex
CREATE UNIQUE INDEX "Seller_externalSellerId_key" ON "Seller"("externalSellerId");

-- CreateIndex
CREATE INDEX "SearchObservation_analysisRunId_keywordId_idx" ON "SearchObservation"("analysisRunId", "keywordId");

-- CreateIndex
CREATE INDEX "SearchObservation_productId_idx" ON "SearchObservation"("productId");

-- CreateIndex
CREATE INDEX "ProductSnapshot_productId_analysisRunId_idx" ON "ProductSnapshot"("productId", "analysisRunId");

-- CreateIndex
CREATE UNIQUE INDEX "Classification_productId_key" ON "Classification"("productId");
