import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  Calendar,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  FolderPlus,
  LayoutGrid,
  List,
  MapPin,
  Pencil,
  Plus,
  Repeat,
  Search,
  Table as TableIcon,
  Trash2,
  X,
} from 'lucide-react';
import { db } from '../../firebase/config';
import { useAuth } from '../../context/AuthContext';
import { usePortal } from '../../context/PortalContext';
import { useLanguage } from '../../context/LanguageContext';
import { cleanObjectReplacementChars } from '../../utils/fontManager';
import { RECURRENCE_OPTIONS } from '../CalendarScheduleHub';
import { WorshipRichTextArea } from '../WorshipPostEditor';
import {
  doesOccurInRange,
  doesOccurOnDate,
  extractItemDate,
  formatHumanDate,
  getItemTimestampMs,
  getMonthBounds,
  getTodayYMD,
  getWeekBounds,
  getYearBounds,
  toYMD,
} from '../../utils/calendarRecurrence';

const DEFAULT_SCHEDULE_FORMATS = [
  { id: 'daily', name: 'Daily', icon: '☀️', badge: 'bg-amber-50 text-amber-800 border-amber-300' },
  { id: 'education', name: 'Education', icon: '📚', badge: 'bg-indigo-50 text-indigo-800 border-indigo-300' },
  { id: 'worship', name: 'Worship', icon: '🕊️', badge: 'bg-blue-50 text-blue-800 border-blue-300' },
  { id: 'prayer', name: 'Prayer', icon: '🕯️', badge: 'bg-purple-50 text-purple-800 border-purple-300' },
  { id: 'youth', name: 'Youth & Kids', icon: '🌟', badge: 'bg-rose-50 text-rose-800 border-rose-300' },
];

const FORMAT_COLOR_CHOICES = [
  { label: 'Gold', badge: 'bg-amber-50 text-amber-800 border-amber-300' },
  { label: 'Indigo', badge: 'bg-indigo-50 text-indigo-800 border-indigo-300' },
  { label: 'Emerald', badge: 'bg-emerald-50 text-emerald-800 border-emerald-300' },
  { label: 'Blue', badge: 'bg-blue-50 text-blue-800 border-blue-300' },
  { label: 'Purple', badge: 'bg-purple-50 text-purple-800 border-purple-300' },
  { label: 'Rose', badge: 'bg-rose-50 text-rose-800 border-rose-300' },
  { label: 'Teal', badge: 'bg-teal-50 text-teal-800 border-teal-300' },
  { label: 'Slate', badge: 'bg-slate-100 text-slate-800 border-slate-300' },
];

const FORMAT_ICONS = ['📌', '☀️', '📚', '🕊️', '🕯️', '🌟', '🎶', '📖', '🏛️', '🤝', '🎯', '🗓️'];

