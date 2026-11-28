import { useState } from 'react';
import { ExternalLink, HeartPulse, Home, Shield } from 'lucide-react';
import { AGE_RANGE_META, HEALTH_GUIDANCE_SECTIONS } from '../data/catalog';
import type { AgeRange, UserProfile } from '../types/air';

interface HealthViewProps {
  profile: UserProfile;
}

export function HealthView({ profile }: HealthViewProps) {
  const [selectedGroup, setSelectedGroup] = useState<AgeRange>(
    profile.guardianMode ? 'child' : profile.ageRange
  );

  const activeSection =
    HEALTH_GUIDANCE_SECTIONS.ageGroups.find((g) => g.id === selectedGroup) ||
    HEALTH_GUIDANCE_SECTIONS.ageGroups[0];

  return (
    <div className="space-y-6">
      {/* Header & Non-Diagnostic Notice */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Health & Respiratory Guidance
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Practical, calm, age-appropriate steps to reduce air pollution exposure during commutes, play, exercise, and time indoors.
            </p>
          </div>
          <div className="text-xs text-slate-500 font-medium">
            Active profile: {AGE_RANGE_META[profile.ageRange].label}
            {profile.guardianMode ? ' · Parent / Guardian mode on' : ''}
          </div>
        </div>

        <div
          role="note"
          className="bg-[#f6f9f8] border border-slate-200 rounded-lg p-4 flex items-start gap-3 text-xs text-slate-700"
        >
          <HeartPulse className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            This guidance is general public-health education and is not medical diagnosis or treatment. If you or someone in your care experiences chest tightness, wheezing, persistent shortness of breath, or dizziness, seek professional medical care promptly.
          </p>
        </div>
      </section>

      {/* Age-Group Selector & Parent/Guardian Guidance */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <h2 className="text-base font-bold text-slate-900">Age-Appropriate Guidance</h2>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {HEALTH_GUIDANCE_SECTIONS.ageGroups.map((group) => {
              const active = group.id === selectedGroup;
              return (
                <button
                  key={group.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedGroup(group.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {group.id === 'child'
                    ? 'Children (Parents)'
                    : group.id === 'student'
                      ? 'Students'
                      : group.id === 'adult'
                        ? 'Adults'
                        : 'Older Adults'}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <h3 className="text-lg font-bold text-slate-900">{activeSection.title}</h3>
            <p className="text-xs text-slate-500 mt-0.5">{activeSection.subtitle}</p>
          </div>
          <ul className="space-y-3 pt-1">
            {activeSection.bullets.map((bullet) => (
              <li
                key={bullet}
                className="flex items-start gap-3 text-sm text-slate-700 leading-relaxed"
              >
                <span
                  aria-hidden="true"
                  className="mt-2 w-1.5 h-1.5 rounded-full bg-teal-700 shrink-0"
                />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Masks & Indoor Air Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Shield className="w-5 h-5 text-teal-700" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">
              When Masks Help — and Their Limits
            </h2>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-emerald-800">When a respirator helps</h3>
            <ul className="space-y-2">
              {HEALTH_GUIDANCE_SECTIONS.maskGuidance.whenHelpful.map((line) => (
                <li key={line} className="text-sm text-slate-700 leading-relaxed flex items-start gap-2.5">
                  <span aria-hidden="true" className="mt-2 w-1.5 h-1.5 rounded-full bg-emerald-700 shrink-0" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-100">
            <h3 className="text-xs font-semibold text-amber-800">Important limitations</h3>
            <ul className="space-y-2">
              {HEALTH_GUIDANCE_SECTIONS.maskGuidance.limits.map((line) => (
                <li key={line} className="text-sm text-slate-700 leading-relaxed flex items-start gap-2.5">
                  <span aria-hidden="true" className="mt-2 w-1.5 h-1.5 rounded-full bg-amber-600 shrink-0" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Home className="w-5 h-5 text-teal-700" aria-hidden="true" />
              <h2 className="text-base font-bold text-slate-900">
                Poor-Air Days & Indoor Air Care
              </h2>
            </div>
            <ul className="space-y-3">
              {HEALTH_GUIDANCE_SECTIONS.indoorCare.map((line) => (
                <li key={line} className="text-sm text-slate-700 leading-relaxed flex items-start gap-2.5">
                  <span aria-hidden="true" className="mt-2 w-1.5 h-1.5 rounded-full bg-teal-700 shrink-0" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-2">
            <h3 className="text-xs font-semibold text-slate-600">Trusted Public Health Sources</h3>
            <div className="flex flex-col gap-1.5">
              {HEALTH_GUIDANCE_SECTIONS.sources.map((src) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-800 hover:underline"
                >
                  <span>{src.name}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Practical Low-Cost Indoor Air Quality Hacks */}
      <section
        aria-label="Practical indoor air quality hacks"
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-base font-bold text-slate-900">
            Practical Indoor Air Quality Hacks for Winter Smog Days
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Affordable, everyday home adjustments that lower particle infiltration and indoor soot without sacrificing safe warmth.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {HEALTH_GUIDANCE_SECTIONS.indoorHacks.map((item) => (
            <article
              key={item.title}
              className="rounded-xl border border-slate-200 bg-[#f6f9f8] p-4 space-y-2"
            >
              <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
              <p className="text-xs text-slate-700 leading-relaxed">{item.hack}</p>
              <p className="text-xs text-teal-900 bg-white border border-teal-200/80 rounded-lg px-3 py-2 leading-relaxed">
                <strong>Direct impact: </strong>
                {item.directImpact}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
