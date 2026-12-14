import { Film } from "lucide-react";

interface StudioHeaderProps {
  canExport: boolean;
  onExportClick: () => void;
  onJumpToSection: (sectionId: string) => void;
}

export function StudioHeader({
  canExport,
  onExportClick,
  onJumpToSection,
}: StudioHeaderProps) {
  return (
    <header className="sticky top-0 z-30 h-14 border-b border-[#22262E] bg-[#0B0C0E]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-8 px-4 sm:px-6">
        {/* Zone 1: Single-line wordmark */}
        <a
          href="#preview-section"
          onClick={(e) => {
            e.preventDefault();
            onJumpToSection("preview-section");
          }}
          className="font-display text-lg font-semibold tracking-tight text-[#F3F4F6] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B] rounded-sm"
        >
          Montage
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Workspace sections"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#9CA3AF]"
        >
          <a
            href="#preview-section"
            onClick={(e) => {
              e.preventDefault();
              onJumpToSection("preview-section");
            }}
            className="whitespace-nowrap shrink-0 py-1 hover:text-[#F3F4F6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B] rounded-sm"
          >
            Preview
          </a>
          <a
            href="#script-section"
            onClick={(e) => {
              e.preventDefault();
              onJumpToSection("script-section");
            }}
            className="whitespace-nowrap shrink-0 py-1 hover:text-[#F3F4F6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B] rounded-sm"
          >
            Script
          </a>
          <a
            href="#storyboard-section"
            onClick={(e) => {
              e.preventDefault();
              onJumpToSection("storyboard-section");
            }}
            className="whitespace-nowrap shrink-0 py-1 hover:text-[#F3F4F6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B] rounded-sm"
          >
            Storyboard
          </a>
          <a
            href="#timeline-section"
            onClick={(e) => {
              e.preventDefault();
              onJumpToSection("timeline-section");
            }}
            className="whitespace-nowrap shrink-0 py-1 hover:text-[#F3F4F6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B] rounded-sm"
          >
            Timeline
          </a>
        </nav>

        {/* Zone 3: Single primary CTA */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onExportClick}
            disabled={!canExport}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-[#E59A2B] px-4 text-sm font-semibold text-[#0B0C0E] whitespace-nowrap shrink-0 transition-colors hover:bg-[#F0AA40] active:bg-[#D48A1E] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F0AA40] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0C0E]"
          >
            <Film className="h-4 w-4" aria-hidden="true" />
            Export Video
          </button>
        </div>
      </div>
    </header>
  );
}
