import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { MessageSquareText, MessageSquareWarning, MailOpen, Mail, Clock, Building2 } from 'lucide-react';
import { useFeedbacks } from '../../hooks/useQueries.js';
import { setFeedbackRead } from '../../api/feedbacks.js';
import { fullName, fmtDateTime } from '../../lib/format.js';
import { toThaiError } from '../../lib/errors.js';
import { useToast } from '../../components/ui/Toast.jsx';
import Button from '../../components/ui/Button.jsx';
import Avatar from '../../components/Avatar.jsx';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/States.jsx';

export default function FeedbacksPage() {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const feedbacks = useFeedbacks(unreadOnly);
  const toast = useToast();
  const queryClient = useQueryClient();
  const [busyIds, setBusyIds] = useState(() => new Set());

  const toggleRead = async (item) => {
    if (busyIds.has(item.id)) return;
    setBusyIds((prev) => new Set(prev).add(item.id));
    const nextIsRead = !item.is_read;
    try {
      await setFeedbackRead(item.id, nextIsRead);
      queryClient.setQueriesData({ queryKey: ['admin-pending-counts'] }, (old) => {
        if (!old) return old;
        const pendingEvents = old.pendingEvents ?? 0;
        const delta = nextIsRead ? -1 : 1;
        const unreadFeedbacks = Math.max(0, (old.unreadFeedbacks ?? 0) + delta);
        return { pendingEvents, unreadFeedbacks, total: pendingEvents + unreadFeedbacks };
      });
      queryClient.invalidateQueries({ queryKey: ['feedbacks'] });
      queryClient.invalidateQueries({ queryKey: ['admin-pending-counts'] });
      toast(item.is_read ? 'ทำเครื่องหมายว่ายังไม่อ่านแล้ว' : 'ทำเครื่องหมายว่าอ่านแล้ว');
    } catch (err) {
      toast(toThaiError(err, 'อัปเดตไม่สำเร็จ'), 'error');
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2.5 text-ink">
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-sm shadow-indigo-500/25 shrink-0">
              <MessageSquareText className="w-5 h-5" aria-hidden />
            </span>
            <span>คำติชม</span>
          </h1>
          {!feedbacks.isPending && !feedbacks.isError && (
            <span className="text-xs font-semibold text-ink/60 bg-white border border-line/85 rounded-full px-2.5 py-0.5 shadow-2xs whitespace-nowrap">
              {(feedbacks.data ?? []).length} รายการ
            </span>
          )}
        </div>

        {/* Segmented filter pill */}
        <div className="inline-flex items-center bg-white border border-line/85 rounded-xl p-1 shadow-2xs">
          <button
            type="button"
            onClick={() => setUnreadOnly(false)}
            className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              !unreadOnly
                ? 'bg-gradient-to-r from-cobalt to-indigo-600 text-white shadow-xs'
                : 'text-ink/60 hover:text-ink hover:bg-surface'
            }`}
          >
            ทั้งหมด
          </button>
          <button
            type="button"
            onClick={() => setUnreadOnly(true)}
            className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              unreadOnly
                ? 'bg-gradient-to-r from-cobalt to-indigo-600 text-white shadow-xs'
                : 'text-ink/60 hover:text-ink hover:bg-surface'
            }`}
          >
            เฉพาะที่ยังไม่อ่าน
          </button>
        </div>
      </div>

      {feedbacks.isPending ? <LoadingState /> : feedbacks.isError ? (
        <ErrorState message={toThaiError(feedbacks.error)} onRetry={feedbacks.refetch} />
      ) : (feedbacks.data ?? []).length === 0 ? (
        <EmptyState
          icon={MessageSquareWarning}
          title={unreadOnly ? 'ไม่มีคำติชมที่ยังไม่อ่าน' : 'ยังไม่มีคำติชม'}
          hint={unreadOnly ? 'สลับไปดู "ทั้งหมด" เพื่อดูคำติชมที่อ่านแล้ว' : 'คำติชมที่นักศึกษาส่งจากหน้า เกี่ยวกับเรา จะแสดงที่นี่'}
        />
      ) : (
        <div className="space-y-3">
          {(feedbacks.data ?? []).map((f, idx) => (
            <article
              key={f.id}
              style={{ animationDelay: `${Math.min(idx, 6) * 45}ms` }}
              className={`bg-white rounded-2xl border p-4 sm:p-5 transition-all animate-fade-up card-hover ${
                f.is_read
                  ? 'border-line/80 bg-white/85'
                  : 'border-cobalt/25 border-l-4 border-l-cobalt shadow-sm shadow-cobalt/5'
              }`}
            >
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="flex items-start gap-3 min-w-0">
                  <Avatar url={f.profiles?.avatar_url} name={fullName(f.profiles)} size="w-10 h-10 text-sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-sm sm:text-base text-ink leading-snug">
                        {fullName(f.profiles)}
                      </p>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-ink/65 bg-surface border border-line/70 rounded-full px-2.5 py-0.5">
                        <Building2 className="w-3 h-3 text-cobalt/70" aria-hidden />
                        {f.profiles?.departments?.name ?? 'ไม่ระบุแผนก'}
                      </span>
                    </div>
                    <p className="inline-flex items-center gap-1 text-xs text-ink/45 mt-1">
                      <Clock className="w-3 h-3" aria-hidden />
                      {fmtDateTime(f.created_at)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!f.is_read && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold bg-gradient-to-r from-blue-50 to-indigo-50 text-cobalt border border-cobalt/20 rounded-full px-2.5 py-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-cobalt" aria-hidden />
                      ใหม่
                    </span>
                  )}
                  <Button
                    variant={f.is_read ? 'ghost' : 'secondary'}
                    size="sm"
                    onClick={() => toggleRead(f)}
                    loading={busyIds.has(f.id)}
                  >
                    {f.is_read
                      ? <><Mail className="w-4 h-4" /> ยังไม่อ่าน</>
                      : <><MailOpen className="w-4 h-4" /> อ่านแล้ว</>}
                  </Button>
                </div>
              </div>

              <div className={`mt-3.5 rounded-xl border px-4 py-3 text-sm whitespace-pre-line break-words [overflow-wrap:anywhere] leading-relaxed ${
                f.is_read
                  ? 'bg-surface/50 border-line/50 text-ink/70'
                  : 'bg-gradient-to-br from-surface/80 to-blue-50/35 border-line/65 text-ink/90'
              }`}>
                {f.message}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}