import { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  Calendar,
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  Flame,
  LayoutGrid,
  List,
  MapPin,
  Pencil,
  Pin,
  Plus,
  Repeat,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { db } from '../../firebase/config';
import { useAuth } from '../../context/AuthContext';
import { usePortal } from '../../context/PortalContext';
import { useLanguage } from '../../context/LanguageContext';
import { uploadToSniDriveOrFallback } from '../../utils/googleDriveUpload';
import { cleanObjectReplacementChars } from '../../utils/fontManager';
import {
  EVENT_TYPES,
  RECURRENCE_OPTIONS,
  downloadICSFile,
  getGoogleCalendarUrl,
} from '../CalendarScheduleHub';
import { WorshipRichTextArea } from '../WorshipPostEditor';
import {
  doesOccurInRange,
  doesOccurOnDate,
  extractItemDate,
  formatHumanDate,
  getItemTimestampMs,
  getMonthBounds,
  getNextOccurrenceYMD,
  getRelativeDayBadge,
  getTodayYMD,
  getWeekBounds,
  toYMD,
} from '../../utils/calendarRecurrence';

function stripHtml(raw = '') {
  return cleanObjectReplacementChars(String(raw || ''))
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getRecurrenceLabel(id) {
  const found = RECURRENCE_OPTIONS.find((r) => r.id === id);
  return found ? found.label : id && id !== 'none' ? id : 'One-Time Event';
}

const TIME_PRESETS = [
  '05:00 AM - 06:30 AM',
  '10:00 AM - 12:30 PM',
  '02:00 PM - 04:30 PM',
  '06:00 PM - 08:30 PM',
  '07:30 PM - 09:30 PM',
  'All Day',
];

const VENUE_PRESETS = [
  'Main Fellowship Hall',
  'Upper Room Sanctuary',
  'Prayer Hall',
  'Youth Center',
  'Online / Live Stream',
];

function EventEditorModal({ open, initialEvent, prefillDate, onClose, onSave }) {
  const fileRef = useRef(null);
  const richRef = useRef(null);
  const today = getTodayYMD();

  const [title, setTitle] = useState(
    cleanObjectReplacementChars(initialEvent?.title || initialEvent?.titleEn || '')
  );
  const [desc, setDesc] = useState(
    cleanObjectReplacementChars(initialEvent?.desc || initialEvent?.content || '')
  );
  const [imageUrl, setImageUrl] = useState(initialEvent?.imageUrl || '');
  const [eventDate, setEventDate] = useState(
    extractItemDate(initialEvent) || prefillDate || today
  );
  const [endDate, setEndDate] = useState(initialEvent?.endDate || '');
  const [eventTime, setEventTime] = useState(
    initialEvent?.eventTime || initialEvent?.time || '10:00 AM - 12:30 PM'
  );
  const [eventType, setEventType] = useState(initialEvent?.eventType || 'Worship Service');
  const [customTypeInput, setCustomTypeInput] = useState('');
  const [eventLocation, setEventLocation] = useState(
    initialEvent?.eventLocation || initialEvent?.location || ''
  );
  const [recurrence, setRecurrence] = useState(initialEvent?.recurrence || 'none');
  const [repeatUntil, setRepeatUntil] = useState(initialEvent?.repeatUntil || '');
  const [isPinned, setIsPinned] = useState(Boolean(initialEvent?.isPinned));
  const [visible, setVisible] = useState(initialEvent ? initialEvent.visible !== false : true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleUploadImage = async (file) => {
    setError('');
    setUploading(true);
    try {
      const dataUrl = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (ev) => resolve(ev.target?.result || '');
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
      const uploaded = await uploadToSniDriveOrFallback(file, {
        fileName: file.name,
        mimeType: file.type,
        subFolder: 'Images',
        fallbackDataUrl: dataUrl,
      });
      if (uploaded?.url) setImageUrl(uploaded.url);
    } catch (err) {
      setError(err?.message || 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter an Event Title.');
      return;
    }
    if (!eventDate) {
      setError('Please select an Event Date.');
      return;
    }
    const finalType = customTypeInput.trim() || eventType;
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
        desc: finalDesc,
        imageUrl: imageUrl.trim() || null,
        eventDate,
        endDate: endDate.trim() || null,
        eventTime: eventTime.trim() || null,
        eventType: finalType,
        eventLocation: eventLocation.trim() || null,
        recurrence: recurrence || 'none',
        repeatUntil: recurrence !== 'none' && repeatUntil.trim() ? repeatUntil.trim() : null,
        isPinned,
        visible,
      });
      onClose();
    } catch (err) {
      setError(err?.message || 'Failed to save event.');
    } finally {
      setSaving(false);
    }
  };

  const modal = (
    <div className="fixed inset-0 z-[200] bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-slate-200 p-5 sm:p-7 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#071B3B] text-[#F4B942] flex items-center justify-center">
              <CalendarPlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#071B3B]">
                {initialEvent ? 'Edit Event' : 'Create New Event'}
              </h2>
              <p className="text-[11px] text-slate-500">
                Auto-syncs to Events Calendar & New Updates feed
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Event Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Special Sabbath Assembly / Youth Camp"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#C59B27]/40"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Start Date *</label>
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                End Date <span className="text-slate-400 font-normal">(Optional multi-day)</span>
              </label>
              <input
                type="date"
                value={endDate}
                min={eventDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Event Time / Hours</label>
            <input
              type="text"
              value={eventTime}
              onChange={(e) => setEventTime(e.target.value)}
              placeholder="e.g. 10:00 AM - 12:30 PM"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold mb-1.5"
            />
            <div className="flex flex-wrap gap-1.5">
              {TIME_PRESETS.map((tp) => (
                <button
                  key={tp}
                  type="button"
                  onClick={() => setEventTime(tp)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                    eventTime === tp
                      ? 'bg-[#071B3B] text-[#F4B942] border-[#071B3B]'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-amber-50'
                  }`}
                >
                  {tp}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Category / Event Type</label>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
              >
                {EVENT_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.icon} {t.labelEn}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={customTypeInput}
                onChange={(e) => setCustomTypeInput(e.target.value)}
                placeholder="Or type custom category..."
                className="w-full mt-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Venue / Location</label>
              <input
                type="text"
                value={eventLocation}
                onChange={(e) => setEventLocation(e.target.value)}
                placeholder="Main Fellowship Hall / Online"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold mb-1.5"
              />
              <div className="flex flex-wrap gap-1">
                {VENUE_PRESETS.map((vp) => (
                  <button
                    key={vp}
                    type="button"
                    onClick={() => setEventLocation(vp)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold border cursor-pointer ${
                      eventLocation === vp
                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    {vp}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200/80">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1 flex items-center gap-1.5">
                <Repeat className="w-3.5 h-3.5 text-[#C59B27]" />
                <span>Repeat / Recurrence</span>
              </label>
              <select
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs font-semibold"
              >
                {RECURRENCE_OPTIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Repeat Until <span className="text-slate-500 font-normal">(Optional)</span>
              </label>
              <input
                type="date"
                value={repeatUntil}
                disabled={recurrence === 'none'}
                onChange={(e) => setRepeatUntil(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs font-semibold disabled:opacity-50"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Event Banner / Poster Image
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Paste image URL or upload..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUploadImage(f);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{uploading ? 'Uploading...' : 'Upload'}</span>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Event Description & Details
            </label>
            <WorshipRichTextArea
              key={initialEvent?.id || 'new-event-rich'}
              domRef={richRef}
              initialHtml={desc}
              placeholder="Write event details, agenda, special guests, or paste links..."
              onChange={setDesc}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPinned((p) => !p)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer ${
                  isPinned
                    ? 'bg-amber-100 text-amber-900 border-amber-300'
                    : 'bg-slate-50 text-slate-600 border-slate-200'
                }`}
              >
                <Pin className="w-3.5 h-3.5" />
                <span>{isPinned ? 'Featured Top' : 'Pin Top'}</span>
              </button>
              <button
                type="button"
                onClick={() => setVisible((v) => !v)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer ${
                  visible
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                {visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{visible ? 'Public' : 'Hidden'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || uploading}
                className="px-5 py-2 rounded-xl bg-[#071B3B] hover:bg-[#0F294A] text-[#F4B942] text-xs font-black uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                <span>{saving ? 'Saving...' : initialEvent ? 'Update Event' : 'Publish Event'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}

export default function EventsHub({ isAdmin = false }) {
  const { pageContents } = usePortal();
  const { currentUser } = useAuth();
  const { isTelugu } = useLanguage();
  const navigate = useNavigate();

  const todayYMD = getTodayYMD();
  const [monthCursor, setMonthCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState('');
  const [rangeTab, setRangeTab] = useState('all'); // all | today | upcoming | this_week | this_month | repeating | past
  const [selectedType, setSelectedType] = useState('all');
  const [search, setSearch] = useState('');
  const [sortMode, setSortMode] = useState('newest'); // newest | upcoming | oldest
  const [viewMode, setViewMode] = useState('tracker'); // tracker | grid | list | calendar
  const [copiedId, setCopiedId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [prefillDate, setPrefillDate] = useState('');

  const allEvents = useMemo(() => {
    return (pageContents || []).filter((item) => {
      if (!isAdmin && item.visible === false) return false;
      const slug = (item.pageSlug || '').toLowerCase();
      return slug === 'events' || item.itemType === 'event';
    });
  }, [pageContents, isAdmin]);

  const stats = useMemo(() => {
    const week = getWeekBounds(todayYMD);
    return {
      total: allEvents.length,
      today: allEvents.filter((e) => doesOccurOnDate(e, todayYMD)).length,
      upcoming: allEvents.filter((e) => {
        const next = getNextOccurrenceYMD(e, todayYMD);
        return next && next >= todayYMD;
      }).length,
      thisWeek: allEvents.filter((e) => doesOccurInRange(e, week.from, week.to)).length,
      repeating: allEvents.filter((e) => e.recurrence && e.recurrence !== 'none').length,
    };
  }, [allEvents, todayYMD]);

  const spotlightEvent = useMemo(() => {
    const upcoming = allEvents
      .map((ev) => ({ ev, nextDate: getNextOccurrenceYMD(ev, todayYMD) }))
      .filter((x) => x.nextDate && x.nextDate >= todayYMD)
      .sort((a, b) => a.nextDate.localeCompare(b.nextDate));
    return upcoming[0] || null;
  }, [allEvents, todayYMD]);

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

  const dayEventsMap = useMemo(() => {
    const map = {};
    calendarDays.forEach((c) => {
      const matches = allEvents.filter((ev) => doesOccurOnDate(ev, c.ymd));
      if (matches.length > 0) map[c.ymd] = matches;
    });
    return map;
  }, [calendarDays, allEvents]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const week = getWeekBounds(todayYMD);
    const month = getMonthBounds(todayYMD);

    const list = allEvents.filter((ev) => {
      if (selectedDate && !doesOccurOnDate(ev, selectedDate)) return false;
      if (selectedType !== 'all' && (ev.eventType || 'Worship Service') !== selectedType) return false;

      if (rangeTab === 'today' && !doesOccurOnDate(ev, todayYMD)) return false;
      if (rangeTab === 'this_week' && !doesOccurInRange(ev, week.from, week.to)) return false;
      if (rangeTab === 'this_month' && !doesOccurInRange(ev, month.from, month.to)) return false;
      if (rangeTab === 'repeating' && (!ev.recurrence || ev.recurrence === 'none')) return false;
      if (rangeTab === 'upcoming') {
        const next = getNextOccurrenceYMD(ev, todayYMD);
        if (!next || next < todayYMD) return false;
      }
      if (rangeTab === 'past') {
        const base = extractItemDate(ev);
        const hasRec = ev.recurrence && ev.recurrence !== 'none';
        if (hasRec || !base || base >= todayYMD) return false;
      }

      if (!q) return true;
      const t = (ev.title || ev.titleEn || '').toLowerCase();
      const d = stripHtml(ev.desc || ev.content || '').toLowerCase();
      const loc = (ev.eventLocation || '').toLowerCase();
      return t.includes(q) || d.includes(q) || loc.includes(q);
    });

    list.sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      if (sortMode === 'upcoming') {
        const nA = getNextOccurrenceYMD(a, todayYMD) || '9999-99-99';
        const nB = getNextOccurrenceYMD(b, todayYMD) || '9999-99-99';
        return nA.localeCompare(nB);
      }
      if (sortMode === 'oldest') {
        return getItemTimestampMs(a) - getItemTimestampMs(b);
      }
      return getItemTimestampMs(b) - getItemTimestampMs(a);
    });
    return list;
  }, [allEvents, selectedDate, selectedType, rangeTab, search, sortMode, todayYMD]);

  const handleSaveEvent = async (data) => {
    const payload = {
      categorySlug: 'home',
      pageSlug: 'events',
      targetPages: ['events'],
      itemType: 'event',
      title: data.title,
      titleEn: data.title,
      titleTe: data.title,
      desc: data.desc,
      descEn: data.desc,
      descTe: data.desc,
      content: data.desc,
      imageUrl: data.imageUrl,
      eventDate: data.eventDate,
      date: data.eventDate,
      endDate: data.endDate,
      eventTime: data.eventTime,
      time: data.eventTime,
      eventType: data.eventType,
      eventLocation: data.eventLocation,
      recurrence: data.recurrence,
      repeatUntil: data.repeatUntil,
      isPinned: data.isPinned,
      visible: data.visible,
      updatedAt: serverTimestamp(),
    };

    if (editingEvent?.id) {
      await updateDoc(doc(db, 'page_contents', editingEvent.id), payload);
    } else {
      payload.createdAt = serverTimestamp();
      payload.authorEmail = currentUser?.email || 'admin11008@gmail.com';
      await addDoc(collection(db, 'page_contents'), payload);
    }
  };

  const handleDeleteEvent = async (id, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm('Delete this event permanently?')) return;
    await deleteDoc(doc(db, 'page_contents', id));
  };

  const handleCopyEvent = (ev, e) => {
    if (e) e.stopPropagation();
    const dStr = extractItemDate(ev) || 'Upcoming';
    const text = [
      `📅 ${ev.title || ev.titleEn}`,
      ev.eventType ? `📌 ${ev.eventType}` : '',
      `🗓 Date: ${dStr}${ev.endDate ? ` to ${ev.endDate}` : ''}`,
      ev.eventTime ? `⏰ Time: ${ev.eventTime}` : '',
      ev.eventLocation ? `📍 Venue: ${ev.eventLocation}` : '',
      ev.recurrence && ev.recurrence !== 'none' ? `🔁 ${getRecurrenceLabel(ev.recurrence)}` : '',
      `\n🔗 ${window.location.href}`,
    ].filter(Boolean).join('\n');
    navigator.clipboard.writeText(text);
    setCopiedId(ev.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const openCreateModal = (dateStr = '') => {
    setEditingEvent(null);
    setPrefillDate(dateStr);
    setModalOpen(true);
  };

  const openEditModal = (ev, e) => {
    if (e) e.stopPropagation();
    setEditingEvent(ev);
    setPrefillDate('');
    setModalOpen(true);
  };

  const monthLabel = monthCursor.toLocaleDateString(isTelugu ? 'te-IN' : 'en-US', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="space-y-6">
      {/* Events Hero & Live Tracker Stats */}
      <div className="rounded-3xl bg-gradient-to-br from-[#071B3B] via-[#0F294A] to-[#1a3e72] text-white p-6 sm:p-8 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-[#F4B942] text-[11px] font-black uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Events & Calendar Tracker</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {isTelugu ? 'కార్యక్రమాలు & ఈవెంట్స్ హబ్' : 'Church Events & Calendar Platform'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 max-w-2xl">
              Track upcoming assemblies, recurring services, dates, venues, and reminders — newly posted events automatically highlight at the top & sync to New Updates.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: 'Total', val: stats.total, cls: 'text-white' },
                { label: 'Today', val: stats.today, cls: 'text-emerald-300' },
                { label: 'Upcoming', val: stats.upcoming, cls: 'text-[#F4B942]' },
                { label: 'Repeat', val: stats.repeating, cls: 'text-sky-300' },
              ].map((s) => (
                <div key={s.label} className="px-3 py-2.5 rounded-2xl bg-white/10 border border-white/15 text-center min-w-[66px]">
                  <div className={`text-lg font-black ${s.cls}`}>{s.val}</div>
                  <div className="text-[10px] font-bold uppercase text-slate-200">{s.label}</div>
                </div>
              ))}
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => openCreateModal(selectedDate || todayYMD)}
                className="px-5 py-3 rounded-2xl bg-[#F4B942] hover:bg-[#e5aa32] text-[#071B3B] font-black text-xs uppercase tracking-wider inline-flex items-center gap-2 shadow-lg cursor-pointer transition"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                <span>New Event</span>
              </button>
            )}
          </div>
        </div>

        {/* Next Upcoming Event Spotlight */}
        {spotlightEvent && (
          <div
            onClick={() => navigate(`/Home/Home/Events/${spotlightEvent.ev.id}`)}
            className="mt-5 p-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer transition"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="px-2.5 py-1 rounded-xl bg-[#F4B942] text-[#071B3B] text-[10px] font-black uppercase inline-flex items-center gap-1 shrink-0">
                <Flame className="w-3.5 h-3.5" /> Up Next
              </span>
              <div className="min-w-0">
                <div className="font-extrabold text-sm sm:text-base truncate">
                  {spotlightEvent.ev.title || spotlightEvent.ev.titleEn}
                </div>
                <div className="text-[11px] text-slate-200 flex items-center gap-3 flex-wrap">
                  <span>{formatHumanDate(spotlightEvent.nextDate, isTelugu)}</span>
                  {spotlightEvent.ev.eventTime && <span>• {spotlightEvent.ev.eventTime}</span>}
                  {spotlightEvent.ev.eventLocation && <span>• {spotlightEvent.ev.eventLocation}</span>}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
              <a
                href={getGoogleCalendarUrl(spotlightEvent.ev)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl bg-white text-[#071B3B] text-[11px] font-bold inline-flex items-center gap-1"
              >
                <CalendarPlus className="w-3.5 h-3.5 text-[#C59B27]" />
                <span>Add to Google Calendar</span>
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Controls Bar */}
      <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: `All (${stats.total})` },
              { id: 'today', label: `Today (${stats.today})` },
              { id: 'upcoming', label: `Upcoming (${stats.upcoming})` },
              { id: 'this_week', label: `This Week (${stats.thisWeek})` },
              { id: 'this_month', label: 'This Month' },
              { id: 'repeating', label: `Repeating (${stats.repeating})` },
              { id: 'past', label: 'Past' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setRangeTab(t.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  rangeTab === t.id
                    ? 'bg-[#071B3B] text-[#F4B942]'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-52">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search events..."
                className="w-full pl-8 pr-7 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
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

            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700"
            >
              <option value="newest">Newest Events First</option>
              <option value="upcoming">Nearest Upcoming Date</option>
              <option value="oldest">Oldest First</option>
            </select>

            <div className="inline-flex rounded-xl bg-white border border-slate-200 p-0.5">
              {[
                { id: 'tracker', icon: CalendarDays, label: 'Tracker + Feed' },
                { id: 'calendar', icon: Calendar, label: 'Full Calendar' },
                { id: 'grid', icon: LayoutGrid, label: 'Grid' },
                { id: 'list', icon: List, label: 'List' },
              ].map((v) => {
                const Icon = v.icon;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setViewMode(v.id)}
                    title={v.label}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                      viewMode === v.id ? 'bg-[#071B3B] text-[#F4B942]' : 'text-slate-600'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{v.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Category Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/70">
          <button
            type="button"
            onClick={() => setSelectedType('all')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
              selectedType === 'all' ? 'bg-amber-200 text-amber-950' : 'bg-white text-slate-600 border border-slate-200'
            }`}
          >
            All Categories
          </button>
          {EVENT_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedType(t.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                selectedType === t.id ? 'bg-[#071B3B] text-[#F4B942] border-[#071B3B]' : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              {t.icon} {t.labelEn}
            </button>
          ))}
          {selectedDate && (
            <button
              type="button"
              onClick={() => setSelectedDate('')}
              className="ml-auto px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3 h-3" /> Clear Date ({selectedDate})
            </button>
          )}
        </div>
      </div>

      {/* Main Layout: Full Calendar OR Side Calendar Tracker + Events Feed */}
      <div className={viewMode === 'tracker' ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start' : 'space-y-6'}>
        {/* Calendar Tracker Widget */}
        {(viewMode === 'tracker' || viewMode === 'calendar') && (
          <div className={viewMode === 'tracker' ? 'lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4' : 'bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4'}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-[#C59B27]" />
                <h2 className="text-base font-extrabold text-[#071B3B]">{monthLabel}</h2>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    setMonthCursor(new Date(now.getFullYear(), now.getMonth(), 1));
                    setSelectedDate(todayYMD);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 text-[11px] font-bold cursor-pointer"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => setMonthCursor((p) => new Date(p.getFullYear(), p.getMonth() - 1, 1))}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setMonthCursor((p) => new Date(p.getFullYear(), p.getMonth() + 1, 1))}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-slate-400">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-1">{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((cell) => {
                const items = dayEventsMap[cell.ymd] || [];
                const isToday = cell.ymd === todayYMD;
                const isSelected = cell.ymd === selectedDate;
                return (
                  <button
                    key={cell.ymd}
                    type="button"
                    onClick={() => setSelectedDate(isSelected ? '' : cell.ymd)}
                    className={`rounded-xl p-1.5 text-left transition border cursor-pointer flex flex-col justify-between ${
                      viewMode === 'calendar' ? 'min-h-[86px]' : 'min-h-[48px]'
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
                    <div className="flex items-center justify-between w-full">
                      <span className="text-xs font-extrabold">{cell.day}</span>
                      {items.length > 0 && (
                        <span className={`text-[9px] font-black px-1.5 rounded-full ${isSelected ? 'bg-[#F4B942] text-[#071B3B]' : 'bg-amber-100 text-amber-900'}`}>
                          {items.length}
                        </span>
                      )}
                    </div>
                    {viewMode === 'calendar' && items.length > 0 && (
                      <div className="space-y-0.5 mt-1 w-full">
                        {items.slice(0, 2).map((ev) => (
                          <div
                            key={ev.id}
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded truncate ${
                              isSelected ? 'bg-white/15 text-white' : 'bg-amber-50 text-[#071B3B]'
                            }`}
                          >
                            {ev.title || ev.titleEn}
                          </div>
                        ))}
                        {items.length > 2 && (
                          <div className="text-[9px] font-bold opacity-75">+{items.length - 2} more</div>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => openCreateModal(selectedDate || todayYMD)}
                className="w-full py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-[#071B3B] border border-[#C59B27]/50 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#C59B27]" />
                <span>Add Event {selectedDate ? `on ${selectedDate}` : 'to Calendar'}</span>
              </button>
            )}
          </div>
        )}

        {/* Events List / Cards */}
        <div className={viewMode === 'tracker' ? 'lg:col-span-7 space-y-4' : 'space-y-4'}>
          {filteredEvents.length === 0 ? (
            <div className="p-10 text-center rounded-3xl border border-dashed border-slate-300 bg-slate-50/60 space-y-3">
              <Calendar className="w-10 h-10 text-[#C59B27] mx-auto" />
              <h3 className="text-base font-extrabold text-[#071B3B]">
                {selectedDate ? `No events scheduled on ${formatHumanDate(selectedDate, isTelugu)}` : 'No events match your filters'}
              </h3>
              <p className="text-xs text-slate-500">
                {isAdmin ? 'Click "New Event" to publish an event with dates, times, venue & repeat schedule.' : 'Check back soon for upcoming events.'}
              </p>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => openCreateModal(selectedDate || todayYMD)}
                  className="px-5 py-2.5 rounded-xl bg-[#071B3B] text-[#F4B942] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Event</span>
                </button>
              )}
            </div>
          ) : (
            <div className={viewMode === 'grid' ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5' : 'space-y-3.5'}>
              {filteredEvents.map((ev) => {
                const nextYMD = getNextOccurrenceYMD(ev, todayYMD);
                const badge = getRelativeDayBadge(nextYMD);
                const typeMeta = EVENT_TYPES.find((t) => t.id === ev.eventType);
                const plainDesc = stripHtml(ev.desc || ev.content || '');
                const isNew = Date.now() - getItemTimestampMs(ev) < 48 * 3600000;

                return (
                  <article
                    key={ev.id}
                    onClick={() => navigate(`/Home/Home/Events/${ev.id}`)}
                    className="group rounded-2xl bg-white border border-slate-200 hover:border-[#C59B27] hover:shadow-md transition overflow-hidden cursor-pointer flex flex-col"
                  >
                    {ev.imageUrl && (
                      <div className={viewMode === 'grid' ? 'aspect-video w-full overflow-hidden bg-slate-100' : 'h-44 w-full overflow-hidden bg-slate-100'}>
                        <img src={ev.imageUrl} alt={ev.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-300" />
                      </div>
                    )}
                    <div className="p-4 sm:p-5 space-y-3 flex-1 flex flex-col justify-between">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {isNew && (
                              <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-black uppercase">NEW</span>
                            )}
                            {ev.isPinned && (
                              <span className="px-2 py-0.5 rounded-full bg-[#071B3B] text-[#F4B942] text-[10px] font-bold inline-flex items-center gap-1">
                                <Pin className="w-3 h-3" /> Featured
                              </span>
                            )}
                            {badge && (
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badge.tone}`}>
                                {badge.label}
                              </span>
                            )}
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${typeMeta?.color || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                              {typeMeta?.icon || '📅'} {ev.eventType || 'Event'}
                            </span>
                            {ev.visible === false && (
                              <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">
                                Hidden
                              </span>
                            )}
                          </div>

                          {isAdmin && (
                            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                onClick={(e) => openEditModal(ev, e)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-[#071B3B] hover:bg-slate-100 cursor-pointer"
                                title="Edit Event"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handleDeleteEvent(ev.id, e)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                title="Delete Event"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>

                        <h3 className="text-base sm:text-lg font-extrabold text-[#071B3B] group-hover:text-[#9A6B16] transition">
                          {ev.title || ev.titleEn}
                        </h3>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700 font-semibold">
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-[#C59B27]" />
                            {formatHumanDate(nextYMD || extractItemDate(ev), isTelugu)}
                            {ev.endDate ? ` – ${formatHumanDate(ev.endDate, isTelugu)}` : ''}
                          </span>
                          {ev.eventTime && (
                            <span className="inline-flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-[#C59B27]" />
                              {ev.eventTime}
                            </span>
                          )}
                          {ev.eventLocation && (
                            <span className="inline-flex items-center gap-1.5 text-slate-600">
                              <MapPin className="w-3.5 h-3.5 text-rose-500" />
                              {ev.eventLocation}
                            </span>
                          )}
                          {ev.recurrence && ev.recurrence !== 'none' && (
                            <span className="inline-flex items-center gap-1 text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 text-[10px]">
                              <Repeat className="w-3 h-3" /> {getRecurrenceLabel(ev.recurrence)}
                            </span>
                          )}
                        </div>

                        {plainDesc && (
                          <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">{plainDesc}</p>
                        )}
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <a
                          href={getGoogleCalendarUrl(ev)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-[#071B3B] text-[#F4B942] text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <CalendarPlus className="w-3 h-3" /> Google Calendar
                        </a>
                        <button
                          type="button"
                          onClick={(e) => downloadICSFile(ev, e)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3 h-3" /> .ICS
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleCopyEvent(ev, e)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedId === ev.id ? <CheckCheck className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                          {copiedId === ev.id ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <EventEditorModal
        key={editingEvent?.id || `new-ev-${prefillDate}`}
        open={modalOpen}
        initialEvent={editingEvent}
        prefillDate={prefillDate}
        onClose={() => { setModalOpen(false); setEditingEvent(null); }}
        onSave={handleSaveEvent}
      />
    </div>
  );
}
