import React, { useMemo } from 'react';
import { usePrayerStore } from '../stores/prayerStore';
import { PrayerName } from '../types';
import { Moon, Star, Check, Flame, Calendar, Clock, Sun } from 'lucide-react';
import { motion } from 'framer-motion';
import { format, parseISO, subDays } from 'date-fns';
import { Link } from 'react-router-dom';
import { usePrayerTimes } from '../hooks/usePrayerTimes';
import { useToday } from '../hooks/useToday';
import { formatDuration } from '../services/prayerTimes';

export default function PrayersPage() {
  const logs = usePrayerStore((s) => s.logs);
  const togglePrayer = usePrayerStore((s) => s.togglePrayer);
  const isPrayerCompleted = usePrayerStore((s) => s.isPrayerCompleted);
  const getDailyCompletion = usePrayerStore((s) => s.getDailyCompletion);
  const streak = usePrayerStore((s) => s.getStreak());

  const todayStr = useToday();
  const { now, slots, current, next, location } = usePrayerTimes();
  const todayProgress = useMemo(() => getDailyCompletion(todayStr), [logs, todayStr]);

  // Last 7 days helper
  const last7Days = useMemo(() => {
    const dates = [];
    for (let i = 6; i >= 0; i--) {
      dates.push(subDays(parseISO(todayStr), i));
    }
    return dates;
  }, [todayStr]);

  const prayerIcons: Record<PrayerName, typeof Moon> = {
    [PrayerName.FAJR]: Star,
    [PrayerName.DHUHR]: Sun,
    [PrayerName.ASR]: Clock,
    [PrayerName.MAGHRIB]: Calendar,
    [PrayerName.ISHA]: Moon,
  };

  const prayerDescriptions: Record<PrayerName, string> = {
    [PrayerName.FAJR]: 'Dawn prayer — start your day with focus.',
    [PrayerName.DHUHR]: 'Noon prayer — mid-day reset and mindfulness.',
    [PrayerName.ASR]: 'Afternoon prayer — break up your study session.',
    [PrayerName.MAGHRIB]: 'Sunset prayer — transition to evening reflect.',
    [PrayerName.ISHA]: 'Night prayer — end the day with gratitude.',
  };

  const completedTodayCount = Object.values(PrayerName).filter((p) =>
    isPrayerCompleted(p, todayStr)
  ).length;

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 className="font-display" style={{ fontSize: 28, fontWeight: 600, marginBottom: 4, letterSpacing: '-0.03em', color: 'var(--color-text-primary)' }}>Prayers</h1>
          <p style={{ fontSize: 13.5, color: 'var(--color-text-muted)' }}>{current
              ? `${current.prayer} until ${format(current.end, 'HH:mm')}, ${formatDuration(current.end.getTime() - now.getTime())} left.`
              : next
                ? `Next is ${next.prayer} at ${format(next.start, 'HH:mm')}, in ${formatDuration(next.start.getTime() - now.getTime())}.`
                : 'Prayer times cannot be calculated for this place today.'}{' '}
            Times for <Link to="/settings" style={{ textDecoration: 'underline' }}>{location.name}</Link>.
          </p>
        </div>
      </div>

      {/* Progress & Streak Card */}
      <div className="tendly-card" style={{ padding: '24px', display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'center' }}>
        <div style={{ flex: '1 1 200px' }}>
          <h3 className="font-display" style={{ fontSize: 16, fontWeight: 600, marginBottom: 6 }}>Today&apos;s prayers</h3>
          <p style={{ fontSize: 13, color: 'var(--color-text-muted)', marginBottom: 16 }}>
            {todayProgress === 100 ? "All 5 prayers completed today." : todayProgress > 0 ? "Progress logged. Keep going." : "Track your prayers to build your daily routine."}
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="progress-bar" style={{ height: 8, flex: 1 }}>
              <div className="progress-bar-fill" style={{ width: `${todayProgress}%`, background: 'var(--color-moss)' }} />
            </div>
            <span className="tabular-nums" style={{ fontSize: 14, fontWeight: 600, minWidth: 42, textAlign: 'right' }}>{todayProgress}%</span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 16, flexShrink: 0 }}>
          <div className="tendly-subtile" style={{ padding: '14px 20px', textAlign: 'center', minWidth: 120 }}>
            <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginBottom: 4 }}>Completed today</div>
            <div className="font-display tabular-nums" style={{ fontSize: 22, fontWeight: 600, color: 'var(--color-text-primary)' }}>
              {completedTodayCount} <span style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>/ 5</span>
            </div>
          </div>
          <div className="tendly-subtile" style={{ padding: '14px 20px', textAlign: 'center', minWidth: 120 }}>
            <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginBottom: 4 }}>Current streak</div>
            <div className="font-display tabular-nums" style={{ fontSize: 22, fontWeight: 600, color: 'var(--color-moss)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
              <Flame size={20} fill="currentColor" />
              {streak}d
            </div>
          </div>
        </div>
      </div>

      {/* Prayers Cards Grid */}
      <div>
        <h2 className="font-display" style={{ fontSize: 15, fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: 14 }}>Daily prayers</h2>
        <motion.div 
          initial="hidden"
          animate="show"
          variants={{
            hidden: { opacity: 0 },
            show: {
              opacity: 1,
              transition: {
                staggerChildren: 0.05
              }
            }
          }}
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 16 }}
        >
          {Object.values(PrayerName).map((prayer) => {
            const completed = isPrayerCompleted(prayer, todayStr);
            const PrayerIcon = prayerIcons[prayer];
            const slot = slots.find((s) => s.prayer === prayer);
            const isNow = current?.prayer === prayer && current.dateKey === todayStr;
            return (
              <motion.div
                variants={{
                  hidden: { opacity: 0, y: 12 },
                  show: { opacity: 1, y: 0 }
                }}
                key={prayer}
                className="tendly-card"
                style={{
                  padding: '20px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  justifyContent: 'space-between',
                  borderColor: completed || isNow ? 'var(--primary)' : 'var(--color-border)',
                  background: completed ? 'var(--color-accent-soft)' : 'var(--color-bg-card)',
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <PrayerIcon size={20} style={{ color: completed ? 'var(--primary)' : 'var(--color-text-secondary)' }} />
                    {slot && (
                      <span className="tabular-nums" style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)' }}>
                        {isNow && <span style={{ color: 'var(--color-moss)', marginRight: 6 }}>Now</span>}
                        {format(slot.start, 'HH:mm')}
                      </span>
                    )}
                  </div>
                  <h4 className="font-display" style={{ fontSize: 16, fontWeight: 600, color: 'var(--color-text-primary)' }}>{prayer}</h4>
                  <p style={{ fontSize: 11.5, color: 'var(--color-text-muted)', marginTop: 4, lineHeight: 1.4 }}>
                    {prayerDescriptions[prayer]}
                  </p>
                </div>

                <button
                  onClick={() => togglePrayer(prayer, todayStr)}
                  className={`btn ${completed ? 'btn-secondary' : 'btn-primary'}`}
                  style={{
                    width: '100%',
                    gap: 6,
                    padding: '8px 14px',
                    marginTop: 12,
                  }}
                >
                  {completed ? (
                    <>
                      <Check size={14} strokeWidth={2.5} /> Completed
                    </>
                  ) : (
                    'Mark completed'
                  )}
                </button>
              </motion.div>
            );
          })}
        </motion.div>
      </div>

      {/* Weekly Tracker Grid */}
      <div className="tendly-card" style={{ padding: '24px' }}>
        <h3 className="font-display" style={{ fontSize: 16, fontWeight: 600, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--color-text-primary)' }}>
          <Calendar size={18} style={{ color: 'var(--color-text-secondary)' }} /> Weekly history log
        </h3>
        
        <div style={{ overflowX: 'auto' }}>
          <div style={{ minWidth: 640 }}>
            {/* Header row */}
            <div style={{ display: 'grid', gridTemplateColumns: '130px repeat(7, 1fr)', borderBottom: '1px solid var(--color-border)', paddingBottom: 12, fontWeight: 600, fontSize: 13, color: 'var(--color-text-muted)' }}>
              <div>Prayer</div>
              {last7Days.map((d) => (
                <div key={d.toISOString()} style={{ textAlign: 'center' }}>
                  {format(d, 'EEE')} ({format(d, 'd')})
                </div>
              ))}
            </div>

            {/* Prayer rows */}
            {Object.values(PrayerName).map((prayer) => {
              const PrayerIcon = prayerIcons[prayer];
              return (
                <div
                  key={prayer}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '130px repeat(7, 1fr)',
                    alignItems: 'center',
                    padding: '14px 0',
                    borderBottom: '1px solid var(--color-border)',
                  }}
                >
                  <div style={{ fontWeight: 600, fontSize: 13, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--color-text-primary)' }}>
                    <PrayerIcon size={15} style={{ color: 'var(--color-accent)' }} />
                    <span>{prayer}</span>
                  </div>
                  {last7Days.map((d) => {
                    const dateStr = format(d, 'yyyy-MM-dd');
                    const completed = isPrayerCompleted(prayer, dateStr);
                    const isToday = dateStr === todayStr;

                    return (
                      <div key={dateStr} style={{ display: 'flex', justifyContent: 'center' }}>
                        <button
                          onClick={() => togglePrayer(prayer, dateStr)}
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: '6px',
                            border: isToday && !completed ? '1.5px solid var(--primary)' : 'none',
                            background: completed ? 'var(--color-moss)' : 'var(--color-heat-0)',
                            cursor: 'pointer',
                            transition: 'background-color 0.15s ease',
                          }}
                          title={`${prayer} — ${format(d, 'EEEE, MMM d')}: ${completed ? 'Completed' : 'Not completed'}`}
                        />
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
