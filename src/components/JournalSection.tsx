import React, { useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { JOURNAL_ENTRIES } from '../data/seedProperties.ts';
import type { JournalEntry } from '../types/property.ts';
import { applyCardTiltAndSpotlight, resetCardTilt } from '../utils/motion.ts';

export const JournalSection: React.FC = () => {
  const [activeEntry, setActiveEntry] = useState<JournalEntry | null>(null);

  return (
    <section
      id="journal"
      aria-labelledby="journal-heading"
      className="bg-[#FBF9F5] border-b border-[#E4DDD2]"
    >
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 py-20 sm:py-24">
        <div className="max-w-2xl mb-12">
          <p className="text-[12px] tracking-[0.1em] text-[#8C6526] mb-3">
            Editorial Monographs
          </p>
          <h2
            id="journal-heading"
            className="font-serif text-[clamp(2rem,3.6vw,3.1rem)] font-normal leading-[1.08] text-[#191715]"
          >
            Notes on Architecture &amp; Site
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {JOURNAL_ENTRIES.map((entry) => (
            <article
              key={entry.id}
              onMouseMove={(e) => applyCardTiltAndSpotlight(e, 4.5, 5.5)}
              onMouseLeave={resetCardTilt}
              className="ev-tilt-card ev-spotlight-surface group border border-[#E4DDD2] bg-[#FBF9F5] p-7 sm:p-8 flex flex-col justify-between transition-colors hover:bg-[#F3EFE8]/45"
            >
              <div className="relative z-[2]">
                <p className="text-[11px] tracking-[0.08em] text-[#6E675F]">
                  {entry.category} · {entry.published}
                </p>
                <h3 className="mt-3 font-serif text-[26px] leading-[1.16] font-normal text-[#191715] transition-colors group-hover:text-[#8C6526]">
                  {entry.title}
                </h3>
                <p className="mt-3 text-[14px] leading-[1.65] text-[#5F584F]">
                  {entry.deck}
                </p>
              </div>

              <div className="relative z-[2] mt-6 flex items-center justify-between text-[12px]">
                <span className="text-[#6E675F]">{entry.readTime}</span>
                <button
                  type="button"
                  data-cursor="READ"
                  onClick={() => setActiveEntry(entry)}
                  className="inline-flex items-center gap-1.5 font-medium text-[#191715] hover:text-[#8C6526] transition-colors cursor-pointer min-h-[36px]"
                >
                  <span>Read note</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>

      {/* Simple reading dialog */}
      {activeEntry && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="journal-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#11100E]/70 p-4"
          onClick={() => setActiveEntry(null)}
        >
          <div
            className="ev-modal-3d w-full max-w-2xl bg-[#FBF9F5] border border-[#E4DDD2] p-6 sm:p-10 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#E4DDD2]">
              <div>
                <p className="text-[11px] tracking-[0.08em] text-[#8C6526]">
                  {activeEntry.issue} · {activeEntry.published}
                </p>
                <h3
                  id="journal-dialog-title"
                  className="mt-2 font-serif text-[32px] leading-[1.1] text-[#191715]"
                >
                  {activeEntry.title}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close article"
                onClick={() => setActiveEntry(null)}
                className="w-10 h-10 inline-flex items-center justify-center border border-[#E4DDD2] hover:bg-[#191715] hover:text-[#FBF9F5] transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-6 font-serif italic text-[19px] leading-[1.5] text-[#4A443C]">
              {activeEntry.deck}
            </p>
            <p className="mt-5 text-[15px] leading-[1.8] text-[#2F2A25]">
              {activeEntry.body}
            </p>
          </div>
        </div>
      )}
    </section>
  );
};
