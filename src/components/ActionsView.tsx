import { Award, CheckCircle2, Flame, Leaf } from 'lucide-react';
import { REDUCTION_ACTIONS } from '../data/catalog';
import { calculateActionStats } from '../utils/airQuality';
import type { ReductionActionDef, ReductionActionLog } from '../types/air';

interface ActionsViewProps {
  actionLogs: ReductionActionLog[];
  onLogAction: (action: ReductionActionDef) => Promise<void>;
}

const CATEGORY_LABELS: Record<ReductionActionDef['category'], string> = {
  mobility: 'Low-emission mobility',
  energy: 'Home energy',
  cooking: 'Cleaner cooking',
  community: 'Community habits',
};

export function ActionsView({ actionLogs, onLogAction }: ActionsViewProps) {
  const stats = calculateActionStats(actionLogs);
  const todayKey = new Date().toISOString().slice(0, 10);
  const loggedTodaySet = new Set(
    actionLogs.filter((l) => l.dateKey === todayKey).map((l) => l.actionId)
  );
  const progressPct = Math.min(100, Math.round((stats.thisWeekLogs / stats.weeklyGoal) * 100));

  return (
    <div className="space-y-6">
      {/* Clear separation banner + Progress summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Practical Pollution-Reduction Actions
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Personal protection steps keep you safe today; the everyday choices below help reduce emissions over time across neighborhoods and cities. Every small habit adds up—no single choice needs to be perfect, and individual actions do not instantly lower today’s local AQI reading.
            </p>
          </div>
          <div className="text-right font-mono tabular-nums">
            <div className="text-xs font-sans text-slate-500">Current milestone</div>
            <div className="text-base font-bold text-teal-800 inline-flex items-center gap-1.5 mt-0.5">
              <Award className="w-4 h-4" aria-hidden="true" />
              <span>{stats.badgeTitle}</span>
            </div>
          </div>
        </div>

        {/* 3-stat progress strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
          <div className="bg-[#f6f9f8] border border-slate-200 rounded-lg p-4">
            <p className="text-xs font-medium text-slate-500">Weekly Goal Progress</p>
            <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-1">
              {stats.thisWeekLogs} / {stats.weeklyGoal}
            </p>
            <div className="mt-2 h-2 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-teal-700 rounded-full transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="bg-[#f6f9f8] border border-slate-200 rounded-lg p-4">
            <p className="text-xs font-medium text-slate-500">Active Day Streak</p>
            <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-1 inline-flex items-center gap-2">
              <Flame className="w-5 h-5 text-amber-600" aria-hidden="true" />
              <span>{stats.streakDays} {stats.streakDays === 1 ? 'day' : 'days'}</span>
            </p>
            <p className="text-xs text-slate-500 mt-1">Encouraging steady habits at your own pace</p>
          </div>

          <div className="bg-[#f6f9f8] border border-slate-200 rounded-lg p-4">
            <p className="text-xs font-medium text-slate-500">Total Logged Actions</p>
            <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-1 inline-flex items-center gap-2">
              <Leaf className="w-5 h-5 text-emerald-700" aria-hidden="true" />
              <span>{stats.totalLogs}</span>
            </p>
            <p className="text-xs text-slate-500 mt-1">Saved to your private account history</p>
          </div>
        </div>
      </section>

      {/* Action Cards Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {REDUCTION_ACTIONS.map((action) => {
          const doneToday = loggedTodaySet.has(action.id);
          return (
            <article
              key={action.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <p className="text-xs font-semibold text-teal-800">
                  {CATEGORY_LABELS[action.category]}
                </p>
                <h2 className="text-base font-bold text-slate-900 leading-snug">
                  {action.title}
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">{action.description}</p>
                <p className="text-xs text-slate-500 leading-relaxed pt-1 border-t border-slate-100">
                  {action.whyItMatters}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onLogAction(action)}
                className={`w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold rounded-lg transition-colors min-h-[40px] ${
                  doneToday
                    ? 'bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100'
                    : 'bg-slate-900 text-white hover:bg-slate-800'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>{doneToday ? 'Logged Today (+1 Again)' : 'Log This Action Today'}</span>
              </button>
            </article>
          );
        })}
      </section>
    </div>
  );
}