function stripHtml(raw = '') {
  return cleanObjectReplacementChars(String(raw || ''))
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getRecurrenceLabel(id) {
  const found = RECURRENCE_OPTIONS.find((r) => r.id === id);
  return found ? found.label : id && id !== 'none' ? id : 'One-Time';
}

function FormatManagerModal({ open, onClose, onCreateFormat }) {
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('📌');
  const [badge, setBadge] = useState(FORMAT_COLOR_CHOICES[0].badge);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onCreateFormat({
        id: name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `fmt-${Date.now()}`,
        name: name.trim(),
        icon,
        badge,
      });
      setName('');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[220] bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <FolderPlus className="w-5 h-5 text-[#C59B27]" />
            <h3 className="text-base font-extrabold text-[#071B3B]">Create New Schedule Format</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Format / Section Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Daily, Education, Fasting, Music Practice..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Icon</label>
            <div className="flex flex-wrap gap-1.5">
              {FORMAT_ICONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setIcon(ic)}
                  className={`w-9 h-9 rounded-xl border text-base cursor-pointer ${
                    icon === ic ? 'bg-[#071B3B] border-[#071B3B] scale-105' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  {ic}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Badge Color</label>
            <div className="flex flex-wrap gap-1.5">
              {FORMAT_COLOR_CHOICES.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => setBadge(c.badge)}
                  className={`px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer ${c.badge} ${
                    badge === c.badge ? 'ring-2 ring-[#071B3B]' : ''
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold cursor-pointer">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="px-5 py-2 rounded-xl bg-[#071B3B] text-[#F4B942] text-xs font-black uppercase cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Creating...' : 'Create Format'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

function ScheduleEditorModal({ open, initialItem, formats, activeFormatId, prefillDate, onClose, onOpenNewFormat, onSave }) {
  const richRef = useRef(null);
  const today = getTodayYMD();

  const [title, setTitle] = useState(cleanObjectReplacementChars(initialItem?.title || initialItem?.titleEn || ''));
  const [formatId, setFormatId] = useState(
    initialItem?.scheduleFormat || (activeFormatId !== 'all' ? activeFormatId : formats[0]?.id || 'daily')
  );
  const [date, setDate] = useState(extractItemDate(initialItem) || prefillDate || today);
  const [endDate, setEndDate] = useState(initialItem?.endDate || '');
  const [time, setTime] = useState(initialItem?.eventTime || initialItem?.time || '09:00 AM - 10:00 AM');
  const [recurrence, setRecurrence] = useState(
    initialItem?.recurrence || (activeFormatId === 'daily' ? 'daily' : 'none')
  );
  const [repeatUntil, setRepeatUntil] = useState(initialItem?.repeatUntil || '');
  const [location, setLocation] = useState(initialItem?.eventLocation || '');
  const [status, setStatus] = useState(initialItem?.scheduleStatus || 'Scheduled');
  const [desc, setDesc] = useState(cleanObjectReplacementChars(initialItem?.desc || initialItem?.content || ''));
  const [visible, setVisible] = useState(initialItem ? initialItem.visible !== false : true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a schedule title.');
      return;
    }
    const liveHtml = richRef.current ? richRef.current.innerHTML : desc;
    const liveText = richRef.current ? (richRef.current.textContent || '').trim() : '';
    const finalDesc =
      !liveText && richRef.current && !richRef.current.querySelector('li, img, hr')
        ? ''
        : cleanObjectReplacementChars((liveHtml || desc || '').trim());

    setError('');
    setSaving(true);
    try {
      await onSave({
        title: cleanObjectReplacementChars(title.trim()),
        scheduleFormat: formatId,
        eventDate: date || today,
        endDate: endDate.trim() || null,
        eventTime: time.trim() || null,
        recurrence: recurrence || 'none',
        repeatUntil: recurrence !== 'none' && repeatUntil.trim() ? repeatUntil.trim() : null,
        eventLocation: location.trim() || null,
        scheduleStatus: status,
        desc: finalDesc,
        visible,
      });
      onClose();
    } catch (err) {
      setError(err?.message || 'Failed to save schedule.');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[200] bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-white rounded-3xl border border-slate-200 shadow-2xl p-5 sm:p-7 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#071B3B] text-[#F4B942] flex items-center justify-center">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#071B3B]">
                {initialItem ? 'Edit Schedule Item' : 'Add Schedule Plan'}
              </h2>
              <p className="text-[11px] text-slate-500">Organize by custom format, date range & recurrence</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-xl hover:bg-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">{error}</div>}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Schedule Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Morning Bible Study / Sabbath Education Class"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700">Schedule Format / Section</label>
                <button
                  type="button"
                  onClick={onOpenNewFormat}
                  className="text-[11px] font-bold text-[#9A6B16] hover:underline cursor-pointer"
                >
                  + New Format
                </button>
              </div>
              <select
                value={formatId}
                onChange={(e) => setFormatId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
              >
                {formats.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.icon} {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
              >
                <option value="Scheduled">Scheduled</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Start Date *</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">End Date (Optional)</label>
              <input
                type="date"
                value={endDate}
                min={date || undefined}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Time / Slot</label>
              <input
                type="text"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                placeholder="09:00 AM - 10:30 AM"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Repeat Frequency</label>
              <select
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
              >
                {RECURRENCE_OPTIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Venue / Link</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Classroom / Hall / Zoom"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Plan & Notes</label>
            <WorshipRichTextArea
              key={initialItem?.id || 'new-sched-rich'}
              domRef={richRef}
              initialHtml={desc}
              placeholder="Write curriculum, plan steps, topics, or paste links..."
              onChange={setDesc}
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setVisible((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer ${
                visible ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              {visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{visible ? 'Public' : 'Hidden'}</span>
            </button>

            <div className="flex items-center gap-2">
              <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold cursor-pointer">
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[#071B3B] text-[#F4B942] text-xs font-black uppercase inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                <span>{saving ? 'Saving...' : initialItem ? 'Update Schedule' : 'Add Schedule'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

export default function ScheduleHub({ isAdmin = false }) {
  const { pageContents } = usePortal();
  const { currentUser } = useAuth();
  const { isTelugu } = useLanguage();

  const todayYMD = getTodayYMD();
  const [formats, setFormats] = useState(DEFAULT_SCHEDULE_FORMATS);
  const [activeFormat, setActiveFormat] = useState('all'); // 'all' | formatId
  const [horizon, setHorizon] = useState('all'); // all | day | week | month | year | range
  const [rangeFrom, setRangeFrom] = useState(todayYMD);
  const [rangeTo, setRangeTo] = useState(todayYMD);
  const [selectedDate, setSelectedDate] = useState('');
  const [viewMode, setViewMode] = useState('list'); // calendar | list | table | grid
  const [search, setSearch] = useState('');

  const [monthCursor, setMonthCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const [formatModalOpen, setFormatModalOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [prefillDate, setPrefillDate] = useState('');

  // Live custom schedule formats stored in Firestore site_settings/schedule_formats
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'site_settings', 'schedule_formats'),
      (snap) => {
        if (snap.exists() && Array.isArray(snap.data()?.formats) && snap.data().formats.length > 0) {
          setFormats(snap.data().formats);
        } else {
          setFormats(DEFAULT_SCHEDULE_FORMATS);
        }
      },
      () => setFormats(DEFAULT_SCHEDULE_FORMATS)
    );
    return () => unsub();
  }, []);

  const allSchedules = useMemo(() => {
    return (pageContents || []).filter((item) => {
      if (!isAdmin && item.visible === false) return false;
      const slug = (item.pageSlug || '').toLowerCase();
      return slug === 'schedule' || item.itemType === 'schedule';
    });
  }, [pageContents, isAdmin]);

  const formatMap = useMemo(() => {
    const map = new Map();
    formats.forEach((f) => map.set(f.id, f));
    return map;
  }, [formats]);

  const activeRangeBounds = useMemo(() => {
    const anchor = selectedDate || todayYMD;
    if (horizon === 'day') return { from: anchor, to: anchor };
    if (horizon === 'week') return getWeekBounds(anchor);
    if (horizon === 'month') return getMonthBounds(anchor);
    if (horizon === 'year') return getYearBounds(anchor);
    if (horizon === 'range' && rangeFrom && rangeTo) {
      return rangeFrom <= rangeTo ? { from: rangeFrom, to: rangeTo } : { from: rangeTo, to: rangeFrom };
    }
    return null;
  }, [horizon, selectedDate, todayYMD, rangeFrom, rangeTo]);

  const filteredSchedules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allSchedules
      .filter((item) => {
        if (activeFormat !== 'all' && (item.scheduleFormat || 'daily') !== activeFormat) return false;
        if (selectedDate && !doesOccurOnDate(item, selectedDate)) return false;
        if (activeRangeBounds && !doesOccurInRange(item, activeRangeBounds.from, activeRangeBounds.to)) {
          return false;
        }
        if (!q) return true;
        const t = (item.title || item.titleEn || '').toLowerCase();
        const d = stripHtml(item.desc || item.content || '').toLowerCase();
        const fmt = (formatMap.get(item.scheduleFormat)?.name || '').toLowerCase();
        return t.includes(q) || d.includes(q) || fmt.includes(q);
      })
      .sort((a, b) => getItemTimestampMs(b) - getItemTimestampMs(a));
  }, [allSchedules, activeFormat, selectedDate, activeRangeBounds, search, formatMap]);

  const calendarDays = useMemo(() => {
    const y = monthCursor.getFullYear();
    const m = monthCursor.getMonth();
    const firstDow = new Date(y, m, 1).getDay();
    const totalDays = new Date(y, m + 1, 0).getDate();
    const prevTotal = new Date(y, m, 0).getDate();
    const cells = [];

    for (let i = firstDow - 1; i >= 0; i -= 1) {
      const d = new Date(y, m - 1, prevTotal - i);
      cells.push({ day: d.getDate(), ymd: toYMD(d), inMonth: false });
    }
    for (let i = 1; i <= totalDays; i += 1) {
      const d = new Date(y, m, i);
      cells.push({ day: i, ymd: toYMD(d), inMonth: true });
    }
    const rem = (7 - (cells.length % 7)) % 7;
    for (let i = 1; i <= rem; i += 1) {
      const d = new Date(y, m + 1, i);
      cells.push({ day: i, ymd: toYMD(d), inMonth: false });
    }
    return cells;
  }, [monthCursor]);

  const dayScheduleMap = useMemo(() => {
    const map = {};
    const scoped = allSchedules.filter(
      (item) => activeFormat === 'all' || (item.scheduleFormat || 'daily') === activeFormat
    );
    calendarDays.forEach((c) => {
      const hits = scoped.filter((item) => doesOccurOnDate(item, c.ymd));
      if (hits.length > 0) map[c.ymd] = hits;
    });
    return map;
  }, [calendarDays, allSchedules, activeFormat]);

  const handleCreateFormat = async (newFmt) => {
    const exists = formats.some((f) => f.id === newFmt.id);
    const uniqueFmt = exists ? { ...newFmt, id: `${newFmt.id}-${Date.now().toString().slice(-4)}` } : newFmt;
    const next = [...formats, uniqueFmt];
    setFormats(next);
    await setDoc(doc(db, 'site_settings', 'schedule_formats'), { formats: next, updatedAt: serverTimestamp() });
    setActiveFormat(uniqueFmt.id);
  };

  const handleDeleteFormat = async (fmtId, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm('Remove this schedule format section?')) return;
    const next = formats.filter((f) => f.id !== fmtId);
    setFormats(next);
    if (activeFormat === fmtId) setActiveFormat('all');
    await setDoc(doc(db, 'site_settings', 'schedule_formats'), { formats: next, updatedAt: serverTimestamp() });
  };

  const handleSaveSchedule = async (data) => {
    const payload = {
      categorySlug: 'home',
      pageSlug: 'schedule',
      targetPages: ['schedule'],
      itemType: 'schedule',
      title: data.title,
      titleEn: data.title,
      titleTe: data.title,
      desc: data.desc,
      descEn: data.desc,
      descTe: data.desc,
      content: data.desc,
      scheduleFormat: data.scheduleFormat,
      scheduleStatus: data.scheduleStatus,
      eventDate: data.eventDate,
      date: data.eventDate,
      endDate: data.endDate,
      eventTime: data.eventTime,
      time: data.eventTime,
      eventLocation: data.eventLocation,
      recurrence: data.recurrence,
      repeatUntil: data.repeatUntil,
      visible: data.visible,
      updatedAt: serverTimestamp(),
    };
    if (editingItem?.id) {
      await updateDoc(doc(db, 'page_contents', editingItem.id), payload);
    } else {
      payload.createdAt = serverTimestamp();
      payload.authorEmail = currentUser?.email || 'admin11008@gmail.com';
      await addDoc(collection(db, 'page_contents'), payload);
    }
  };

  const handleDeleteSchedule = async (id, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm('Delete this schedule item?')) return;
    await deleteDoc(doc(db, 'page_contents', id));
  };

  const monthLabel = monthCursor.toLocaleDateString(isTelugu ? 'te-IN' : 'en-US', {
    month: 'long',
    year: 'numeric',
  });

  const renderCalendar = (isBig) => (
    <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-[#C59B27]" />
          <h3 className={`font-extrabold text-[#071B3B] ${isBig ? 'text-base sm:text-lg' : 'text-sm'}`}>
            {monthLabel}
          </h3>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setMonthCursor(new Date(now.getFullYear(), now.getMonth(), 1));
              setSelectedDate(todayYMD);
            }}
            className="px-2 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 text-[10px] font-bold cursor-pointer"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setMonthCursor((p) => new Date(p.getFullYear(), p.getMonth() - 1, 1))}
            className="p-1 rounded-lg border border-slate-200 hover:bg-slate-100 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setMonthCursor((p) => new Date(p.getFullYear(), p.getMonth() + 1, 1))}
            className="p-1 rounded-lg border border-slate-200 hover:bg-slate-100 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <div key={d} className="py-1">{d}</div>
        ))}
      </div>

      <div className={`grid grid-cols-7 ${isBig ? 'gap-1.5' : 'gap-1'}`}>
        {calendarDays.map((cell) => {
          const items = dayScheduleMap[cell.ymd] || [];
          const isToday = cell.ymd === todayYMD;
          const isSelected = cell.ymd === selectedDate;
          return (
            <button
              key={cell.ymd}
              type="button"
              onClick={() => setSelectedDate(isSelected ? '' : cell.ymd)}
              className={`rounded-xl border text-left transition cursor-pointer flex flex-col justify-between ${
                isBig ? 'min-h-[92px] p-2' : 'min-h-[38px] p-1 items-center justify-center'
              } ${
                isSelected
                  ? 'bg-[#071B3B] text-white border-[#071B3B] ring-2 ring-[#F4B942]'
                  : isToday
                  ? 'bg-amber-50 border-[#C59B27] text-[#071B3B]'
                  : cell.inMonth
                  ? 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800'
                  : 'bg-slate-50/50 border-slate-100 text-slate-400'
              }`}
            >
              <div className={`flex items-center ${isBig ? 'justify-between w-full' : 'justify-center gap-0.5'}`}>
                <span className={`${isBig ? 'text-xs' : 'text-[11px]'} font-extrabold`}>{cell.day}</span>
                {items.length > 0 && (
                  <span
                    className={`rounded-full font-black ${
                      isBig ? 'text-[9px] px-1.5' : 'w-1.5 h-1.5'
                    } ${isSelected ? 'bg-[#F4B942] text-[#071B3B]' : isBig ? 'bg-amber-100 text-amber-900' : 'bg-[#C59B27]'}`}
                  >
                    {isBig ? items.length : ''}
                  </span>
                )}
              </div>

              {isBig && items.length > 0 && (
                <div className="space-y-0.5 mt-1 w-full">
                  {items.slice(0, 3).map((it) => {
                    const fmt = formatMap.get(it.scheduleFormat);
                    return (
                      <div
                        key={it.id}
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded truncate ${
                          isSelected ? 'bg-white/15 text-white' : fmt?.badge || 'bg-slate-100 text-slate-800'
                        }`}
                      >
                        {fmt?.icon || '📌'} {it.title || it.titleEn}
                      </div>
                    );
                  })}
                  {items.length > 3 && (
                    <div className="text-[9px] font-bold opacity-75">+{items.length - 3} more</div>
                  )}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {selectedDate && (
        <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
          <span className="font-bold text-[#071B3B]">Selected: {formatHumanDate(selectedDate, isTelugu)}</span>
          <button
            type="button"
            onClick={() => setSelectedDate('')}
            className="text-rose-600 font-bold hover:underline cursor-pointer"
          >
            Clear
          </button>
        </div>
      )}

      {isAdmin && (
        <button
          type="button"
          onClick={() => {
            setEditingItem(null);
            setPrefillDate(selectedDate || todayYMD);
            setEditorOpen(true);
          }}
          className="w-full py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-[#071B3B] border border-[#C59B27]/50 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 text-[#C59B27]" />
          <span>Add Schedule {selectedDate ? `(${selectedDate})` : ''}</span>
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#071B3B] via-[#0F294A] to-[#173B6B] text-white p-6 sm:p-7 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-[#F4B942] text-[11px] font-black uppercase tracking-wider">
              <CalendarClock className="w-3.5 h-3.5" />
              <span>Dynamic Multi-Format Schedule</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {isTelugu ? 'షెడ్యూల్ & ప్లానింగ్ హబ్' : 'Schedule & Planner Hub'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 max-w-2xl">
              Organize unlimited custom schedule sections (Daily, Education, Worship & more), switch views, and filter by Day, Week, Month, Year, or Day-to-Day range.
            </p>
          </div>

          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setFormatModalOpen(true)}
                className="px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/25 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FolderPlus className="w-4 h-4 text-[#F4B942]" />
                <span>New Format</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setPrefillDate(selectedDate || todayYMD);
                  setEditorOpen(true);
                }}
                className="px-5 py-2.5 rounded-2xl bg-[#F4B942] hover:bg-[#e5aa32] text-[#071B3B] font-black text-xs uppercase tracking-wider inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                <span>New Schedule</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Unlimited Schedule Formats Bar */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveFormat('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
              activeFormat === 'all'
                ? 'bg-[#071B3B] text-[#F4B942] shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            All Formats ({allSchedules.length})
          </button>

          {formats.map((fmt) => {
            const count = allSchedules.filter((s) => (s.scheduleFormat || 'daily') === fmt.id).length;
            const active = activeFormat === fmt.id;
            return (
              <div key={fmt.id} className="inline-flex items-center">
                <button
                  type="button"
                  onClick={() => setActiveFormat(fmt.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#071B3B] text-[#F4B942] border-[#071B3B]'
                      : `${fmt.badge} hover:opacity-90`
                  }`}
                >
                  <span>{fmt.icon}</span>
                  <span>{fmt.name}</span>
                  <span className="opacity-75">({count})</span>
                </button>
                {isAdmin && formats.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => handleDeleteFormat(fmt.id, e)}
                    title={`Delete ${fmt.name} format`}
                    className="-ml-1.5 p-1 rounded-full bg-white border border-slate-200 text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
            );
          })}

          {isAdmin && (
            <button
              type="button"
              onClick={() => setFormatModalOpen(true)}
              className="px-3 py-1.5 rounded-xl border border-dashed border-[#C59B27] text-[#9A6B16] hover:bg-amber-50 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Create Format
            </button>
          )}
        </div>

        {/* Time Horizon Filters (All, Day, Week, Month, Year, Day-to-Day) + Search + View Modes */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2.5 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: 'All Time' },
              { id: 'day', label: 'Day' },
              { id: 'week', label: 'Week' },
              { id: 'month', label: 'Month' },
              { id: 'year', label: 'Year' },
              { id: 'range', label: 'Day to Day' },
            ].map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => setHorizon(h.id)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  horizon === h.id
                    ? 'bg-amber-200 text-amber-950'
                    : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {h.label}
              </button>
            ))}

            {horizon === 'range' && (
              <div className="flex items-center gap-1.5 ml-1">
                <input
                  type="date"
                  value={rangeFrom}
                  onChange={(e) => setRangeFrom(e.target.value)}
                  className="px-2 py-1 rounded-lg border border-slate-300 text-xs font-semibold"
                />
                <span className="text-xs font-bold text-slate-400">to</span>
                <input
                  type="date"
                  value={rangeTo}
                  onChange={(e) => setRangeTo(e.target.value)}
                  className="px-2 py-1 rounded-lg border border-slate-300 text-xs font-semibold"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-48">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search schedule..."
                className="w-full pl-8 pr-7 py-1.5 rounded-xl border border-slate-200 text-xs"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 border border-slate-200">
              {[
                { id: 'calendar', icon: Calendar, label: 'Calendar' },
                { id: 'list', icon: List, label: 'List' },
                { id: 'table', icon: TableIcon, label: 'Table' },
                { id: 'grid', icon: LayoutGrid, label: 'Grid' },
              ].map((v) => {
                const Icon = v.icon;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setViewMode(v.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                      viewMode === v.id ? 'bg-[#071B3B] text-[#F4B942] shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{v.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Layout:
          - Calendar View -> Calendar BIG full-width + day items below
          - List / Table / Grid View -> Main view (left/wide) + Compact Mini Calendar (right/side) */}
      {viewMode === 'calendar' ? (
        <div className="space-y-5">
          {renderCalendar(true)}
          <div className="space-y-3">
            <h3 className="text-sm font-extrabold text-[#071B3B]">
              {selectedDate
                ? `Schedules on ${formatHumanDate(selectedDate, isTelugu)} (${filteredSchedules.length})`
                : `All Matching Schedules (${filteredSchedules.length})`}
            </h3>
            {filteredSchedules.length === 0 ? (
              <p className="text-xs text-slate-500 p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center">
                No schedule items match this selection.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredSchedules.map((item) => {
                  const fmt = formatMap.get(item.scheduleFormat);
                  return (
                    <div
                      key={item.id}
                      className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${fmt?.badge || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                          {fmt?.icon || '📌'} {fmt?.name || item.scheduleFormat || 'Daily'}
                        </span>
                        {isAdmin && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => { setEditingItem(item); setEditorOpen(true); }}
                              className="p-1 text-slate-400 hover:text-[#071B3B] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleDeleteSchedule(item.id, e)}
                              className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                      <h4 className="font-extrabold text-sm text-[#071B3B]">{item.title || item.titleEn}</h4>
                      <div className="text-[11px] text-slate-600 space-y-0.5 font-medium">
                        <div>🗓 {formatHumanDate(extractItemDate(item), isTelugu)}</div>
                        {item.eventTime && <div>⏰ {item.eventTime}</div>}
                        {item.recurrence && item.recurrence !== 'none' && (
                          <div className="text-amber-800">🔁 {getRecurrenceLabel(item.recurrence)}</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Main Wide Schedule View: List | Table | Grid */}
          <div className="lg:col-span-8 xl:col-span-9 space-y-3">
            {filteredSchedules.length === 0 ? (
              <div className="p-10 text-center rounded-3xl border border-dashed border-slate-300 bg-slate-50/60 space-y-3">
                <CalendarClock className="w-10 h-10 text-[#C59B27] mx-auto" />
                <h3 className="text-base font-extrabold text-[#071B3B]">No schedules found</h3>
                <p className="text-xs text-slate-500">
                  {selectedDate ? `Nothing scheduled for ${selectedDate}.` : 'Add a schedule plan or create a custom schedule format.'}
                </p>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => { setEditingItem(null); setPrefillDate(selectedDate || todayYMD); setEditorOpen(true); }}
                    className="px-4 py-2 rounded-xl bg-[#071B3B] text-[#F4B942] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Add Schedule
                  </button>
                )}
              </div>
            ) : viewMode === 'table' ? (
              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[11px]">
                      <th className="py-3 px-4">Format</th>
                      <th className="py-3 px-4">Plan / Title</th>
                      <th className="py-3 px-4">Date & Repeat</th>
                      <th className="py-3 px-4">Time & Venue</th>
                      <th className="py-3 px-4">Status</th>
                      {isAdmin && <th className="py-3 px-4 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredSchedules.map((item) => {
                      const fmt = formatMap.get(item.scheduleFormat);
                      return (
                        <tr key={item.id} className="hover:bg-amber-50/40">
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${fmt?.badge || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                              {fmt?.icon || '📌'} {fmt?.name || item.scheduleFormat || 'Daily'}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-[#071B3B]">{item.title || item.titleEn}</div>
                            {stripHtml(item.desc || item.content || '') && (
                              <div className="text-[11px] text-slate-500 line-clamp-1">
                                {stripHtml(item.desc || item.content || '')}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="font-semibold text-slate-800">{extractItemDate(item)}</div>
                            {item.recurrence && item.recurrence !== 'none' && (
                              <div className="text-[10px] text-amber-800 font-bold">{getRecurrenceLabel(item.recurrence)}</div>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-slate-700">{item.eventTime || '-'}</div>
                            {item.eventLocation && <div className="text-[10px] text-slate-500">{item.eventLocation}</div>}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                              {item.scheduleStatus || 'Scheduled'}
                            </span>
                          </td>
                          {isAdmin && (
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => { setEditingItem(item); setEditorOpen(true); }}
                                className="p-1 text-slate-400 hover:text-[#071B3B] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handleDeleteSchedule(item.id, e)}
                                className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredSchedules.map((item) => {
                  const fmt = formatMap.get(item.scheduleFormat);
                  const plainDesc = stripHtml(item.desc || item.content || '');
                  return (
                    <div key={item.id} className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-[#C59B27] transition shadow-2xs space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${fmt?.badge || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                          {fmt?.icon || '📌'} {fmt?.name || item.scheduleFormat || 'Daily'}
                        </span>
                        {isAdmin && (
                          <div className="flex items-center gap-1">
                            <button type="button" onClick={() => { setEditingItem(item); setEditorOpen(true); }} className="p-1 text-slate-400 hover:text-[#071B3B] cursor-pointer">
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" onClick={(e) => handleDeleteSchedule(item.id, e)} className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                      <h4 className="font-extrabold text-sm sm:text-base text-[#071B3B]">{item.title || item.titleEn}</h4>
                      <div className="text-xs text-slate-600 space-y-1 font-medium">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-[#C59B27]" />
                          <span>{formatHumanDate(extractItemDate(item), isTelugu)}</span>
                        </div>
                        {item.eventTime && (
                          <div className="flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-[#C59B27]" />
                            <span>{item.eventTime}</span>
                          </div>
                        )}
                        {item.recurrence && item.recurrence !== 'none' && (
                          <div className="inline-flex items-center gap-1 text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 text-[10px]">
                            <Repeat className="w-3 h-3" /> {getRecurrenceLabel(item.recurrence)}
                          </div>
                        )}
                      </div>
                      {plainDesc && <p className="text-xs text-slate-500 line-clamp-3">{plainDesc}</p>}
                    </div>
                  );
                })}
              </div>
            ) : (
              /* List View */
              <div className="space-y-3">
                {filteredSchedules.map((item) => {
                  const fmt = formatMap.get(item.scheduleFormat);
                  const plainDesc = stripHtml(item.desc || item.content || '');
                  return (
                    <div key={item.id} className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-[#C59B27] transition shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${fmt?.badge || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                            {fmt?.icon || '📌'} {fmt?.name || item.scheduleFormat || 'Daily'}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                            {item.scheduleStatus || 'Scheduled'}
                          </span>
                          {item.recurrence && item.recurrence !== 'none' && (
                            <span className="inline-flex items-center gap-1 text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 text-[10px] font-bold">
                              <Repeat className="w-3 h-3" /> {getRecurrenceLabel(item.recurrence)}
                            </span>
                          )}
                        </div>
                        <h4 className="font-extrabold text-sm sm:text-base text-[#071B3B]">{item.title || item.titleEn}</h4>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 font-semibold">
                          <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-[#C59B27]" /> {formatHumanDate(extractItemDate(item), isTelugu)}</span>
                          {item.eventTime && <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-[#C59B27]" /> {item.eventTime}</span>}
                          {item.eventLocation && <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-rose-500" /> {item.eventLocation}</span>}
                        </div>
                        {plainDesc && <p className="text-xs text-slate-500 line-clamp-2">{plainDesc}</p>}
                      </div>

                      {isAdmin && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => { setEditingItem(item); setEditorOpen(true); }}
                            className="p-2 rounded-xl text-slate-400 hover:text-[#071B3B] hover:bg-slate-100 cursor-pointer"
                            title="Edit Schedule"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteSchedule(item.id, e)}
                            className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Delete Schedule"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Compact Side Mini Calendar for selecting dates */}
          <div className="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-24">
            {renderCalendar(false)}
          </div>
        </div>
      )}

      <FormatManagerModal
        open={formatModalOpen}
        onClose={() => setFormatModalOpen(false)}
        onCreateFormat={handleCreateFormat}
      />

      <ScheduleEditorModal
        key={editingItem?.id || `new-sched-${activeFormat}-${prefillDate}`}
        open={editorOpen}
        initialItem={editingItem}
        formats={formats}
        activeFormatId={activeFormat}
        prefillDate={prefillDate}
        onClose={() => { setEditorOpen(false); setEditingItem(null); }}
        onOpenNewFormat={() => setFormatModalOpen(true)}
        onSave={handleSaveSchedule}
      />
    </div>
  );
}
