import React, { useMemo, useRef, useState } from "react";
import { Play, Square, Mic, Search, BookOpen } from "lucide-react";
import type { MemoryStory, MemoryTag } from "../types";
import { speakWithSaarthi, stopSpeaking } from "../utils/audio";

interface MemoryLibraryProps {
  memories: MemoryStory[];
  elderName: string;
  slowMode: boolean;
  onRecordNewMemory: () => void;
}

const TAG_FILTERS: ("All" | MemoryTag)[] = [
  "All",
  "Childhood",
  "Career",
  "Family",
  "Festivals",
  "Life Lessons",
  "Historical Events",
];

export const MemoryLibrary: React.FC<MemoryLibraryProps> = ({
  memories,
  elderName,
  slowMode,
  onRecordNewMemory,
}) => {
  const [selectedTag, setSelectedTag] = useState<"All" | MemoryTag>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  const filtered = useMemo(() => {
    return memories.filter((mem) => {
      const matchesTag =
        selectedTag === "All" || mem.tags.includes(selectedTag);
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        mem.title.toLowerCase().includes(q) ||
        mem.summary.toLowerCase().includes(q) ||
        mem.transcript.toLowerCase().includes(q);
      return matchesTag && matchesSearch;
    });
  }, [memories, selectedTag, searchQuery]);

  const handleTogglePlay = async (memory: MemoryStory) => {
    if (playingId === memory.id) {
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current = null;
      }
      stopSpeaking();
      setPlayingId(null);
      return;
    }

    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current = null;
    }
    stopSpeaking();
    setPlayingId(memory.id);

    if (memory.audioDataUrl) {
      const el = new Audio(memory.audioDataUrl);
      audioElRef.current = el;
      el.onended = () => setPlayingId(null);
      el.onerror = () => setPlayingId(null);
      el.play().catch(() => setPlayingId(null));
      return;
    }

    // Play voice narration via Gemini TTS for seeded archive stories
    await speakWithSaarthi({
      text: memory.transcript,
      slowMode,
      onEnd: () => setPlayingId(null),
    });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
      {/* Header */}
      <div className="flex flex-col gap-5 border-b border-stone-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#18202F]">
            {elderName}’s Family Memory Library
          </h1>
          <p className="mt-2 text-lg text-[#475569]">
            Life stories, traditions, and wisdom preserved in {elderName}’s own
            voice for children and grandchildren.
          </p>
        </div>

        <button
          type="button"
          onClick={onRecordNewMemory}
          className="inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-xl bg-[#0F5C59] px-6 py-3 text-base font-semibold text-white hover:bg-[#0B4744] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Mic className="h-5 w-5" />
          Record a New Story
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-stone-100 p-1">
          {TAG_FILTERS.map((tag) => {
            const active = selectedTag === tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag(tag)}
                className={`min-h-[40px] rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "bg-white text-[#0F5C59] shadow-xs"
                    : "text-[#475569] hover:text-[#18202F]"
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search stories or words..."
            aria-label="Search family memory stories"
            className="w-full min-h-[44px] rounded-xl border border-stone-300 bg-white pl-10 pr-4 text-base text-[#18202F] placeholder:text-stone-400"
          />
        </div>
      </div>

      {/* Stories Grid */}
      {filtered.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-stone-200 bg-white p-10 text-center">
          <BookOpen className="mx-auto h-10 w-10 text-[#0F5C59]" />
          <h2 className="mt-4 font-display text-xl font-bold text-[#18202F]">
            No matching stories yet
          </h2>
          <p className="mt-2 text-base text-[#475569]">
            Try clearing your filter or ask {elderName} a new memory question in
            Memory Keeper mode.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((mem) => {
            const isPlaying = playingId === mem.id;
            const showFallbackGraphic = !mem.imageUrl || failedImages[mem.id];

            return (
              <article
                key={mem.id}
                className="flex flex-col justify-between overflow-hidden rounded-3xl border border-stone-200 bg-white"
              >
                <div>
                  {/* Cover Image or Custom Heirloom SVG Card */}
                  {!showFallbackGraphic ? (
                    <div className="aspect-[4/3] w-full overflow-hidden bg-stone-100">
                      <img
                        src={mem.imageUrl}
                        alt={mem.title}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [mem.id]: true,
                          }))
                        }
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="flex aspect-[4/3] w-full flex-col justify-between bg-[#0F5C59]/8 p-6 border-b border-stone-100">
                      <svg
                        viewBox="0 0 80 32"
                        className="h-7 w-16 text-[#0F5C59]"
                        aria-hidden="true"
                      >
                        <path
                          d="M4 16 Q20 4 40 16 T76 16"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                        <circle cx="40" cy="16" r="4" fill="currentColor" />
                      </svg>
                      <p className="font-display text-lg font-semibold text-[#0F5C59]">
                        “{mem.promptQuestion}”
                      </p>
                    </div>
                  )}

                  <div className="p-6">
                    {/* Clean unboxed typographic metadata (no pill clutter) */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[#475569] tabular-nums">
                      <span>{mem.tags.join(" · ")}</span>
                      <span aria-hidden="true">/</span>
                      <span>{mem.recordedAt}</span>
                      <span aria-hidden="true">/</span>
                      <span>{mem.durationLabel}</span>
                    </div>

                    <h2 className="mt-2.5 font-display text-xl font-bold text-[#18202F]">
                      {mem.title}
                    </h2>

                    <p className="mt-2.5 text-base leading-relaxed text-[#334155]">
                      {mem.summary}
                    </p>

                    <div className="mt-4 border-t border-stone-100 pt-4">
                      <p className="text-xs font-semibold text-[#475569]">
                        Original spoken words ({mem.language})
                      </p>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#18202F] italic">
                        “{mem.transcript}”
                      </p>
                    </div>
                  </div>
                </div>

                <div className="border-t border-stone-100 px-6 py-4 bg-[#FAF9F6]">
                  <button
                    type="button"
                    onClick={() => handleTogglePlay(mem)}
                    className={`inline-flex w-full min-h-[48px] items-center justify-center gap-2.5 rounded-xl px-4 py-2.5 text-base font-semibold transition-colors cursor-pointer ${
                      isPlaying
                        ? "bg-[#B45309] text-white"
                        : "bg-[#0F5C59] text-white hover:bg-[#0B4744]"
                    }`}
                  >
                    {isPlaying ? (
                      <>
                        <Square className="h-4 w-4 fill-current" />
                        Stop Voice Recording
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4 fill-current" />
                        Listen to {elderName}’s Story
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
