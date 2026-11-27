import React, { useState } from "react";
import {
  BellRing,
  CheckCircle2,
  BookHeart,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import type { AppState } from "../types";

interface FamilyDashboardProps {
  state: AppState;
  onAlertAction: (
    alertId: string,
    status: "verified" | "resolved"
  ) => Promise<void>;
  onOpenMemories: () => void;
}

export const FamilyDashboard: React.FC<FamilyDashboardProps> = ({
  state,
  onAlertAction,
  onOpenMemories,
}) => {
  const [timeframe, setTimeframe] = useState<"daily" | "weekly">("daily");
  const { preferences, todayWellbeing, weeklyLogs, memories, alerts } = state;

  const avgSleep = (
    weeklyLogs.reduce((acc, d) => acc + d.sleepHours, 0) /
    Math.max(1, weeklyLogs.length)
  ).toFixed(1);
  const medDays = weeklyLogs.filter((d) => d.medicationTaken).length;
  const activeDays = weeklyLogs.filter((d) => d.walkedOutside).length;
  const lowSocialDays = weeklyLogs.filter(
    (d) => d.socialInteraction === "Low"
  ).length;

  const latestStory = memories[0];

  const summaryItems =
    timeframe === "daily"
      ? [
          {
            label: "Mood",
            value: todayWellbeing.mood,
            detail: "Detected from tone & conversation",
          },
          {
            label: "Sleep Status",
            value:
              todayWellbeing.sleepHours !== "Pending"
                ? `${todayWellbeing.sleepQuality} (${todayWellbeing.sleepHours})`
                : todayWellbeing.sleepQuality,
            detail: "Morning sleep check-in",
          },
          {
            label: "Medication Discussion",
            value: todayWellbeing.medicationTaken,
            detail: todayWellbeing.medicationNote,
          },
          {
            label: "Social Interaction",
            value: todayWellbeing.socialInteraction,
            detail: `Activity: ${todayWellbeing.physicalActivity}`,
          },
          {
            label: "Memory Concerns",
            value: todayWellbeing.memoryConcerns || "None",
            detail: `${alerts.length} alert(s) logged this week`,
          },
        ]
      : [
          {
            label: "Weekly Mood Trend",
            value: "Mostly Calm & Positive",
            detail: `${weeklyLogs.filter((d) => d.mood === "Positive" || d.mood === "Calm").length} of ${weeklyLogs.length} days`,
          },
          {
            label: "Average Sleep",
            value: `${avgSleep} hrs / night`,
            detail: "Across the past 6 days",
          },
          {
            label: "Medication Adherence",
            value: `${medDays} of ${weeklyLogs.length} days`,
            detail: "1 misplaced strip noted on Wed",
          },
          {
            label: "Social & Outdoors",
            value: `${activeDays} outdoor walks`,
            detail: `${lowSocialDays} quiet indoor days`,
          },
          {
            label: "New Stories Recorded",
            value: `${memories.length} archived`,
            detail: latestStory ? `Latest: ${latestStory.title}` : "None yet",
          },
        ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
      {/* Header & Daily/Weekly Switch */}
      <div className="flex flex-col gap-5 border-b border-stone-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-[#0F5C59]">
            Family & Caregiver View · {preferences.caregiverName} (
            {preferences.caregiverLocation})
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#18202F]">
            {preferences.elderName}’s Wellbeing Summary
          </h1>
          <p className="mt-2 text-base text-[#475569]">
            Shared respectfully with {preferences.elderName}’s consent ·{" "}
            {preferences.elderLocation}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Summary timeframe"
          className="flex items-center gap-1 rounded-xl bg-stone-100 p-1 self-start sm:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={timeframe === "daily"}
            onClick={() => setTimeframe("daily")}
            className={`min-h-[42px] rounded-lg px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              timeframe === "daily"
                ? "bg-white text-[#0F5C59] shadow-xs"
                : "text-[#475569] hover:text-[#18202F]"
            }`}
          >
            Daily Summary
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={timeframe === "weekly"}
            onClick={() => setTimeframe("weekly")}
            className={`min-h-[42px] rounded-lg px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              timeframe === "weekly"
                ? "bg-white text-[#0F5C59] shadow-xs"
                : "text-[#475569] hover:text-[#18202F]"
            }`}
          >
            Weekly Digest
          </button>
        </div>
      </div>

      {/* 5-Column Wellbeing Overview Strip */}
      <section className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {summaryItems.map((item) => {
          const isWarn =
            item.value === "Missed" ||
            item.value === "Low" ||
            item.value === "Poor" ||
            item.value === "Anxious";
          return (
            <div
              key={item.label}
              className="rounded-2xl border border-stone-200 bg-white p-5"
            >
              <p className="text-xs font-semibold text-[#475569]">
                {item.label}
              </p>
              <p
                className={`mt-2 font-display text-xl font-bold tabular-nums ${
                  isWarn ? "text-[#B45309]" : "text-[#18202F]"
                }`}
              >
                {item.value}
              </p>
              <p className="mt-1.5 text-sm text-[#475569]">{item.detail}</p>
            </div>
          );
        })}
      </section>

      {/* Main 2-Column Content: Alerts & Weekly Table + Latest Memory */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Alerts & Verification */}
        <section className="lg:col-span-5 rounded-3xl border border-stone-200 bg-white p-6">
          <div className="flex items-center justify-between border-b border-stone-100 pb-4">
            <div className="flex items-center gap-2.5">
              <BellRing className="h-5 w-5 text-[#B45309]" />
              <h2 className="font-display text-xl font-bold text-[#18202F]">
                Caregiver Alerts
              </h2>
            </div>
            <span className="text-sm text-[#475569] tabular-nums">
              {alerts.length} total
            </span>
          </div>

          <div className="mt-4 space-y-4">
            {alerts.length === 0 ? (
              <p className="py-6 text-base text-[#475569]">
                No alerts generated. {preferences.elderName} is doing fine.
              </p>
            ) : (
              alerts.map((alert) => (
                <div
                  key={alert.id}
                  className="rounded-2xl border border-stone-200 bg-[#FAF9F6] p-4"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#475569] tabular-nums">
                    <span className="inline-flex items-center gap-1.5 text-[#B45309]">
                      {alert.status === "pending_verification" ? (
                        <AlertTriangle className="h-4 w-4" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                      )}
                      {alert.status === "pending_verification"
                        ? "Needs family check-in"
                        : alert.status === "verified"
                          ? "Verified by family"
                          : "Resolved"}
                    </span>
                    <span>{alert.createdAt}</span>
                  </div>

                  <h3 className="mt-2 text-base font-bold text-[#18202F]">
                    {alert.reason}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#334155]">
                    {alert.summary}
                  </p>

                  {alert.quotes.length > 0 && (
                    <p className="mt-2 text-xs italic text-[#475569]">
                      Spoken: “{alert.quotes[0]}”
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-2 pt-2 border-t border-stone-200">
                    {alert.status === "pending_verification" && (
                      <button
                        type="button"
                        onClick={() => onAlertAction(alert.id, "verified")}
                        className="min-h-[40px] rounded-xl bg-[#0F5C59] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B4744] cursor-pointer"
                      >
                        Verify & Acknowledge
                      </button>
                    )}
                    {alert.status !== "resolved" && (
                      <button
                        type="button"
                        onClick={() => onAlertAction(alert.id, "resolved")}
                        className="min-h-[40px] rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-[#18202F] hover:bg-stone-50 cursor-pointer"
                      >
                        Mark Resolved
                      </button>
                    )}
                    {alert.verifiedBy && (
                      <span className="text-xs font-medium text-[#15803D]">
                        {alert.verifiedBy}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="mt-5 flex items-start gap-2.5 border-t border-stone-100 pt-4 text-xs leading-relaxed text-[#475569]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#0F5C59] mt-0.5" />
            <span>
              Alerts are only shared after {preferences.elderName}’s consent and
              are meant to prompt a caring phone call — never to replace
              medical advice or human judgement.
            </span>
          </div>
        </section>

        {/* Weekly Log Table + Latest Memory */}
        <section className="lg:col-span-7 flex flex-col gap-6">
          <div className="rounded-3xl border border-stone-200 bg-white p-6 overflow-x-auto">
            <div className="flex items-center justify-between border-b border-stone-100 pb-4">
              <h2 className="font-display text-xl font-bold text-[#18202F]">
                7-Day Wellbeing Log
              </h2>
              <span className="text-sm text-[#475569]">
                Conversation-derived summary
              </span>
            </div>

            <table className="mt-4 w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-stone-200 text-xs font-semibold text-[#475569]">
                  <th className="py-2.5 pr-4">Day</th>
                  <th className="py-2.5 pr-4">Mood</th>
                  <th className="py-2.5 pr-4 text-right">Sleep</th>
                  <th className="py-2.5 pr-4">Medicines</th>
                  <th className="py-2.5 pr-4">Social</th>
                  <th className="py-2.5">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-sm">
                {/* Today live row */}
                <tr className="bg-[#0F5C59]/4 font-medium">
                  <td className="py-3 pr-4 whitespace-nowrap text-[#0F5C59] font-semibold">
                    Today
                  </td>
                  <td className="py-3 pr-4 whitespace-nowrap">
                    {todayWellbeing.mood}
                  </td>
                  <td className="py-3 pr-4 text-right tabular-nums whitespace-nowrap">
                    {todayWellbeing.sleepHours}
                  </td>
                  <td className="py-3 pr-4 whitespace-nowrap">
                    {todayWellbeing.medicationTaken}
                  </td>
                  <td className="py-3 pr-4 whitespace-nowrap">
                    {todayWellbeing.socialInteraction}
                  </td>
                  <td className="py-3 text-[#334155]">
                    {todayWellbeing.medicationNote}
                  </td>
                </tr>

                {weeklyLogs
                  .slice()
                  .reverse()
                  .map((day) => (
                    <tr key={day.dateLabel} className="hover:bg-stone-50">
                      <td className="py-3 pr-4 whitespace-nowrap font-medium text-[#18202F] tabular-nums">
                        {day.day} · {day.dateLabel}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">{day.mood}</td>
                      <td className="py-3 pr-4 text-right tabular-nums whitespace-nowrap">
                        {day.sleepHours.toFixed(1)} hrs
                      </td>
                      <td
                        className={`py-3 pr-4 whitespace-nowrap font-medium ${
                          day.medicationTaken ? "text-[#15803D]" : "text-[#B45309]"
                        }`}
                      >
                        {day.medicationTaken ? "Taken" : "Missed"}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        {day.socialInteraction}
                      </td>
                      <td className="py-3 text-[#475569]">{day.memoryNote}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          {/* Latest Story Highlight */}
          {latestStory && (
            <div className="rounded-3xl border border-stone-200 bg-white p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0F5C59]/10 text-[#0F5C59] shrink-0">
                  <BookHeart className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#475569] tabular-nums">
                    Latest Story Recorded · {latestStory.recordedAt} ·{" "}
                    {latestStory.tags.join(", ")}
                  </p>
                  <h3 className="mt-1 font-display text-lg font-bold text-[#18202F]">
                    {latestStory.title}
                  </h3>
                  <p className="mt-1 text-sm text-[#475569] line-clamp-2">
                    {latestStory.summary}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenMemories}
                className="min-h-[44px] rounded-xl border border-stone-300 bg-white px-5 py-2.5 text-sm font-semibold text-[#18202F] hover:bg-stone-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Listen in Archive
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
