import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ExternalLink,
  RefreshCw,
  Search,
} from "lucide-react";
import {
  EDITORIAL_IMAGES,
  getIndustryImage,
  safeExternalUrl,
} from "../lib/newsletterRenderer";
import {
  INDUSTRIES,
  TIMEFRAMES,
  type GroundedCitation,
  type Industry,
  type InnovationItem,
  type PipelineStage,
} from "../types";

interface DiscoveriesViewProps {
  stories: InnovationItem[];
  citations: GroundedCitation[];
  editionNote: string;
  fetchedAt: string | null;
  selectedIndustries: Industry[];
  timeframe: string;
  focusTopic: string;
  targetCount: number;
  pipelineStage: PipelineStage;
  isBusy: boolean;
  autoSendEnabled: boolean;
  appsScriptConnected: boolean;
  gmailConnected: boolean;
  subscriberCount: number;
  onToggleIndustrySelect: (ind: Industry) => void;
  onTimeframeChange: (val: string) => void;
  onFocusTopicChange: (val: string) => void;
  onTargetCountChange: (val: number) => void;
  onRunPipeline: () => void;
  onToggleInclude: (id: string) => void;
  onSetAllIncluded: (included: boolean) => void;
  onMoveStory: (id: string, direction: "up" | "down") => void;
  onOpenNewsletter: () => void;
  onOpenSetup: () => void;
}

