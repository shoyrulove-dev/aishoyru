import type { Db, Document } from "mongodb";
import { z } from "zod";
import { getShoptaikhoanProvider } from "./shoptaikhoan";

const reviewSchema = z.object({
  diagnosis: z.string().trim().min(1).max(500),
  experiments: z.array(z.string().trim().min(1).max(350)).min(1).max(3),
});

export async function reviewCompletedQuantWeek(db: Db, activeWeek: string, backtest: Document) {
  const provider = getShoptaikhoanProvider();
  if (process.env.POLYMARKET_AI_REVIEW_ENABLED !== "true" || !provider) return;
  const week = new Date(`${activeWeek}T00:00:00Z`);
  week.setUTCDate(week.getUTCDate() - 7);
  const key = week.toISOString().slice(0, 10);
  const report = await db.collection("quant_weekly_reports").findOne({ week: key });
  if (!report) return;
  const reviews = db.collection<{ _id: string; status: string }>("quant_ai_reviews");
  // The unique _id claims one paid request per completed week, even on overlap.
  try {
    await reviews.insertOne({ _id: key, status: "attempted" });
  } catch (error) {
    if ((error as { code?: number })?.code === 11000) return;
    throw error;
  }

  try {
    const response = await fetch(`${provider.baseURL}/chat/completions`, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(20_000),
      headers: { Authorization: `Bearer ${provider.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-6-luna",
        reasoning_effort: "none",
        max_completion_tokens: 512,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "Phản biện nghiên cứu Polymarket bằng tiếng Việt. Chỉ dùng số liệu tổng hợp đã cho; nêu hạn chế dữ liệu và đề xuất tối đa ba phép thử paper/out-of-sample. Không đề xuất lệnh thật hay cấp vốn. Trả JSON với diagnosis (chuỗi, tối đa 500 ký tự) và experiments (mảng chuỗi, tối đa 350 ký tự mỗi mục)." },
          { role: "user", content: JSON.stringify({
            week: key, opened: report.opened, closed: report.closed,
            realizedPnlUsdc: report.realizedPnlUsdc, winRate: report.winRate,
            latestBacktest: { status: backtest.status, testObservations: backtest.outOfSampleObservations, netPnlUsdc: backtest.strategyPnlUsdc, passBaselineUsdc: 0 },
          }) },
        ],
      }),
    });
    if (!response.ok) throw new Error("Review provider returned an error");
    const result = await response.json() as { choices?: { message?: { content?: string } }[] };
    const review = reviewSchema.parse(JSON.parse(result.choices?.[0]?.message?.content || "null"));
    await reviews.updateOne({ _id: key }, { $set: { status: "completed", ...review, checkedAt: new Date() } });
  } catch {
    await reviews.updateOne({ _id: key }, { $set: { status: "failed", checkedAt: new Date() } });
  }
}
