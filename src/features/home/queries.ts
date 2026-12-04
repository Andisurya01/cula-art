import "server-only";
import { db } from "@/lib/db";
import { rangeStart } from "@/lib/analytics/kpi";
import { reviewReminder } from "@/lib/analytics/review";
import { pendingMetrics } from "@/lib/analytics/snapshots";
import { weeklyStreak } from "@/lib/analytics/streak";
import { followerSnapshotReminders, taskWindow, todayTasks } from "@/lib/analytics/tasks";
import { addWibDays, endOfWibWeek, isStale, startOfWibWeek, STALE_AFTER_DAYS } from "@/lib/date";
import { CONTENT_STAGES } from "@/lib/labels";
import {
  getFollowerSnapshots,
  getLatestFollowerSnapshots,
  getScoredPosts,
} from "@/features/metrics/queries";
import { getSettings } from "@/features/settings/queries";
import { expireOverdueOrders } from "@/features/shop/payments";
import { NEEDS_ACTION_STATUSES } from "@/features/shop/status";
import { getSuggestionViews } from "@/features/suggestions/queries";
import {
  followerCards,
  followerDomain,
  FOLLOWER_RANGE_DAYS,
  groupWeekItems,
  HOME_ORDERS_LIMIT,
  orderCounts,
  weekProgress,
} from "./derive";

/** Baris metrik tertunda yang tampil di Beranda; sisanya lewat tautan ke Postingan. */
export const PENDING_METRICS_LIMIT = 8;

/** Post belum tayang di dalam jendela tugas (D7), sudah berisi judul dan stage konten. */
async function getTaskPosts(now: Date) {
  const { from, to } = taskWindow(now);
  const rows = await db.post.findMany({
    where: { postedAt: null, scheduledAt: { gte: from, lt: to } },
    select: {
      contentId: true,
      platform: true,
      scheduledAt: true,
      postedAt: true,
      content: { select: { title: true, stage: true } },
    },
    orderBy: [{ scheduledAt: "asc" }, { platform: "asc" }],
  });
  return rows.map(({ content, ...post }) => ({ ...post, title: content.title, stage: content.stage }));
}

/**
 * Semua data Beranda untuk satu `now`. Tidak ada query per baris: semua dimuat sekali lalu dihitung
 * oleh fungsi murni, supaya halaman tetap < 1 detik dengan 1.000 post. Saran memakai `now` yang sama,
 * jadi `getScoredPosts` dan `getSettings` (cache per request) tidak dihitung dua kali.
 * Pesanan (Fase 8): pesanan lewat batas bayar dikedaluwarsakan dulu (tanpa cron), baru dihitung.
 */
export async function getHomeOverview(now: Date = new Date()) {
  const weekStart = startOfWibWeek(now);
  const weekEnd = endOfWibWeek(now);
  const lastWeekStart = addWibDays(weekStart, -7);
  const staleBefore = new Date(now.getTime() - STALE_AFTER_DAYS * 86_400_000);

  await expireOverdueOrders(now);

  const [
    { weeklyPostTarget: target, shop },
    weekPosts,
    stageGroups,
    staleContents,
    newIdeaCount,
    taskPosts,
    scoredPosts,
    followerRows,
    latestFollowers,
    suggestions,
    savedReviews,
    orderStatusGroups,
    ordersNeedingAction,
    refundCandidates,
  ] = await Promise.all([
    getSettings(),
    db.post.findMany({
      where: {
        OR: [
          { postedAt: { gte: weekStart, lt: weekEnd } },
          { postedAt: null, scheduledAt: { gte: weekStart, lt: weekEnd } },
        ],
      },
      select: {
        platform: true,
        scheduledAt: true,
        postedAt: true,
        content: {
          select: { id: true, title: true, pillar: { select: { name: true, color: true } } },
        },
      },
      orderBy: [{ scheduledAt: "asc" }, { platform: "asc" }],
    }),
    db.content.groupBy({ by: ["stage"], _count: { _all: true } }),
    db.content.findMany({
      where: { stage: { not: "POSTED" }, stageChangedAt: { lt: staleBefore } },
      select: {
        id: true,
        title: true,
        stage: true,
        stageChangedAt: true,
        pillar: { select: { name: true, color: true } },
      },
      orderBy: { stageChangedAt: "asc" },
      take: 10,
    }),
    db.idea.count({ where: { status: "NEW" } }),
    getTaskPosts(now),
    getScoredPosts(now),
    getFollowerSnapshots({ from: rangeStart(now, FOLLOWER_RANGE_DAYS) }),
    getLatestFollowerSnapshots(),
    getSuggestionViews(now),
    // Pengingat review (E8) hanya menyangkut minggu ini dan minggu lalu.
    db.weeklyReview.findMany({
      where: { weekStart: { in: [weekStart, lastWeekStart] } },
      select: { weekStart: true },
    }),
    db.order.groupBy({ by: ["status"], _count: { _all: true } }),
    db.order.findMany({
      where: { status: { in: [...NEEDS_ACTION_STATUSES] } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: HOME_ORDERS_LIMIT,
      select: { id: true, code: true, buyerName: true, totalIdr: true, status: true, createdAt: true },
    }),
    // Kandidat refund: batal/kedaluwarsa dengan pembayaran lunas; `orderCounts` memeriksa pembayaran terakhir.
    db.order.findMany({
      where: {
        status: { in: ["EXPIRED", "CANCELLED"] },
        payments: { some: { providerStatus: { in: ["settlement", "capture"] } } },
      },
      select: {
        status: true,
        payments: { orderBy: { createdAt: "desc" }, take: 1, select: { providerStatus: true } },
      },
    }),
  ]);

  const weekItems = groupWeekItems(weekPosts);

  const stageCounts = Object.fromEntries(CONTENT_STAGES.map((s) => [s, 0])) as Record<
    (typeof CONTENT_STAGES)[number],
    number
  >;
  for (const group of stageGroups) stageCounts[group.stage] = group._count._all;

  const pending = pendingMetrics(scoredPosts, now);

  return {
    weekStart,
    target,
    weekItems,
    progress: weekProgress(weekItems, target),
    streak: weeklyStreak(scoredPosts, target, now),
    tasks: todayTasks(taskPosts, now),
    pendingMetrics: pending.slice(0, PENDING_METRICS_LIMIT),
    pendingTotal: pending.length,
    followerCards: followerCards(followerRows),
    followerDomain: followerDomain(now),
    followerReminders: followerSnapshotReminders(latestFollowers, now),
    latestFollowers,
    stageCounts,
    staleContents: staleContents.filter((c) => isStale(c.stageChangedAt, now)),
    newIdeaCount,
    /** Semua saran aktif (urut prioritas, sudah tanpa yang disembunyikan); Beranda menampilkan 3 teratas. */
    suggestions,
    reviewReminder: reviewReminder(now, savedReviews.map((r) => r.weekStart)),
    /** Kartu "Pesanan perlu diproses": jumlah per kelompok + pesanan terbaru yang perlu diproses. */
    orders: {
      ...orderCounts({
        shopEnabled: shop.enabled,
        statusCounts: orderStatusGroups.map((g) => ({ status: g.status, count: g._count._all })),
        refundCandidates: refundCandidates.map((o) => ({
          status: o.status,
          providerStatus: o.payments[0]?.providerStatus ?? null,
        })),
      }),
      latest: ordersNeedingAction,
    },
  };
}
export type HomeOverview = Awaited<ReturnType<typeof getHomeOverview>>;
