import arcjet, { shield, detectBot, tokenBucket } from "@arcjet/node";

const arcjetKey = process.env.ARCJET_KEY?.trim() ?? "";

export const isArcjetConfigured = arcjetKey.length > 0;

export const aj = arcjet({
  key: arcjetKey,
  rules: [
    // ۱. محافظت در برابر حملات رایج (Shield WAF)
    shield({
      mode: "LIVE",
    }),

    // ۲. مسدودسازی ربات‌ها (اجازه به موتورهای جستجو و پیش‌نمایش لینک)
    detectBot({
      mode: "LIVE",
      allow: ["CATEGORY:SEARCH_ENGINE", "CATEGORY:PREVIEW"],
    }),

    // ۳. محدودسازی نرخ درخواست (Rate Limiting)
    tokenBucket({
      mode: "LIVE",
      refillRate: 5,
      interval: 10,
      capacity: 10,
    }),
  ],
});
