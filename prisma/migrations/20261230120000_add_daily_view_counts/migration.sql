-- CreateTable
CREATE TABLE "DailyViewCount" (
    "day" DATE NOT NULL,
    "kind" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "DailyViewCount_pkey" PRIMARY KEY ("day","kind","key")
);