export function DiscoveriesView({
  stories,
  citations,
  editionNote,
  fetchedAt,
  selectedIndustries,
  timeframe,
  focusTopic,
  targetCount,
  pipelineStage,
  isBusy,
  autoSendEnabled,
  appsScriptConnected,
  gmailConnected,
  subscriberCount,
  onToggleIndustrySelect,
  onTimeframeChange,
  onFocusTopicChange,
  onTargetCountChange,
  onRunPipeline,
  onToggleInclude,
  onSetAllIncluded,
  onMoveStory,
  onOpenNewsletter,
  onOpenSetup,
}: DiscoveriesViewProps) {
  const [filterIndustry, setFilterIndustry] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [includeFilter, setIncludeFilter] = useState<"all" | "included">("all");
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const includedCount = stories.filter((s) => s.included).length;

  const filteredStories = stories.filter((item) => {
    if (filterIndustry !== "All" && item.industry !== filterIndustry) return false;
    if (includeFilter === "included" && !item.included) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.industry.toLowerCase().includes(q) ||
        item.sourceName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const leadStory = filteredStories[0] ?? null;
  const secondaryStories = filteredStories.slice(1, 4);
  const archiveStories = filteredStories.slice(4);

  const presentIndustries = Array.from(new Set(stories.map((s) => s.industry)));

  const ctaLabel =
    autoSendEnabled &&
    (gmailConnected || appsScriptConnected) &&
    subscriberCount > 0
      ? "Fetch, Compose & Send"
      : "Fetch Live Innovations";

  return (
    <div className="space-y-12">
      {/* Masthead / Editorial Controls */}
      {stories.length === 0 ? (
        <>
          <section className="grid grid-cols-1 items-stretch gap-10 border-b border-[#e4e4e0] pb-12 lg:grid-cols-12">
            <div className="flex flex-col justify-between gap-8 lg:col-span-6">
              <div>
                <p className="text-xs font-medium tracking-wider text-[#71716a]">
                  Automated Editorial Workflow · Google Search &amp; Gmail
                </p>
                <h1 className="mt-4 font-serif text-4xl font-semibold leading-[1.12] tracking-tight text-[#141413] lg:text-[50px]">
                  Cross-industry breakthroughs, ready for the inbox.
                </h1>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-[#52524e]">
                  Discover live innovations across industries, filter the stories
                  worth sharing, compose a clean broadsheet edition, and dispatch
                  automatically through your Gmail account with Google Apps
                  Script Properties storing your subscriber list.
                </p>
              </div>

              <div className="space-y-5 border-t border-[#e4e4e0] pt-6">
                <div>
                  <p className="mb-2.5 text-xs font-medium text-[#52524e]">
                    Select industries to cover
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {INDUSTRIES.map((industry) => {
                      const active = selectedIndustries.includes(industry);
                      return (
                        <button
                          key={industry}
                          type="button"
                          onClick={() => onToggleIndustrySelect(industry)}
                          className={`whitespace-nowrap shrink-0 border px-3 py-1.5 text-xs font-medium transition-colors ${
                            active
                              ? "border-[#1e3a8a] bg-[#1e3a8a] text-white"
                              : "border-[#e4e4e0] bg-white text-[#52524e] hover:border-[#141413] hover:text-[#141413]"
                          }`}
                        >
                          {industry}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="focus-topic-empty"
                      className="mb-1.5 block text-xs font-medium text-[#52524e]"
                    >
                      Optional focus theme
                    </label>
                    <input
                      id="focus-topic-empty"
                      type="text"
                      value={focusTopic}
                      onChange={(e) => onFocusTopicChange(e.target.value)}
                      placeholder="e.g., solid-state batteries, autonomous logistics"
                      className="w-full border border-[#c8c8c2] bg-white px-3 py-2 text-sm text-[#141413] placeholder:text-[#71716a] focus:border-[#1e3a8a] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="timeframe-empty"
                      className="mb-1.5 block text-xs font-medium text-[#52524e]"
                    >
                      Time window
                    </label>
                    <select
                      id="timeframe-empty"
                      value={timeframe}
                      onChange={(e) => onTimeframeChange(e.target.value)}
                      className="w-full border border-[#c8c8c2] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1e3a8a] focus:outline-none"
                    >
                      {TIMEFRAMES.map((tf) => (
                        <option key={tf.value} value={tf.value}>
                          {tf.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <button
                    type="button"
                    onClick={onRunPipeline}
                    disabled={isBusy}
                    className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 bg-[#1e3a8a] px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#172554] disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${isBusy ? "animate-spin" : ""}`}
                    />
                    {isBusy ? "Fetching live trends..." : ctaLabel}
                  </button>

                  {!appsScriptConnected && (
                    <button
                      type="button"
                      onClick={onOpenSetup}
                      className="whitespace-nowrap text-sm font-medium text-[#1e3a8a] underline underline-offset-4 transition-colors hover:text-[#172554]"
                    >
                      Connect Gmail &amp; Apps Script
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="relative min-h-[320px] overflow-hidden bg-[#f6f6f4] lg:col-span-6">
              {!heroImgFailed ? (
                <img
                  src={EDITORIAL_IMAGES.hero}
                  alt="Research atrium representing cross-industry innovation reporting"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="h-full w-full object-cover lg:absolute lg:inset-0"
                />
              ) : (
                <div className="flex h-full min-h-[320px] flex-col items-center justify-center bg-[#f6f6f4] p-8 text-center">
                  <p className="font-serif text-2xl font-medium text-[#141413]">
                    Innovation Radar
                  </p>
                  <p className="mt-2 text-sm text-[#71716a]">
                    Cross-Industry Innovation Edition
                  </p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-6 text-white">
                <p className="text-xs font-medium text-white/85">
                  No API keys to configure · No external database
                </p>
                <p className="mt-1 font-serif text-lg font-medium">
                  Live search grounding paired with your own Gmail Apps Script
                  endpoint.
                </p>
              </div>
            </div>
          </section>

          {/* 4-column workflow strip below hero */}
          <section className="grid grid-cols-1 gap-8 border-b border-[#e4e4e0] pb-12 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                num: "01",
                title: "Fetch live discoveries",
                desc: "Searches current announcements across six industries using real web citations and verified publication dates.",
              },
              {
                num: "02",
                title: "Filter and sequence",
                desc: "Toggle stories in or out, filter by sector, reorder editorial priority, and inspect source links directly.",
              },
              {
                num: "03",
                title: "Compose the briefing",
                desc: "Generates a clean subject line, editor's note, table-based HTML email, and plain-text copy ready for Gmail.",
              },
              {
                num: "04",
                title: "Store and send via Gmail",
                desc: "Persists subscribers in Google Apps Script Properties and sends private BCC batches automatically after fetch.",
              },
            ].map((step) => (
              <div key={step.num} className="space-y-2.5">
                <p className="font-mono text-xs tabular-nums text-[#71716a]">
                  {step.num}
                </p>
                <h2 className="font-serif text-lg font-semibold text-[#141413]">
                  {step.title}
                </h2>
                <p className="text-sm leading-relaxed text-[#52524e]">
                  {step.desc}
                </p>
              </div>
            ))}
          </section>
        </>
      ) : (
        <>
          {/* Compact Fetch & Refresh Control Strip */}
          <section className="border-b border-[#e4e4e0] pb-8">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div className="max-w-3xl">
                <p className="text-xs font-medium text-[#71716a]">
                  Current Briefing · {stories.length} discoveries found ·{" "}
                  {includedCount} selected for newsletter
                  {fetchedAt &&
                    ` · Updated ${new Date(fetchedAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`}
                </p>
                <h1 className="mt-2 font-serif text-3xl font-semibold leading-tight text-[#141413] lg:text-4xl">
                  {editionNote || "Cross-industry innovation briefing."}
                </h1>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onOpenNewsletter}
                  className="whitespace-nowrap border border-[#141413] bg-white px-4 py-2 text-sm font-medium text-[#141413] transition-colors hover:bg-[#f6f6f4]"
                >
                  Open Newsletter ({includedCount})
                </button>
                <button
                  type="button"
                  onClick={onRunPipeline}
                  disabled={isBusy}
                  className="inline-flex items-center gap-2 whitespace-nowrap bg-[#1e3a8a] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#172554] disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${isBusy ? "animate-spin" : ""}`}
                  />
                  {pipelineStage === "fetching"
                    ? "Fetching..."
                    : pipelineStage === "composing"
                      ? "Composing..."
                      : pipelineStage === "sending"
                        ? "Sending..."
                        : ctaLabel}
                </button>
              </div>
            </div>

            {/* Refetch Criteria Bar */}
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-[#e4e4e0] pt-5 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-[#71716a]">
                  Sectors:
                </span>
                {INDUSTRIES.map((industry) => {
                  const active = selectedIndustries.includes(industry);
                  return (
                    <button
                      key={industry}
                      type="button"
                      onClick={() => onToggleIndustrySelect(industry)}
                      className={`whitespace-nowrap px-2 py-1 text-xs font-medium transition-colors ${
                        active
                          ? "bg-[#141413] text-white"
                          : "bg-[#f6f6f4] text-[#52524e] hover:text-[#141413]"
                      }`}
                    >
                      {industry}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 text-xs text-[#71716a]">
                  Window
                  <select
                    value={timeframe}
                    onChange={(e) => onTimeframeChange(e.target.value)}
                    className="border border-[#c8c8c2] bg-white px-2 py-1 text-xs text-[#141413]"
                  >
                    {TIMEFRAMES.map((tf) => (
                      <option key={tf.value} value={tf.value}>
                        {tf.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center gap-2 text-xs text-[#71716a]">
                  Stories
                  <select
                    value={targetCount}
                    onChange={(e) => onTargetCountChange(Number(e.target.value))}
                    className="border border-[#c8c8c2] bg-white px-2 py-1 font-mono text-xs tabular-nums text-[#141413]"
                  >
                    {[6, 8, 10, 12].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          </section>

          {/* Filter & Search Toolbar */}
          <section className="flex flex-col justify-between gap-4 border-b border-[#e4e4e0] pb-5 md:flex-row md:items-center">
            <div className="flex flex-wrap items-center gap-1 bg-[#f6f6f4] p-1">
              <button
                type="button"
                onClick={() => setFilterIndustry("All")}
                className={`whitespace-nowrap px-3 py-1.5 text-xs font-medium transition-colors ${
                  filterIndustry === "All"
                    ? "bg-white text-[#141413] shadow-sm"
                    : "text-[#52524e] hover:text-[#141413]"
                }`}
              >
                All ({stories.length})
              </button>
              {presentIndustries.map((ind) => {
                const count = stories.filter((s) => s.industry === ind).length;
                return (
                  <button
                    key={ind}
                    type="button"
                    onClick={() => setFilterIndustry(ind)}
                    className={`whitespace-nowrap px-3 py-1.5 text-xs font-medium transition-colors ${
                      filterIndustry === ind
                        ? "bg-white text-[#141413] shadow-sm"
                        : "text-[#52524e] hover:text-[#141413]"
                    }`}
                  >
                    {ind} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71716a]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter discoveries..."
                  className="w-48 border border-[#c8c8c2] bg-white py-1.5 pl-8 pr-3 text-xs text-[#141413] placeholder:text-[#71716a] focus:border-[#1e3a8a] focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() =>
                  setIncludeFilter((prev) =>
                    prev === "all" ? "included" : "all"
                  )
                }
                className={`whitespace-nowrap border px-3 py-1.5 text-xs font-medium transition-colors ${
                  includeFilter === "included"
                    ? "border-[#1e3a8a] bg-[#1e3a8a] text-white"
                    : "border-[#c8c8c2] bg-white text-[#52524e] hover:text-[#141413]"
                }`}
              >
                {includeFilter === "included" ? "Selected Only" : "Show All"}
              </button>

              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => onSetAllIncluded(true)}
                  className="whitespace-nowrap font-medium text-[#1e3a8a] hover:underline"
                >
                  Select all
                </button>
                <span aria-hidden="true" className="text-[#c8c8c2]">
                  /
                </span>
                <button
                  type="button"
                  onClick={() => onSetAllIncluded(false)}
                  className="whitespace-nowrap font-medium text-[#52524e] hover:text-[#141413] hover:underline"
                >
                  Clear
                </button>
              </div>
            </div>
          </section>

          {filteredStories.length === 0 ? (
            <div className="border border-[#e4e4e0] bg-[#f6f6f4] p-12 text-center">
              <p className="font-serif text-xl font-medium text-[#141413]">
                No discoveries match the current filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setFilterIndustry("All");
                  setSearchQuery("");
                  setIncludeFilter("all");
                }}
                className="mt-4 text-sm font-medium text-[#1e3a8a] underline underline-offset-4"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="space-y-12">
              {/* Tier 1: Lead Story */}
              {leadStory && (
                <article className="grid grid-cols-1 items-stretch gap-8 border-b border-[#e4e4e0] pb-12 lg:grid-cols-12">
                  <div className="flex flex-col justify-between gap-6 lg:col-span-7">
                    <div>
                      <p className="text-xs font-medium text-[#71716a]">
                        Lead Story · {leadStory.industry} · {leadStory.region} ·{" "}
                        {leadStory.publishedDate}
                      </p>
                      <h2 className="mt-3 font-serif text-3xl font-semibold leading-[1.18] text-[#141413] lg:text-4xl">
                        {leadStory.title}
                      </h2>
                      <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#272724]">
                        {leadStory.summary}
                      </p>
                      <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#52524e]">
                        <span className="font-semibold text-[#141413]">
                          Why it matters:{" "}
                        </span>
                        {leadStory.whyItMatters}
                      </p>
                      {leadStory.keyFact && (
                        <p className="mt-3 text-sm font-medium text-[#141413]">
                          Key figure:{" "}
                          <span className="font-normal text-[#52524e]">
                            {leadStory.keyFact}
                          </span>
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#e4e4e0] pt-4">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onToggleInclude(leadStory.id)}
                          className={`inline-flex items-center gap-1.5 whitespace-nowrap border px-3 py-1.5 text-xs font-medium transition-colors ${
                            leadStory.included
                              ? "border-[#1e3a8a] bg-[#1e3a8a] text-white"
                              : "border-[#c8c8c2] bg-white text-[#141413] hover:bg-[#f6f6f4]"
                          }`}
                        >
                          {leadStory.included && <Check className="h-3.5 w-3.5" />}
                          {leadStory.included
                            ? "Included in Edition"
                            : "Add to Edition"}
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onMoveStory(leadStory.id, "down")}
                            aria-label="Move story down"
                            className="border border-[#e4e4e0] p-1.5 text-[#52524e] hover:border-[#141413] hover:text-[#141413]"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {safeExternalUrl(leadStory.sourceUrl) && (
                        <a
                          href={safeExternalUrl(leadStory.sourceUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1e3a8a] hover:underline"
                        >
                          {leadStory.sourceName}
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="relative min-h-[260px] overflow-hidden bg-[#f6f6f4] lg:col-span-5">
                    <img
                      src={
                        getIndustryImage(leadStory.industry) ??
                        EDITORIAL_IMAGES.hero
                      }
                      alt={`${leadStory.industry} visual`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover lg:absolute lg:inset-0"
                    />
                  </div>
                </article>
              )}

              {/* Tier 2: Secondary Features Grid */}
              {secondaryStories.length > 0 && (
                <section className="grid grid-cols-1 gap-8 border-b border-[#e4e4e0] pb-12 md:grid-cols-3">
                  {secondaryStories.map((story) => {
                    const thumb = getIndustryImage(story.industry);
                    const safeUrl = safeExternalUrl(story.sourceUrl);
                    return (
                      <article
                        key={story.id}
                        className="flex flex-col justify-between gap-5"
                      >
                        <div>
                          {thumb && (
                            <div className="mb-4 aspect-[4/3] overflow-hidden bg-[#f6f6f4]">
                              <img
                                src={thumb}
                                alt={`${story.industry} editorial photograph`}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            </div>
                          )}
                          <p className="text-xs font-medium text-[#71716a]">
                            {story.industry} · {story.region} ·{" "}
                            {story.publishedDate}
                          </p>
                          <h3 className="mt-2 font-serif text-xl font-semibold leading-snug text-[#141413]">
                            {story.title}
                          </h3>
                          <p className="mt-2.5 text-sm leading-relaxed text-[#52524e]">
                            {story.summary}
                          </p>
                          {story.keyFact && (
                            <p className="mt-2.5 text-xs font-medium text-[#141413]">
                              {story.keyFact}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-3 border-t border-[#e4e4e0] pt-3.5">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onToggleInclude(story.id)}
                              className={`whitespace-nowrap px-2.5 py-1 text-xs font-medium transition-colors ${
                                story.included
                                  ? "bg-[#1e3a8a] text-white"
                                  : "bg-[#f6f6f4] text-[#52524e] hover:text-[#141413]"
                              }`}
                            >
                              {story.included ? "Included" : "Exclude"}
                            </button>
                            <button
                              type="button"
                              onClick={() => onMoveStory(story.id, "up")}
                              aria-label="Move story up"
                              className="p-1 text-[#71716a] hover:text-[#141413]"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onMoveStory(story.id, "down")}
                              aria-label="Move story down"
                              className="p-1 text-[#71716a] hover:text-[#141413]"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {safeUrl && (
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-w-0 items-center gap-1 text-xs font-medium text-[#1e3a8a] hover:underline"
                            >
                              <span className="truncate max-w-[110px]">
                                {story.sourceName}
                              </span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </section>
              )}

              {/* Tier 3: Additional Discoveries Ledger */}
              {archiveStories.length > 0 && (
                <section>
                  <h2 className="mb-4 font-serif text-xl font-semibold text-[#141413]">
                    Additional Discoveries
                  </h2>
                  <div className="divide-y divide-[#e4e4e0] border-y border-[#e4e4e0]">
                    {archiveStories.map((story, idx) => {
                      const safeUrl = safeExternalUrl(story.sourceUrl);
                      return (
                        <article
                          key={story.id}
                          className="grid grid-cols-1 gap-4 py-6 md:grid-cols-12 md:items-start"
                        >
                          <div className="md:col-span-2">
                            <p className="font-mono text-xs tabular-nums text-[#71716a]">
                              {String(idx + 5).padStart(2, "0")}
                            </p>
                            <p className="mt-1 text-xs font-medium text-[#52524e]">
                              {story.industry}
                            </p>
                            <p className="mt-0.5 text-xs text-[#71716a]">
                              {story.publishedDate}
                            </p>
                          </div>

                          <div className="md:col-span-7">
                            <h3 className="font-serif text-lg font-semibold leading-snug text-[#141413]">
                              {story.title}
                            </h3>
                            <p className="mt-1.5 text-sm leading-relaxed text-[#52524e]">
                              {story.summary}
                            </p>
                            <p className="mt-2 text-xs text-[#71716a]">
                              <span className="font-medium text-[#141413]">
                                Why it matters:
                              </span>{" "}
                              {story.whyItMatters}
                              {story.keyFact ? ` · ${story.keyFact}` : ""}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center justify-start gap-2 md:col-span-3 md:justify-end">
                            <button
                              type="button"
                              onClick={() => onToggleInclude(story.id)}
                              className={`whitespace-nowrap px-2.5 py-1 text-xs font-medium transition-colors ${
                                story.included
                                  ? "bg-[#1e3a8a] text-white"
                                  : "bg-[#f6f6f4] text-[#52524e] hover:text-[#141413]"
                              }`}
                            >
                              {story.included ? "Included" : "Add"}
                            </button>
                            <button
                              type="button"
                              onClick={() => onMoveStory(story.id, "up")}
                              aria-label="Move up"
                              className="border border-[#e4e4e0] p-1 text-[#71716a] hover:text-[#141413]"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onMoveStory(story.id, "down")}
                              aria-label="Move down"
                              className="border border-[#e4e4e0] p-1 text-[#71716a] hover:text-[#141413]"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            {safeUrl && (
                              <a
                                href={safeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-medium text-[#1e3a8a] hover:underline"
                              >
                                {story.sourceName}
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Grounded Sources Footer */}
              {citations.length > 0 && (
                <section className="pt-2">
                  <p className="text-xs font-medium text-[#71716a]">
                    Sources referenced during live search
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-2 text-xs">
                    {citations.map((cite) => (
                      <a
                        key={cite.url}
                        href={cite.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#52524e] underline decoration-[#c8c8c2] underline-offset-4 hover:text-[#1e3a8a]"
                      >
                        <span className="max-w-[240px] truncate">
                          {cite.title}
                        </span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
