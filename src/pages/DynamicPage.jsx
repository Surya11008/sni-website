import { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  orderBy,
} from 'firebase/firestore';
import { db, auth } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { usePortal } from '../context/PortalContext';
import { formatSlugToTitle } from '../config/portalStructure';
import PortalIcon from '../components/PortalIcon';
import RichTextEditor from '../components/RichTextEditor';
import RichContentRenderer from '../components/RichContentRenderer';
import PhotoGalleryManager from '../components/PhotoGalleryManager';
import { NotionCover, NotionToolbar, NotionEditor, NotionEmpty, NotionLinkPreview, NotionEmbed, NotionEmbedDrawer } from '../components/notion';
import AllEmojisPicker from '../components/common/AllEmojisPicker';
import { cleanObjectReplacementChars, loadGoogleFont } from '../utils/fontManager';
import WATVSubNav from '../components/WATVSubNav';
import OnlineWorshipSection from '../components/OnlineWorshipSection';
import CalendarScheduleHub, {
  getItemDateStr,
  formatReadableDate,
  getGoogleCalendarUrl,
  downloadICSFile,
  EVENT_TYPES,
  RECURRENCE_OPTIONS,
} from '../components/CalendarScheduleHub';
import AddSubpageModal from '../components/common/AddSubpageModal';
import {
  ChevronRight,
  ChevronLeft,
  Plus,
  X,
  Calendar,
  Trash2,
  FileText,
  Play,
  Share2,
  ArrowLeft,
  Lock,
  Pencil,
  CheckCircle2,
  Heart,
  ExternalLink,
  BookOpen,
  LayoutGrid,
  List,
  AlignJustify,
  Table,
  Pin,
  Search,
  Music,
  Download,
  Check,
  Star,
  Globe,
  ChevronDown,
  Paperclip,
  Layers,
  Image as ImageIcon,
  Smile,
  Tag,
  Sparkles,
  Clock,
  MapPin,
  CalendarDays,
  CalendarCheck,
  CalendarPlus,
  Repeat,
  Copy,
  CheckCheck,
  Bell,
  ArrowRight,
  FolderTree,
  Folder,
  FolderOpen,
  Upload,
} from 'lucide-react';

// Curated nature cover wallpapers (50 photos, no religious content)
const NOTION_PRESET_COVERS = [
  // Sunrises & Sunsets
  { name: 'Ocean Sunrise', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1600&q=80' },
  { name: 'Mountain Sunset', url: 'https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?w=1600&q=80' },
  { name: 'Lake Sunset Glow', url: 'https://images.unsplash.com/photo-1476611338391-6f395a0ebc7b?w=1600&q=80' },
  { name: 'Purple Dusk Sky', url: 'https://images.unsplash.com/photo-1495616811223-4d98c6e9c869?w=1600&q=80' },
  { name: 'Sunrise Over Hills', url: 'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=1600&q=80' },
  { name: 'Warm Golden Horizon', url: 'https://images.unsplash.com/photo-1504608524841-42f8c3cf5e8e?w=1600&q=80' },
  // Mountains
  { name: 'Mountain Dawn', url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1600&q=80' },
  { name: 'Snowy Alpine Peak', url: 'https://images.unsplash.com/photo-1486870591958-9b9d0d1dda99?w=1600&q=80' },
  { name: 'Mountain Lake Reflection', url: 'https://images.unsplash.com/photo-1455156218388-5e61b526818b?w=1600&q=80' },
  { name: 'Foggy Mountain Valley', url: 'https://images.unsplash.com/photo-1483728642387-6c3bdd6c93e5?w=1600&q=80' },
  { name: 'Rocky Summit View', url: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=1600&q=80' },
  { name: 'Green Mountain Range', url: 'https://images.unsplash.com/photo-1458668383970-8ddd3927deed?w=1600&q=80' },
  // Forests & Trees
  { name: 'Golden Forest Rays', url: 'https://images.unsplash.com/photo-1448375240586-882707db888b?w=1600&q=80' },
  { name: 'Autumn Forest Path', url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=1600&q=80' },
  { name: 'Misty Pine Forest', url: 'https://images.unsplash.com/photo-1448518340475-e3c680e9b4c5?w=1600&q=80' },
  { name: 'Bamboo Forest Green', url: 'https://images.unsplash.com/photo-1536768139911-e290a59011e4?w=1600&q=80' },
  { name: 'Tall Redwood Trees', url: 'https://images.unsplash.com/photo-1476362555312-ab9e108a0b7e?w=1600&q=80' },
  { name: 'Forest Morning Mist', url: 'https://images.unsplash.com/photo-1448375240586-882707db888b?w=1600&q=80' },
  // Oceans & Beaches
  { name: 'Calming Ocean Sunset', url: 'https://images.unsplash.com/photo-1518495973542-4542c06a5843?w=1600&q=80' },
  { name: 'Tropical Beach Blue', url: 'https://images.unsplash.com/photo-1468581264429-2548ef9eb732?w=1600&q=80' },
  { name: 'Wild Ocean Waves', url: 'https://images.unsplash.com/photo-1505118380757-91f5f5632de0?w=1600&q=80' },
  { name: 'Turquoise Lagoon', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1600&q=80' },
  { name: 'Sea Cliffs & Waves', url: 'https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?w=1600&q=80' },
  { name: 'Quiet Sandy Shore', url: 'https://images.unsplash.com/photo-1476611338391-6f395a0ebc7b?w=1600&q=80' },
  // Waterfalls & Rivers
  { name: 'Waterfall Cascade', url: 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?w=1600&q=80' },
  { name: 'Hidden Waterfall', url: 'https://images.unsplash.com/photo-1501854140801-50d01698950b?w=1600&q=80' },
  { name: 'Mountain River Flow', url: 'https://images.unsplash.com/photo-1501854140801-50d01698950b?w=1600&q=80' },
  { name: 'Calm River Bend', url: 'https://images.unsplash.com/photo-1476611338391-6f395a0ebc7b?w=1600&q=80' },
  // Sky & Clouds
  { name: 'Peaceful Sky & Clouds', url: 'https://images.unsplash.com/photo-1513002749550-c59d786b8e6c?w=1600&q=80' },
  { name: 'Dramatic Storm Clouds', url: 'https://images.unsplash.com/photo-1504608524841-42f8c3cf5e8e?w=1600&q=80' },
  { name: 'Milky Way Galaxy', url: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=1600&q=80' },
  { name: 'Northern Lights Green', url: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?w=1600&q=80' },
  { name: 'Moonrise Night Sky', url: 'https://images.unsplash.com/photo-1504608524841-42f8c3cf5e8e?w=1600&q=80' },
  { name: 'Rainbow After Rain', url: 'https://images.unsplash.com/photo-1501854140801-50d01698950b?w=1600&q=80' },
  // Flowers & Gardens
  { name: 'Cherry Blossom Pink', url: 'https://images.unsplash.com/photo-1522383225653-ed111181a951?w=1600&q=80' },
  { name: 'Wildflower Meadow', url: 'https://images.unsplash.com/photo-1457269449834-928af64c684d?w=1600&q=80' },
  { name: 'Lavender Fields', url: 'https://images.unsplash.com/photo-1468581264429-2548ef9eb732?w=1600&q=80' },
  { name: 'Sunflower Field', url: 'https://images.unsplash.com/photo-1495616811223-4d98c6e9c869?w=1600&q=80' },
  { name: 'Rose Garden Bloom', url: 'https://images.unsplash.com/photo-1457269449834-928af64c684d?w=1600&q=80' },
  { name: 'Tulip Season Color', url: 'https://images.unsplash.com/photo-1522383225653-ed111181a951?w=1600&q=80' },
  // Green Landscapes
  { name: 'Rolling Green Hills', url: 'https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?w=1600&q=80' },
  { name: 'Lush Valley View', url: 'https://images.unsplash.com/photo-1483728642387-6c3bdd6c93e5?w=1600&q=80' },
  { name: 'Tea Plantation Rows', url: 'https://images.unsplash.com/photo-1536768139911-e290a59011e4?w=1600&q=80' },
  { name: 'Countryside Path', url: 'https://images.unsplash.com/photo-1458668383970-8ddd3927deed?w=1600&q=80' },
  // Desert & Rocks
  { name: 'Sand Dunes Gold', url: 'https://images.unsplash.com/photo-1509316785289-025f5b846b35?w=1600&q=80' },
  { name: 'Red Rock Canyon', url: 'https://images.unsplash.com/photo-1483728642387-6c3bdd6c93e5?w=1600&q=80' },
  { name: 'Desert Dusk Silhouette', url: 'https://images.unsplash.com/photo-1509316785289-025f5b846b35?w=1600&q=80' },
  // Snow & Winter
  { name: 'Snowy Pine Forest', url: 'https://images.unsplash.com/photo-1486870591958-9b9d0d1dda99?w=1600&q=80' },
  { name: 'Frozen Mountain Lake', url: 'https://images.unsplash.com/photo-1455156218388-5e61b526818b?w=1600&q=80' },
  { name: 'Winter Wonderland', url: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=1600&q=80' },
  // Aerial
  { name: 'Aerial Green Earth', url: 'https://images.unsplash.com/photo-1476611338391-6f395a0ebc7b?w=1600&q=80' },
  { name: 'Aerial Ocean Reef', url: 'https://images.unsplash.com/photo-1468581264429-2548ef9eb732?w=1600&q=80' },
];

const NOTION_EMOJIS = [
  '📖', '✝️', '🕊️', '⛪', '📜', '🎵', '🙏', '🌟',
  '💡', '🛡️', '🌿', '🕯️', '🍞', '👑', '🎺', '❤️',
  '🌈', '⚓', '🔔', '✨', '🔥', '🌾', '☀️'
];

// Global in-memory cache for page_contents across navigations
let globalContentsCache = null;
let globalContentsTimestamp = 0;

export function invalidatePageContentsCache() {
  globalContentsCache = null;
  globalContentsTimestamp = 0;
}

export default function DynamicPage() {
  const { categorySlug, pageSlug } = useParams();
  const { currentUser, userProfile, isPagePermitted } = useAuth();
  const { isTelugu, getText, getDesc } = useLanguage();
  const {
    portalStructure,
    allAvailablePages,
    getPageInfo,
    getSubpages,
    getPageBreadcrumbChain,
  } = usePortal();
  const navigate = useNavigate();

  // Initialize pageInfo synchronously on frame 1
  const pageInfo = (getPageInfo ? getPageInfo(categorySlug, pageSlug) : null) || { category: null, page: null };

  // Recursively gather all descendant subpage slugs under a page for folder hierarchy aggregation
  const getDescendantSlugs = (parentSlug) => {
    if (!parentSlug) return [];
    const result = [parentSlug];
    const queue = [parentSlug];
    while (queue.length > 0) {
      const curr = queue.shift();
      const children = (allAvailablePages || []).filter(
        (p) => (p.parentPageSlug || '').toLowerCase() === (curr || '').toLowerCase()
      );
      for (const child of children) {
        if (!result.includes(child.pageSlug)) {
          result.push(child.pageSlug);
          queue.push(child.pageSlug);
        }
      }
    }
    return result;
  };

  const [contents, setContents] = useState(() => {
    if (globalContentsCache && pageSlug) {
      const catMatches = (categorySlug || '').toLowerCase();
      const items = [];
      globalContentsCache.forEach((d) => {
        const itemCat = (d.categorySlug || '').toLowerCase();
        if (itemCat === catMatches || d.pageSlug === pageSlug) {
          items.push(d);
        }
      });
      items.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      return items;
    }
    return [];
  });
  const [loading, setLoading] = useState(() => {
    return !globalContentsCache;
  });
  const [isAddSubpageModalOpen, setIsAddSubpageModalOpen] = useState(false);

  // View Mode: 'grid' | 'list' | 'compact'
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list' | 'table' | 'compact'
  const [subpageViewMode, setSubpageViewMode] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all'); // 'all' | 'pinned' | 'video' | 'audio' | 'file' | 'link'
  const [sortBy, setSortBy] = useState('newest'); // 'newest' | 'oldest' | 'title'
  const [showEmbedDrawer, setShowEmbedDrawer] = useState(false);

  // In-Page Article View state (NO popup)
  const [activeArticle, setActiveArticle] = useState(null);

  // In-Page Add / Edit Form state (NO popup)
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null); // null if new, or item object
  const [formSubmitting, setFormSubmitting] = useState(false);

  // Form Fields - Unified Single Language Input
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [downloadUrl, setDownloadUrl] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [primaryPageSlug, setPrimaryPageSlug] = useState(pageSlug);
  const [targetPages, setTargetPages] = useState([]);

  // Notion Page states
  const [icon, setIcon] = useState('📖');
  const [showCoverPicker, setShowCoverPicker] = useState(false);
  const [showIconPicker, setShowIconPicker] = useState(false);

  // Collapsible sections for clean, simple writing experience
  const [showMediaAttachments, setShowMediaAttachments] = useState(false);
  const [showMultiPageSelect, setShowMultiPageSelect] = useState(false);
  const [fontFamily, setFontFamily] = useState('Inter');
  const [contentFontFamily, setContentFontFamily] = useState('Inter');

  // Calendar tracking & scheduling states
  const isCalendarPage = ['new-updates', 'events', 'schedule'].includes(pageSlug);
  const [showAdminCalendar, setShowAdminCalendar] = useState(false);
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(null);
  const [calendarDateRange, setCalendarDateRange] = useState('all');
  const [calendarEventType, setCalendarEventType] = useState('all');

  // Form Fields for Schedule & Calendar
  const [eventDate, setEventDate] = useState('');
  const [eventTime, setEventTime] = useState('');
  const [eventType, setEventType] = useState('Worship Service');
  const [eventLocation, setEventLocation] = useState('');
  const [recurrence, setRecurrence] = useState('none');
  const [showCalendarScheduler, setShowCalendarScheduler] = useState(false);
  const [copiedScheduleId, setCopiedScheduleId] = useState(null);

  // Custom Event Types with localStorage persistence
  const [customEventTypes, setCustomEventTypes] = useState(() => {
    try {
      const saved = localStorage.getItem('sni_custom_event_types');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [isAddingNewEventType, setIsAddingNewEventType] = useState(false);
  const [newEventTypeName, setNewEventTypeName] = useState('');
  const [newEventTypeEmoji, setNewEventTypeEmoji] = useState('⭐');
  const [showEventTypeEmojiPicker, setShowEventTypeEmojiPicker] = useState(false);

  // Custom Recurrence options with localStorage persistence
  const [customRecurrences, setCustomRecurrences] = useState(() => {
    try {
      const saved = localStorage.getItem('sni_custom_recurrences');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [isAddingCustomRecurrence, setIsAddingCustomRecurrence] = useState(false);
  const [newCustomRecurrenceText, setNewCustomRecurrenceText] = useState('');

  // Custom Venues with localStorage persistence
  const [customVenues, setCustomVenues] = useState(() => {
    try {
      const saved = localStorage.getItem('sni_custom_venues');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [isAddingCustomVenue, setIsAddingCustomVenue] = useState(false);
  const [newCustomVenueText, setNewCustomVenueText] = useState('');

  // Custom Time field
  const [isAddingCustomTime, setIsAddingCustomTime] = useState(false);
  const [newCustomTimeText, setNewCustomTimeText] = useState('');

  const STANDARD_TIMES = [
    '10:00 AM - 12:30 PM',
    '06:00 PM - 08:30 PM',
    '05:00 AM - 06:30 AM',
    '02:00 PM - 04:30 PM',
    '07:30 PM - 09:30 PM',
    'All Day',
  ];

  const STANDARD_VENUES = [
    'Main Fellowship Hall',
    'Upper Room Sanctuary',
    'Prayer Hall',
    'Youth Center',
    'Online Zoom / Live Stream',
  ];

  const handleAddNewEventType = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!newEventTypeName.trim()) return;
    const name = newEventTypeName.trim();
    const newType = {
      id: name,
      labelEn: name,
      icon: newEventTypeEmoji || '⭐',
      color: 'bg-amber-50 text-amber-800 border-amber-200',
      dot: 'bg-amber-600',
    };
    const updated = [...customEventTypes.filter((t) => t.id !== name), newType];
    setCustomEventTypes(updated);
    try {
      localStorage.setItem('sni_custom_event_types', JSON.stringify(updated));
    } catch {}
    setEventType(name);
    setNewEventTypeName('');
    setIsAddingNewEventType(false);
    setShowEventTypeEmojiPicker(false);
  };

  const handleAddCustomRecurrence = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!newCustomRecurrenceText.trim()) return;
    const text = newCustomRecurrenceText.trim();
    const updated = Array.from(new Set([...customRecurrences, text]));
    setCustomRecurrences(updated);
    try {
      localStorage.setItem('sni_custom_recurrences', JSON.stringify(updated));
    } catch {}
    setRecurrence(text);
    setNewCustomRecurrenceText('');
    setIsAddingCustomRecurrence(false);
  };

  const handleAddCustomVenue = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!newCustomVenueText.trim()) return;
    const text = newCustomVenueText.trim();
    const updated = Array.from(new Set([...customVenues, text]));
    setCustomVenues(updated);
    try {
      localStorage.setItem('sni_custom_venues', JSON.stringify(updated));
    } catch {}
    setEventLocation(text);
    setNewCustomVenueText('');
    setIsAddingCustomVenue(false);
  };

  const handleAddCustomTime = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!newCustomTimeText.trim()) return;
    setEventTime(newCustomTimeText.trim());
    setNewCustomTimeText('');
    setIsAddingCustomTime(false);
  };

  const getRecurrenceDisplay = (rec) => {
    if (!rec || rec === 'none') return '';
    const found = RECURRENCE_OPTIONS.find((r) => r.id === rec);
    if (found) return found.label;
    return rec.replace('weekly_', '').replace(/_/g, ' ');
  };

  const isAdmin =
    (userProfile?.role === 'admin' || userProfile?.role === 'ADMIN') &&
    (String(currentUser?.uid || userProfile?.uid || '').toLowerCase() === 'surya11008' ||
      currentUser?.email === 'surya11008@sni.org.in' ||
      currentUser?.email === 'admin@sni.org.in' ||
      userProfile?.email === 'surya11008@sni.org.in' ||
      userProfile?.email === 'admin@sni.org.in');

  // Load category and page definitions from real-time portalStructure
  useEffect(() => {
    setActiveArticle(null);
    setSelectedCalendarDate(null);
    setCalendarDateRange('all');
    setCalendarEventType('all');
    if (pageSlug === 'schedule') {
      setViewMode('calendar');
    } else if (['new-updates', 'events'].includes(pageSlug)) {
      setViewMode('list');
    }

    const searchParams = new URLSearchParams(location.search);
    if (isAdmin && (searchParams.get('new') === 'true' || searchParams.get('create') === 'true' || location.state?.openCreate)) {
      handleOpenAddForm();
    } else {
      setIsFormOpen(false);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [categorySlug, pageSlug, portalStructure, isAdmin]);

  // Track the currently-requested slug to discard stale async fetch results
  const currentFetchSlugRef = useRef(pageSlug);

  // Load page contents from Firestore `page_contents` (checking both pageSlug & targetPages)
  const fetchPageContents = async (slugToFetch) => {
    const slug = slugToFetch || pageSlug;
    // Mark this as the active request
    currentFetchSlugRef.current = slug;

    if (!globalContentsCache) {
      setLoading(true);
    }
    try {
      const snapshot = await getDocs(collection(db, 'page_contents'));

      // Discard result if a newer navigation has started
      if (currentFetchSlugRef.current !== slug) return;

      const relevantSlugs = getDescendantSlugs(slug);
      const cleanCat = (categorySlug || '').toLowerCase();
      const allItems = [];
      const matchingItems = [];
      snapshot.forEach((d) => {
        const itemObj = { id: d.id, ...d.data() };
        allItems.push(itemObj);
        const itemCat = (itemObj.categorySlug || '').toLowerCase();
        const matchesCat = cleanCat && itemCat === cleanCat;
        const matchesSlug = relevantSlugs.includes(itemObj.pageSlug);
        const matchesTargetPages = Array.isArray(itemObj.targetPages) && itemObj.targetPages.some((tp) => relevantSlugs.includes(tp));
        if (matchesSlug || matchesTargetPages || matchesCat) {
          matchingItems.push(itemObj);
        }
      });

      // Update in-memory global cache
      globalContentsCache = allItems;
      globalContentsTimestamp = Date.now();

      matchingItems.sort((a, b) => {
        const tA = a.createdAt?.seconds || 0;
        const tB = b.createdAt?.seconds || 0;
        return tB - tA;
      });

      setContents(matchingItems);

      // Preload Google Fonts
      matchingItems.forEach((item) => {
        if (item.fontFamily) loadGoogleFont(item.fontFamily);
        if (item.contentFontFamily) loadGoogleFont(item.contentFontFamily);
      });
    } catch (err) {
      console.warn('Error fetching contents:', err);
      if (!globalContentsCache) setContents([]);
    } finally {
      if (currentFetchSlugRef.current === slug) setLoading(false);
    }
  };

  useEffect(() => {
    if (pageSlug) {
      setPrimaryPageSlug(pageSlug);
      // Always clear first so stale content from previous page never shows
      setContents([]);
      setLoading(true);
      // Then instantly repopulate from cache if available
      if (globalContentsCache) {
        const relevantSlugs = getDescendantSlugs(pageSlug);
        const cleanCat = (categorySlug || '').toLowerCase();
        const items = [];
        globalContentsCache.forEach((d) => {
          const itemCat = (d.categorySlug || '').toLowerCase();
          const matchesCat = cleanCat && itemCat === cleanCat;
          const matchesSlug = relevantSlugs.includes(d.pageSlug) || d.pageSlug === pageSlug;
          const matchesTargetPages = Array.isArray(d.targetPages) && d.targetPages.some((tp) => relevantSlugs.includes(tp) || tp === pageSlug);
          if (matchesSlug || matchesTargetPages || matchesCat) {
            items.push(d);
          }
        });
        items.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setContents(items);
        setLoading(false);
      }
      // Always pass the current pageSlug explicitly so the closure never reads a stale value
      fetchPageContents(pageSlug);
    }
  }, [pageSlug, categorySlug, portalStructure]);

  // Open Form for Adding New Content (Supports pre-filling date from Calendar)
  const handleOpenAddForm = (initialDateStr = null) => {
    if (!isAdmin) return;
    setEditingItem(null);
    setTitle('');
    setDesc('');
    setIcon(pageSlug === 'schedule' ? '🗓️' : pageSlug === 'events' ? '✨' : '📖');
    setFontFamily('Inter');
    setContentFontFamily('Inter');
    setImageUrl('');
    setVideoUrl('');
    setAudioUrl('');
    setFileUrl('');
    setDownloadUrl('');
    setWebsiteUrl('');
    setPrimaryPageSlug(pageSlug);
    setTargetPages([pageSlug]);
    setEventDate(typeof initialDateStr === 'string' ? initialDateStr : '');
    setEventTime('');
    setEventType(pageSlug === 'events' ? 'Sacred Assembly' : 'Worship Service');
    setEventLocation('');
    setRecurrence('none');
    setShowCalendarScheduler(Boolean(initialDateStr) || isCalendarPage);
    setShowMediaAttachments(false);
    setShowMultiPageSelect(false);
    setShowCoverPicker(false);
    setShowIconPicker(false);
    setIsFormOpen(true);
    window.scrollTo({ top: 350, behavior: 'smooth' });
  };

  // Direct media uploader supporting all image and video formats
  const handleDynamicMediaUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|ogg|mov|m4v|mkv|avi|flv|wmv|3gp)$/i.test(file.name);
    const isAudio = file.type.startsWith('audio/') || /\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(file.name);
    const isImg = file.type.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|svg|bmp|heic|heif)$/i.test(file.name);

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target.result;
      if (isVideo) {
        setVideoUrl(dataUrl);
      } else if (isAudio) {
        setAudioUrl(dataUrl);
      } else if (isImg) {
        setImageUrl(dataUrl);
      } else {
        setFileUrl(dataUrl);
      }
      if (!title.trim()) {
        const nameWithoutExt = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ');
        setTitle(nameWithoutExt);
      }
    };
    reader.readAsDataURL(file);
  };

  // Open Form for Editing Existing Content
  const handleOpenEditForm = (item, e) => {
    if (e) e.stopPropagation();
    if (!isAdmin) return;
    setEditingItem(item);
    setTitle(cleanObjectReplacementChars(item.title || item.titleEn || item.titleTe || ''));
    setDesc(cleanObjectReplacementChars(item.desc || item.content || item.descEn || item.descTe || ''));
    setIcon(item.icon || '📖');
    setFontFamily(item.fontFamily || 'Inter');
    setContentFontFamily(item.contentFontFamily || item.fontFamily || 'Inter');
    if (item.fontFamily) loadGoogleFont(item.fontFamily);
    if (item.contentFontFamily) loadGoogleFont(item.contentFontFamily);
    setImageUrl(item.imageUrl || '');
    setVideoUrl(item.videoUrl || '');
    setAudioUrl(item.audioUrl || '');
    setFileUrl(item.fileUrl || '');
    setDownloadUrl(item.downloadUrl || '');
    setWebsiteUrl(item.websiteUrl || item.embedUrl || '');
    const itemPage = item.pageSlug || pageSlug;
    setPrimaryPageSlug(itemPage);
    setTargetPages(item.targetPages && item.targetPages.length > 0 ? item.targetPages : [itemPage]);
    setEventDate(item.eventDate || item.date || '');
    setEventTime(item.eventTime || item.time || '');
    setEventType(item.eventType || 'Worship Service');
    setEventLocation(item.eventLocation || item.location || '');
    setRecurrence(item.recurrence || 'none');
    setShowCalendarScheduler(Boolean(item.eventDate || item.eventTime || isCalendarPage));
    setShowMediaAttachments(Boolean(item.videoUrl || item.audioUrl || item.fileUrl || item.downloadUrl || item.websiteUrl || item.embedUrl));
    setShowMultiPageSelect(false);
    setShowCoverPicker(false);
    setShowIconPicker(false);
    setIsFormOpen(true);
    window.scrollTo({ top: 350, behavior: 'smooth' });
  };

  // Toggle Pin to Top
  const handleTogglePin = async (itemId, currentPinned, e) => {
    if (e) e.stopPropagation();
    try {
      const newPinned = !currentPinned;
      setContents((prev) =>
        prev.map((item) => (item.id === itemId ? { ...item, isPinned: newPinned } : item))
      );
      await updateDoc(doc(db, 'page_contents', itemId), {
        isPinned: newPinned,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn('Failed to toggle pin:', err);
    }
  };

  // Handle Embed & Link Preview Insertion from NotionEmbedDrawer
  const handleInsertEmbed = (embed) => {
    if (embed.type === 'video') {
      setVideoUrl(embed.url);
      setShowMediaAttachments(true);
    } else if (embed.type === 'audio') {
      setAudioUrl(embed.url);
      setShowMediaAttachments(true);
    } else if (embed.type === 'pdf') {
      setFileUrl(embed.url);
      setShowMediaAttachments(true);
    } else {
      setWebsiteUrl(embed.url);
      setShowMediaAttachments(true);
    }
    // Also append token into description so it renders inside the body
    const token = embed.type === 'bookmark' ? `\n\n[bookmark](${embed.url})\n\n` : `\n\n[embed](${embed.url})\n\n`;
    setDesc((prev) => (prev ? prev + token : embed.url));
  };

  // Shift file directly to a new target page (changes primary page + targetPages)
  const handleSelectPrimaryPage = (slug) => {
    setPrimaryPageSlug(slug);
    setTargetPages([slug]);
  };

  // Toggle page in targetPages list (for additional cross-posting)
  const toggleTargetPage = (slug) => {
    setTargetPages((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  // Handle Save (Add or Update)
  const handleSaveContent = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!isAdmin) {
      alert('Only Administrators are authorized to publish or modify content.');
      return;
    }
    if (!title.trim()) {
      alert('Please provide a title for the content.');
      return;
    }

    setFormSubmitting(true);
    try {
      const cleanTitle = cleanObjectReplacementChars(title.trim());
      const cleanDesc = cleanObjectReplacementChars(desc.trim());

      // Determine destination page and category for full file shift
      const targetPageObj = (allAvailablePages || []).find(
        (p) => (p.pageSlug || '').toLowerCase() === (primaryPageSlug || pageSlug || '').toLowerCase()
      );
      const destinationPageSlug = targetPageObj?.pageSlug || primaryPageSlug || pageSlug;
      const destinationCategorySlug = targetPageObj?.categorySlug || categorySlug;

      const finalTargetPages = targetPages.length > 0
        ? (targetPages.includes(destinationPageSlug) ? targetPages : [destinationPageSlug, ...targetPages])
        : [destinationPageSlug];

      const payload = {
        categorySlug: destinationCategorySlug,
        pageSlug: destinationPageSlug,
        targetPages: finalTargetPages,
        icon: icon || '📖',
        fontFamily: fontFamily || 'Inter',
        contentFontFamily: contentFontFamily || fontFamily || 'Inter',
        title: cleanTitle,
        titleEn: cleanTitle,
        titleTe: cleanTitle,
        desc: cleanDesc,
        descEn: cleanDesc,
        descTe: cleanDesc,
        imageUrl: imageUrl.trim() || null,
        videoUrl: videoUrl.trim() || null,
        audioUrl: audioUrl.trim() || null,
        fileUrl: fileUrl.trim() || null,
        downloadUrl: downloadUrl.trim() || null,
        websiteUrl: websiteUrl.trim() || null,
        embedUrl: websiteUrl.trim() || null,
        eventDate: eventDate.trim() || null,
        eventTime: eventTime.trim() || null,
        eventType: eventType || 'Worship Service',
        eventLocation: eventLocation.trim() || null,
        recurrence: recurrence || 'none',
        updatedAt: serverTimestamp(),
      };

      const wasShifted = destinationPageSlug !== pageSlug;

      if (editingItem?.id) {
        // UPDATE existing document
        await updateDoc(doc(db, 'page_contents', editingItem.id), payload);
        const updatedItem = { ...editingItem, ...payload };
        if (activeArticle?.id === editingItem.id) {
          setActiveArticle(updatedItem);
        }
      } else {
        // CREATE new document
        payload.createdAt = serverTimestamp();
        payload.authorEmail = currentUser?.email || 'admin@sni.org.in';
        await addDoc(collection(db, 'page_contents'), payload);
      }

      // Reset and close in-page editor
      setIsFormOpen(false);
      setEditingItem(null);
      invalidatePageContentsCache();
      await fetchPageContents();

      if (wasShifted) {
        navigate(`/page/${destinationCategorySlug}/${destinationPageSlug}`);
      }
    } catch (err) {
      console.error('Failed to save page content:', err);
      alert('Failed to save content: ' + err.message);
    } finally {
      setFormSubmitting(false);
    }
  };

  // Copy schedule details
  const handleCopySchedule = (item, e) => {
    if (e) e.stopPropagation();
    const dateStr = getItemDateStr(item) || 'Upcoming';
    const text = [
      `📅 ${item.title || item.titleEn}`,
      item.eventType ? `📌 Type: ${item.eventType}` : '',
      `🗓 Date: ${dateStr}`,
      item.eventTime ? `⏰ Time: ${item.eventTime}` : '',
      item.eventLocation ? `📍 Venue: ${item.eventLocation}` : '',
      item.desc ? `\n${item.desc.replace(/<[^>]*>/g, '').slice(0, 160)}...` : '',
      `\n🔗 ${window.location.origin}/page/${categorySlug}/${pageSlug}`,
    ].filter(Boolean).join('\n');

    navigator.clipboard.writeText(text);
    setCopiedScheduleId(item.id);
    setTimeout(() => setCopiedScheduleId(null), 2500);
  };

  // Handle deleting content by Admin
  const handleDeleteContent = async (contentId, e) => {
    if (e) e.stopPropagation();
    if (!isAdmin) {
      alert('Only Administrators are authorized to delete content.');
      return;
    }
    if (!window.confirm('Are you sure you want to delete this content item? This action cannot be undone.')) return;
    try {
      await deleteDoc(doc(db, 'page_contents', contentId));
      invalidatePageContentsCache();
      setContents((prev) => prev.filter((item) => item.id !== contentId));
      if (activeArticle?.id === contentId) {
        setActiveArticle(null);
      }
    } catch (err) {
      console.error('Failed to delete content:', err);
      alert('Failed to delete: ' + err.message);
    }
  };

  // Filter and Sort Contents
  const filteredContents = contents.filter((item) => {
    const itemTitle = (item.title || item.titleEn || item.titleTe || '').toLowerCase();
    const itemDesc = (item.desc || item.content || '').toLowerCase();
    const term = searchTerm.trim().toLowerCase();

    const matchesSearch = !term || itemTitle.includes(term) || itemDesc.includes(term);
    if (!matchesSearch) return false;

    if (filterType === 'pinned') return Boolean(item.isPinned);
    if (filterType === 'video') return Boolean(item.videoUrl);
    if (filterType === 'audio') return Boolean(item.audioUrl);
    if (filterType === 'file') return Boolean(item.fileUrl || item.downloadUrl);
    if (filterType === 'link') return Boolean(item.websiteUrl || item.embedUrl);

    // Calendar Date Filtering (for New Updates, Events, Schedule)
    const itemDateStr = getItemDateStr(item);

    if (selectedCalendarDate) {
      if (itemDateStr !== selectedCalendarDate) return false;
    }

    if (calendarDateRange !== 'all' && itemDateStr) {
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      if (calendarDateRange === 'today') {
        if (itemDateStr !== today) return false;
      } else if (calendarDateRange === 'upcoming') {
        if (itemDateStr < today) return false;
      } else if (calendarDateRange === 'past') {
        if (itemDateStr >= today) return false;
      } else if (calendarDateRange === 'this_month') {
        const monthPrefix = today.slice(0, 7);
        if (!itemDateStr.startsWith(monthPrefix)) return false;
      }
    }

    if (calendarEventType !== 'all') {
      if ((item.eventType || 'Worship Service') !== calendarEventType) return false;
    }

    return true;
  });

  const displayContents = [...filteredContents].sort((a, b) => {
    // Pinned always floats to top unless sorting alphabetically
    if (a.isPinned && !b.isPinned) return -1;
    if (!a.isPinned && b.isPinned) return 1;

    if (sortBy === 'oldest') {
      const tA = a.createdAt?.seconds || 0;
      const tB = b.createdAt?.seconds || 0;
      return tA - tB;
    }
    if (sortBy === 'title') {
      const titleA = (a.title || a.titleEn || '').toLowerCase();
      const titleB = (b.title || b.titleEn || '').toLowerCase();
      return titleA.localeCompare(titleB);
    }
    if (sortBy === 'eventDate') {
      const dsA = getItemDateStr(a) || '9999-99-99';
      const dsB = getItemDateStr(b) || '9999-99-99';
      return dsA.localeCompare(dsB);
    }
    // Default newest
    const tA = a.createdAt?.seconds || 0;
    const tB = b.createdAt?.seconds || 0;
    return tB - tA;
  });

  const { category, page } = pageInfo;
  const categoryTitle = category ? (isTelugu ? category.titleTe : category.titleEn) : (categorySlug ? formatSlugToTitle(categorySlug) : '');
  const pageTitle = (
    page?.title ||
    (page ? (isTelugu ? page.titleTe : page.titleEn) : '') ||
    page?.titleEn ||
    page?.titleTe ||
    formatSlugToTitle(pageSlug) ||
    'Page'
  );

  const primaryPageObj = (allAvailablePages || []).find(
    (p) => (p.pageSlug || '').toLowerCase() === (primaryPageSlug || pageSlug || '').toLowerCase()
  );
  const currentPrimaryTitle = primaryPageObj?.title || (primaryPageSlug ? formatSlugToTitle(primaryPageSlug) : '') || pageTitle;

  const subpages = getSubpages ? getSubpages(categorySlug, pageSlug) : [];
  const breadcrumbChain = getPageBreadcrumbChain ? getPageBreadcrumbChain(categorySlug, pageSlug) : [];

  // Helper to extract YouTube video ID for responsive embed
  const getYouTubeEmbedUrl = (url) => {
    if (!url) return null;
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return match && match[2].length === 11
      ? `https://www.youtube.com/embed/${match[2]}`
      : null;
  };

  if (!loading && !isAdmin && !isPagePermitted(categorySlug, pageSlug)) {
    return (
      <div className="min-h-screen bg-slate-50 font-sans flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-slate-200 shadow-xl text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600">
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-slate-800">
            {isTelugu ? 'యాక్సెస్ పరిమితం చేయబడింది' : 'Access Restricted'}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            {isTelugu
              ? 'ఈ పేజీని వీక్షించడానికి మీ పాత్రకు అనుమతి లేదు. దయచేసి నిర్వాహకుడిని సంప్రదించండి.'
              : 'You do not have permission to access this page under your assigned role. Please contact the administrator if you require access.'}
          </p>
          <div className="pt-2">
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#0F294A] text-white font-semibold text-sm hover:bg-[#1a3d68] transition shadow"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{isTelugu ? 'హోమ్‌కి తిరిగి వెళ్ళండి' : 'Return to Home'}</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 font-sans selection:bg-[#C59B27] selection:text-[#0F294A]">
      {/* 1. WATV Authentic Subpage Navigation Bar (As seen in Image 1 & 5) */}
      <WATVSubNav categorySlug={categorySlug} activePageSlug={pageSlug} />

      {/* 2. Main Content Area */}
      <main className="w-full max-w-[1720px] mx-auto px-3 sm:px-6 md:px-8 lg:px-12 pt-3 sm:pt-4 pb-12 space-y-4">

        {/* Clean, Lightweight Top Header for Overview (Matching Category View in Photo) */}
        {subpages.length > 0 && !activeArticle && !isFormOpen && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2.5 border-b border-slate-200">
            <div>
              {/* Breadcrumb */}
              <nav className="flex items-center gap-2 text-xs text-slate-500 mb-1 flex-wrap">
                <Link to="/" className="hover:text-[#0F294A] transition font-bold text-slate-600">
                  <span>Home</span>
                </Link>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                <Link to={`/category/${categorySlug}`} className="text-[#C59B27] font-bold uppercase hover:underline">
                  {categoryTitle}
                </Link>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-[#071B3B] font-bold uppercase">{pageTitle}</span>
              </nav>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-[#C59B27] flex items-center justify-center shrink-0">
                  <PortalIcon name={pageInfo?.page?.iconName || 'BookOpen'} className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h1
                    className={`text-3xl sm:text-5xl font-black text-[#071B3B] tracking-tight ${
                      isTelugu ? 'font-krishna text-3xl sm:text-4xl' : 'font-serif'
                    }`}
                  >
                    {pageTitle}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 italic max-w-xl">
                    "{isTelugu ? (pageInfo?.page?.descriptionTe || 'ఈ విభాగంలోని అన్ని సబ్‌పేజీల జాబితా మరియు సమగ్ర కంటెంట్.') : (pageInfo?.page?.descriptionEn || 'Explore resources and updates across all subpages in this section.')}"
                  </p>
                </div>
              </div>
            </div>

            {isAdmin && (
              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <button
                  type="button"
                  onClick={() => setIsAddSubpageModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-[#F4B942] text-xs font-bold uppercase tracking-wider transition shadow-sm cursor-pointer"
                >
                  <Plus className="w-4 h-4 stroke-[3]" />
                  <span>+ Add Sub-Page</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPrimaryPageSlug(pageSlug);
                    setEditingItem(null);
                    setIsFormOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#F4B942] hover:bg-amber-400 text-[#071B3B] text-xs font-bold uppercase tracking-wider transition shadow-sm cursor-pointer"
                >
                  <Plus className="w-4 h-4 stroke-[3]" />
                  <span>+ Write Note in this Page</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* NOTION-STYLE DOCUMENT EDITOR (Matches Notion Architecture) */}
        {isAdmin && isFormOpen && (
          <div className="mb-14 bg-white rounded-3xl border border-slate-200/90 shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-4 duration-300">
            {/* 1. Notion Top Navigation & Action Bar */}
            <div className="px-5 py-3 bg-slate-50/90 border-b border-slate-200/80 flex items-center justify-between gap-3 text-xs select-none">
              <div className="flex items-center gap-2 text-slate-500 font-medium truncate">
                <Link to={`/category/${categorySlug}`} className="hover:text-slate-800 transition">{categoryTitle}</Link>
                <span>/</span>
                <span className="text-slate-900 font-bold truncate flex items-center gap-1.5">
                  <span>{pageTitle}</span>
                  {primaryPageSlug && primaryPageSlug !== pageSlug && (
                    <span className="text-amber-800 font-black text-[11px] bg-amber-50 px-2 py-0.5 rounded-full border border-amber-300">
                      ➜ Shifted to: {currentPrimaryTitle}
                    </span>
                  )}
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200/80 ml-1">
                  <Sparkles className="w-3 h-3 text-[#C59B27]" />
                  Document Editor
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => { setIsFormOpen(false); setEditingItem(null); }}
                  className="px-3.5 py-1.5 rounded-xl text-slate-600 hover:bg-slate-200/60 font-semibold text-xs transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveContent}
                  disabled={formSubmitting}
                  className="px-5 py-1.5 rounded-xl bg-[#071B3B] hover:bg-[#0F294A] text-[#F4B942] font-bold text-xs uppercase tracking-wider transition shadow-sm cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4 text-[#F4B942]" />
                  <span>
                    {formSubmitting
                      ? 'Saving...'
                      : primaryPageSlug && primaryPageSlug !== pageSlug
                      ? `Save & Shift to ${currentPrimaryTitle}`
                      : editingItem
                      ? 'Save Changes'
                      : 'Publish'}
                  </span>
                </button>
              </div>
            </div>

            {/* Notion Embed & Link Preview Drawer */}
            <NotionEmbedDrawer
              isOpen={showEmbedDrawer}
              onClose={() => setShowEmbedDrawer(false)}
              onInsert={handleInsertEmbed}
            />

            {/* 2. Cover Component (Snippet 2) */}
            <NotionCover
              url={imageUrl}
              onChange={setImageUrl}
              onRemove={() => setImageUrl('')}
              editable={true}
            />

            {/* 3. Toolbar & Document Content (Snippet 2 & 3) */}
            <div className="mx-auto md:max-w-3xl lg:max-w-4xl pb-16">
              <NotionToolbar
                initialData={{ icon, title }}
                onTitleChange={setTitle}
                onIconChange={setIcon}
                pageTitle={pageTitle}
                primaryPageTitle={currentPrimaryTitle}
                editable={true}
                onToggleMedia={() => setShowMediaAttachments(!showMediaAttachments)}
                onToggleMultiPage={() => setShowMultiPageSelect(!showMultiPageSelect)}
                onOpenEmbed={() => setShowEmbedDrawer(true)}
                onToggleSchedule={() => setShowCalendarScheduler(!showCalendarScheduler)}
                hasSchedule={Boolean(eventDate || eventTime)}
                targetPagesCount={targetPages.length}
                hasMedia={Boolean(videoUrl || audioUrl || fileUrl || downloadUrl || websiteUrl)}
                fontFamily={fontFamily}
                onFontChange={setFontFamily}
                contentFontFamily={contentFontFamily}
                onContentFontChange={setContentFontFamily}
              />

              {/* Schedule & Calendar Details Drawer */}
              {(showCalendarScheduler || isCalendarPage) && (
                <div className="mx-6 md:mx-12 mt-3 p-5 rounded-3xl bg-gradient-to-br from-amber-50/60 via-white to-slate-50 border border-amber-200/90 shadow-xs space-y-4 text-xs animate-in fade-in duration-150">
                  <div className="flex items-center justify-between border-b border-amber-200/60 pb-2.5">
                    <div className="flex items-center gap-2 font-black text-slate-800">
                      <CalendarDays className="w-4 h-4 text-[#C59B27]" />
                      <span className="text-sm font-bold">📅 Schedule & Calendar Details</span>
                    </div>
                    <span className="text-[11px] font-bold text-amber-900 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-200">
                      Calendar Integration
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {/* 1. Event / Schedule Date */}
                    <div>
                      <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#C59B27]" />
                        <span>Event / Schedule Date</span>
                      </label>
                      <input
                        type="date"
                        value={eventDate}
                        onChange={(e) => setEventDate(e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-medium text-xs focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
                      />
                    </div>

                    {/* 2. Time / Hours with presets & custom add */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-bold text-slate-700 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#C59B27]" />
                          <span>Time / Hours</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => setIsAddingCustomTime(!isAddingCustomTime)}
                          className="text-[11px] font-bold text-amber-800 hover:text-amber-900 transition cursor-pointer"
                        >
                          {isAddingCustomTime ? 'Cancel' : '+ Add Time'}
                        </button>
                      </div>

                      {isAddingCustomTime ? (
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <input
                            type="text"
                            value={newCustomTimeText}
                            onChange={(e) => setNewCustomTimeText(e.target.value)}
                            placeholder="e.g. 07:00 PM - 09:00 PM"
                            className="flex-1 p-2 rounded-xl border border-amber-300 bg-amber-50/50 text-xs font-semibold focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleAddCustomTime}
                            className="px-2.5 py-2 rounded-xl bg-[#071B3B] text-[#F4B942] font-bold text-xs cursor-pointer"
                          >
                            Set
                          </button>
                        </div>
                      ) : (
                        <input
                          type="text"
                          value={eventTime}
                          onChange={(e) => setEventTime(e.target.value)}
                          placeholder="e.g. 10:00 AM - 12:30 PM"
                          className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-medium text-xs focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
                        />
                      )}

                      {/* Quick Time Presets */}
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {STANDARD_TIMES.map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setEventTime(t)}
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold transition cursor-pointer border ${
                              eventTime === t
                                ? 'bg-[#071B3B] text-[#F4B942] border-[#071B3B]'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 3. Category / Event Type with Add New & All Emojis */}
                    <div className="relative">
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-bold text-slate-700 flex items-center gap-1.5">
                          <Tag className="w-3.5 h-3.5 text-[#C59B27]" />
                          <span>Category / Event Type</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => setIsAddingNewEventType(!isAddingNewEventType)}
                          className="text-[11px] font-bold text-amber-800 hover:text-amber-900 transition cursor-pointer"
                        >
                          {isAddingNewEventType ? 'Cancel' : '+ Add New Type'}
                        </button>
                      </div>

                      {isAddingNewEventType ? (
                        <div className="p-2.5 rounded-xl border border-amber-300 bg-amber-50/70 space-y-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setShowEventTypeEmojiPicker(!showEventTypeEmojiPicker)}
                              className="w-8 h-8 rounded-lg bg-white border border-amber-300 flex items-center justify-center text-lg hover:scale-105 transition cursor-pointer shrink-0"
                              title="Select Emoji / Icon"
                            >
                              {newEventTypeEmoji}
                            </button>
                            <input
                              type="text"
                              value={newEventTypeName}
                              onChange={(e) => setNewEventTypeName(e.target.value)}
                              placeholder="Type name (e.g. Fasting Prayer)"
                              className="flex-1 p-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={handleAddNewEventType}
                              className="px-2.5 py-1.5 rounded-lg bg-[#071B3B] text-[#F4B942] font-bold text-xs cursor-pointer"
                            >
                              Add
                            </button>
                          </div>
                          {showEventTypeEmojiPicker && (
                            <div className="absolute right-0 top-full mt-2 z-50">
                              <AllEmojisPicker
                                selectedEmoji={newEventTypeEmoji}
                                onSelectEmoji={(em) => setNewEventTypeEmoji(em)}
                                onClose={() => setShowEventTypeEmojiPicker(false)}
                                title="Pick Event Type Emoji"
                              />
                            </div>
                          )}
                        </div>
                      ) : (
                        <select
                          value={eventType}
                          onChange={(e) => {
                            if (e.target.value === '__NEW__') {
                              setIsAddingNewEventType(true);
                            } else {
                              setEventType(e.target.value);
                            }
                          }}
                          className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-medium text-xs focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
                        >
                          {[...EVENT_TYPES, ...customEventTypes].map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.icon} {t.labelEn}
                            </option>
                          ))}
                          <option value="__NEW__">+ Add New Event Type...</option>
                        </select>
                      )}
                    </div>

                    {/* 4. Venue / Location with Suggestions & Add New */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-bold text-slate-700 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#C59B27]" />
                          <span>Venue / Location</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => setIsAddingCustomVenue(!isAddingCustomVenue)}
                          className="text-[11px] font-bold text-amber-800 hover:text-amber-900 transition cursor-pointer"
                        >
                          {isAddingCustomVenue ? 'Cancel' : '+ Add Venue'}
                        </button>
                      </div>

                      {isAddingCustomVenue ? (
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <input
                            type="text"
                            value={newCustomVenueText}
                            onChange={(e) => setNewCustomVenueText(e.target.value)}
                            placeholder="e.g. Garden Pavilion, Bethel Hall"
                            className="flex-1 p-2 rounded-xl border border-amber-300 bg-amber-50/50 text-xs font-semibold focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleAddCustomVenue}
                            className="px-2.5 py-2 rounded-xl bg-[#071B3B] text-[#F4B942] font-bold text-xs cursor-pointer"
                          >
                            Add
                          </button>
                        </div>
                      ) : (
                        <input
                          type="text"
                          value={eventLocation}
                          onChange={(e) => setEventLocation(e.target.value)}
                          placeholder="e.g. Main Fellowship Hall, Upper Room"
                          className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-medium text-xs focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
                        />
                      )}

                      {/* Quick Venue Pills */}
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {[...STANDARD_VENUES, ...customVenues].slice(0, 4).map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => setEventLocation(v)}
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold transition cursor-pointer border ${
                              eventLocation === v
                                ? 'bg-[#071B3B] text-[#F4B942] border-[#071B3B]'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 5. Recurrence with Week Days, Monthly (which day), In Year, and Add Custom */}
                    <div className="sm:col-span-2 lg:col-span-2">
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-bold text-slate-700 flex items-center gap-1.5">
                          <Repeat className="w-3.5 h-3.5 text-[#C59B27]" />
                          <span>Recurrence</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => setIsAddingCustomRecurrence(!isAddingCustomRecurrence)}
                          className="text-[11px] font-bold text-amber-800 hover:text-amber-900 transition cursor-pointer"
                        >
                          {isAddingCustomRecurrence ? 'Cancel' : '+ Add Custom Recurrence'}
                        </button>
                      </div>

                      {isAddingCustomRecurrence ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={newCustomRecurrenceText}
                            onChange={(e) => setNewCustomRecurrenceText(e.target.value)}
                            placeholder="e.g. Every 1st and 3rd Sabbath at 10 AM, Quarterly"
                            className="flex-1 p-2 rounded-xl border border-amber-300 bg-amber-50/50 text-xs font-semibold focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleAddCustomRecurrence}
                            className="px-3 py-2 rounded-xl bg-[#071B3B] text-[#F4B942] font-bold text-xs cursor-pointer"
                          >
                            Set Recurrence
                          </button>
                        </div>
                      ) : (
                        <select
                          value={recurrence}
                          onChange={(e) => {
                            if (e.target.value === '__NEW__') {
                              setIsAddingCustomRecurrence(true);
                            } else {
                              setRecurrence(e.target.value);
                            }
                          }}
                          className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-medium text-xs focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
                        >
                          <optgroup label="One-Time Event">
                            <option value="none">One-Time Event</option>
                          </optgroup>
                          <optgroup label="Week Days">
                            {RECURRENCE_OPTIONS.filter((r) => r.group === 'Week Days').map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.label}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Which Day on Month (Monthly)">
                            {RECURRENCE_OPTIONS.filter((r) => r.group === 'Monthly').map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.label}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="In Year (Yearly)">
                            {RECURRENCE_OPTIONS.filter((r) => r.group === 'In Year').map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.label}
                              </option>
                            ))}
                          </optgroup>
                          {customRecurrences.length > 0 && (
                            <optgroup label="Custom Added Recurrences">
                              {customRecurrences.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </optgroup>
                          )}
                          <option value="__NEW__">+ Add Custom Recurrence...</option>
                        </select>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Page Destination & Full Shift Drawer */}
              {showMultiPageSelect && (
                <div className="mx-6 md:mx-12 mt-2 p-5 rounded-2xl bg-white border-2 border-amber-300 shadow-md space-y-3 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-2">
                        <Tag className="w-4 h-4 text-[#C59B27]" />
                        <span className="text-xs font-black text-[#071B3B] uppercase tracking-wider">
                          Select Page Tag (Full File Shift)
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold">
                          Full Note Relocation
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Click any page tag below to shift this entire note to that page. Ekkada tag chesthe akkadaki full file shift avthundi!
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowMultiPageSelect(false)}
                      className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Active Shift Indicator Banner */}
                  <div className="p-3 rounded-xl bg-gradient-to-r from-amber-50 to-slate-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-slate-600 font-medium">Currently Tagged Destination:</span>
                      <span className="px-3 py-1 rounded-lg bg-[#071B3B] text-[#F4B942] font-black text-xs font-mono shadow-2xs">
                        {currentPrimaryTitle}
                      </span>
                      {primaryPageSlug !== pageSlug && (
                        <span className="text-[11px] font-bold text-amber-900 bg-amber-100/90 px-2 py-0.5 rounded-md border border-amber-300 flex items-center gap-1">
                          <span>↳ Will fully shift from:</span>
                          <span className="line-through opacity-70">{pageTitle}</span>
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-500 font-semibold">
                      {targetPages.length} {targetPages.length === 1 ? 'page active' : 'pages active'}
                    </span>
                  </div>

                  {/* Pages Selection Buttons Grid */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 font-semibold px-0.5">
                      <span>Click any page below to shift full note there:</span>
                      <span className="text-[10px] text-amber-800">Direct instant relocation on publish</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-52 overflow-y-auto p-1.5 border border-slate-100 rounded-xl bg-slate-50/50">
                      {allAvailablePages.map((p) => {
                        const isPrimary = (primaryPageSlug || pageSlug) === p.pageSlug;
                        const isTarget = targetPages.includes(p.pageSlug);

                        return (
                          <button
                            key={`${p.categorySlug}-${p.pageSlug}`}
                            type="button"
                            onClick={() => handleSelectPrimaryPage(p.pageSlug)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer border shadow-2xs ${
                              isPrimary
                                ? 'bg-[#071B3B] text-[#F4B942] border-[#071B3B] ring-2 ring-[#C59B27]/40 shadow-sm'
                                : isTarget
                                ? 'bg-amber-100 text-amber-950 border-amber-300'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-amber-400 hover:bg-slate-50'
                            }`}
                            title={`Shift note to ${p.title}`}
                          >
                            {isPrimary ? (
                              <Check className="w-3.5 h-3.5 text-[#F4B942] stroke-[3]" />
                            ) : (
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                            )}
                            <span>{p.title}</span>
                            {p.categoryTitle && (
                              <span className="text-[9px] font-normal opacity-60">({p.categoryTitle})</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Media Attachments Drawer */}
              {showMediaAttachments && (
                <div className="mx-6 md:mx-12 mt-2 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 animate-in fade-in duration-150 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700">Attachments & External Links:</span>
                    <button
                      type="button"
                      onClick={() => setShowMediaAttachments(false)}
                      className="text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Direct File, Image & Video Device Uploader */}
                  <div className="p-3 bg-gradient-to-r from-amber-50/80 via-white to-slate-50 border border-amber-200/90 rounded-2xl shadow-2xs">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-2">
                      <span className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
                        <Upload className="w-4 h-4 text-[#C59B27]" />
                        <span>Upload Any Photo, Video, Audio, or Document from Device</span>
                      </span>
                      <span className="text-[10px] text-amber-900 bg-amber-100 font-bold px-2 py-0.5 rounded-full border border-amber-300 w-fit">
                        All Image & Video Types Accepted
                      </span>
                    </div>

                    <label className="border-2 border-dashed border-amber-300 hover:border-amber-500 rounded-xl p-3 flex flex-col items-center justify-center cursor-pointer bg-white transition hover:bg-amber-50/30 text-center shadow-2xs">
                      <span className="text-xs font-bold text-slate-800">
                        Click to choose or drag & drop Image, Video, Audio, or File
                      </span>
                      <span className="text-[10px] text-slate-500 mt-0.5">
                        Supports: JPG, PNG, WebP, GIF, SVG, HEIC, MP4, WebM, MOV, AVI, MKV, MP3, WAV, PDF, Word, Excel, etc.
                      </span>
                      <input
                        type="file"
                        accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,*/*"
                        onChange={handleDynamicMediaUpload}
                        className="hidden"
                      />
                    </label>

                    {(videoUrl || audioUrl || fileUrl || imageUrl) && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                        {imageUrl && imageUrl.startsWith('data:') && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium">
                            <Check className="w-3 h-3 text-emerald-600" /> Photo attached
                          </span>
                        )}
                        {videoUrl && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium">
                            <Check className="w-3 h-3 text-emerald-600" /> Video attached
                          </span>
                        )}
                        {audioUrl && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium">
                            <Check className="w-3 h-3 text-emerald-600" /> Audio attached
                          </span>
                        )}
                        {fileUrl && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium">
                            <Check className="w-3 h-3 text-emerald-600" /> Document attached
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Video URL (YouTube)</label>
                      <input
                        type="url"
                        value={videoUrl}
                        onChange={(e) => setVideoUrl(e.target.value)}
                        placeholder="https://www.youtube.com/watch?v=..."
                        className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Audio URL (Audio Link)</label>
                      <input
                        type="url"
                        value={audioUrl}
                        onChange={(e) => setAudioUrl(e.target.value)}
                        placeholder="https://example.com/audio.mp3"
                        className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Document / PDF Link</label>
                      <input
                        type="url"
                        value={fileUrl}
                        onChange={(e) => setFileUrl(e.target.value)}
                        placeholder="https://drive.google.com/..."
                        className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Download Link</label>
                      <input
                        type="url"
                        value={downloadUrl}
                        onChange={(e) => setDownloadUrl(e.target.value)}
                        placeholder="https://drive.google.com/uc?export=download&id=..."
                        className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5 text-blue-600" />
                        <span>Website URL Embed</span>
                      </label>
                      <input
                        type="url"
                        value={websiteUrl}
                        onChange={(e) => setWebsiteUrl(e.target.value)}
                        placeholder="https://example.com"
                        className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-xs"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* 4. BlockNote Notion Block Editor (Snippet 2 & 3) */}
              <div className="px-6 md:px-12 py-2">
                <NotionEditor
                  initialContent={desc}
                  onChange={setDesc}
                  editable={true}
                  fontFamily={fontFamily}
                  contentFontFamily={contentFontFamily}
                />
              </div>

              {/* 5. Bottom Notion Action Bar */}
              <div className="mx-6 md:mx-12 pt-6 border-t border-slate-100 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => { setIsFormOpen(false); setEditingItem(null); }}
                  className="px-5 py-2.5 rounded-xl text-slate-600 hover:bg-slate-100 font-bold text-xs cursor-pointer transition"
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={handleSaveContent}
                  disabled={formSubmitting}
                  className="px-6 py-2.5 rounded-xl bg-[#071B3B] hover:bg-[#0F294A] text-[#F4B942] font-bold text-xs uppercase tracking-wider transition shadow-md cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4 text-[#F4B942]" />
                  <span>
                    {formSubmitting
                      ? 'Saving...'
                      : editingItem
                      ? 'Save Changes'
                      : 'Publish Content'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {activeArticle ? (
          <article className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-8 md:p-12 lg:p-14 shadow-md w-full max-w-[1600px] mx-auto space-y-8 animate-in fade-in duration-200">
            {/* Top Bar: Back Button & Admin Controls */}
            <div className="flex items-center justify-between pb-6 border-b border-slate-100 gap-4 flex-wrap">
              <button
                onClick={() => { setActiveArticle(null); window.scrollTo({ top: 300, behavior: 'smooth' }); }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 text-[#C59B27]" />
                <span>{isTelugu ? '← అన్ని ఆర్టికల్స్ జాబితాకు వెళ్ళండి' : `← Back to ${pageTitle}`}</span>
              </button>

              <div className="flex items-center gap-2.5">
                {isAdmin && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={(e) => handleOpenEditForm(activeArticle, e)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-[#0F294A] border border-[#C59B27]/40 text-xs font-bold transition cursor-pointer shadow-xs"
                      title="Edit this article"
                    >
                      <Pencil className="w-3.5 h-3.5 text-[#C59B27]" />
                      <span>Edit Content</span>
                    </button>
                    <button
                      onClick={(e) => handleDeleteContent(activeArticle.id, e)}
                      className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition cursor-pointer"
                      title="Delete this article"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Article Header */}
            <div className="space-y-4">
              <div className="flex items-center gap-3 text-xs text-slate-500">
                <span className="px-3 py-1 rounded-full bg-amber-50 text-[#C59B27] border border-[#C59B27]/40 font-bold uppercase text-[10px] tracking-wider">
                  {pageTitle}
                </span>
                {activeArticle.createdAt && (
                  <span className="flex items-center gap-1 text-slate-500 text-xs">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>
                      {activeArticle.createdAt?.toDate
                        ? activeArticle.createdAt.toDate().toLocaleDateString(undefined, {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                          })
                        : 'Recent'}
                    </span>
                  </span>
                )}

              </div>

              <h1
                className={`text-2xl sm:text-4xl font-extrabold text-[#071B3B] leading-tight tracking-tight flex items-center gap-3 ${
                  isTelugu ? 'font-krishna text-3xl sm:text-5xl' : 'font-serif'
                }`}
                style={activeArticle.fontFamily ? { fontFamily: `'${activeArticle.fontFamily}', sans-serif` } : undefined}
              >
                {activeArticle.icon && (
                  <span className="text-3xl sm:text-5xl select-none shrink-0">{activeArticle.icon}</span>
                )}
                <span>{getText(activeArticle, 'title')}</span>
              </h1>
            </div>

            {/* Sacred Schedule & Calendar Details Banner (If scheduled item) */}
            {(activeArticle.eventDate || activeArticle.eventTime || activeArticle.eventLocation) && (
              <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-amber-50/80 via-white to-slate-50 border-2 border-[#C59B27]/50 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-3 py-0.5 rounded-full bg-[#071B3B] text-[#F4B942] text-[10px] font-black uppercase tracking-wider">
                      📅 Scheduled Service / Event
                    </span>
                    {activeArticle.eventType && (
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-900 text-[10px] font-bold">
                        {activeArticle.eventType}
                      </span>
                    )}
                    {activeArticle.recurrence && activeArticle.recurrence !== 'none' && (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">
                        Repeat: {getRecurrenceDisplay(activeArticle.recurrence)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-4 text-xs sm:text-sm text-slate-800 font-bold flex-wrap">
                    {activeArticle.eventDate && (
                      <span className="flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-[#C59B27]" />
                        <span>{formatReadableDate(activeArticle.eventDate, isTelugu)}</span>
                      </span>
                    )}
                    {activeArticle.eventTime && (
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-[#C59B27]" />
                        <span>{activeArticle.eventTime}</span>
                      </span>
                    )}
                    {activeArticle.eventLocation && (
                      <span className="flex items-center gap-1.5 text-slate-600">
                        <MapPin className="w-4 h-4 text-rose-500" />
                        <span>{activeArticle.eventLocation}</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <a
                    href={getGoogleCalendarUrl(activeArticle)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#071B3B] hover:bg-[#0F294A] text-[#F4B942] text-xs font-bold transition shadow-xs cursor-pointer"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    <span>Add to Google Calendar</span>
                  </a>
                  <button
                    type="button"
                    onClick={(e) => downloadICSFile(activeArticle, e)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold border border-slate-200 transition cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#C59B27]" />
                    <span>Download .ICS</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleCopySchedule(activeArticle, e)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold border border-slate-200 transition cursor-pointer"
                  >
                    {copiedScheduleId === activeArticle.id ? (
                      <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-slate-500" />
                    )}
                    <span>Copy Schedule</span>
                  </button>
                </div>
              </div>
            )}

            {/* Main Featured Image Banner (if available) */}
            {activeArticle.imageUrl && (
              <div className="rounded-3xl overflow-hidden border border-slate-200 shadow-md">
                <img
                  src={activeArticle.imageUrl}
                  alt={getText(activeArticle, 'title')}
                  className="w-full max-h-[520px] object-cover"
                />
              </div>
            )}

            {/* Responsive Video Embed Player / Native Video Player */}
            {activeArticle.videoUrl && (
              <div className="rounded-2xl overflow-hidden border border-slate-200 bg-black shadow-md">
                {getYouTubeEmbedUrl(activeArticle.videoUrl) ? (
                  <div className="aspect-video w-full">
                    <iframe
                      src={getYouTubeEmbedUrl(activeArticle.videoUrl)}
                      title="Video Broadcast"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  </div>
                ) : activeArticle.videoUrl.startsWith('data:video/') || /\.(mp4|webm|ogg|mov|m4v|mkv|avi|flv|wmv|3gp)(\?.*)?$/i.test(activeArticle.videoUrl) ? (
                  <div className="w-full bg-black flex items-center justify-center">
                    <video
                      src={activeArticle.videoUrl}
                      controls
                      playsInline
                      className="w-full max-h-[72vh] mx-auto"
                    />
                  </div>
                ) : (
                  <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Play className="w-5 h-5 text-[#F4B942]" />
                      <span className="text-xs font-semibold">Video Broadcast Available</span>
                    </div>
                    <a
                      href={activeArticle.videoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-4 py-1.5 rounded-lg bg-[#F4B942] text-[#071B3B] text-xs font-bold hover:bg-amber-400 transition"
                    >
                      Watch Video
                    </a>
                  </div>
                )}
              </div>
            )}

            {/* Article Rich Content Body */}
            <div className="pt-2 text-[#050b14] font-medium">
              <RichContentRenderer
                content={getDesc(activeArticle)}
                isTelugu={isTelugu}
                fontFamily={activeArticle.fontFamily}
                contentFontFamily={activeArticle.contentFontFamily || activeArticle.fontFamily}
                className="text-base sm:text-lg"
              />
            </div>

            {/* File / Resource Attachment Box */}
            {activeArticle.fileUrl && (
              <div className="p-5 rounded-2xl bg-amber-50/70 border border-[#C59B27]/40 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#071B3B] text-[#F4B942] flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-[#071B3B]">
                      Official Attachment / Study Material
                    </h4>
                    <p className="text-[11px] text-slate-500 truncate max-w-sm">
                      {activeArticle.fileUrl}
                    </p>
                  </div>
                </div>
                <a
                  href={activeArticle.fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2 rounded-xl bg-[#071B3B] text-[#F4B942] text-xs font-bold hover:bg-[#0F294A] transition shrink-0 inline-flex items-center gap-1.5 shadow-xs"
                >
                  <span>Open Resource</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}

            {/* Direct Download Button */}
            {activeArticle.downloadUrl && (
              <div className="p-5 rounded-2xl bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border-2 border-[#F4B942] flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#F4B942] text-[#071B3B] flex items-center justify-center shrink-0 shadow-md">
                    <Download className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-sm sm:text-base font-extrabold text-[#071B3B]">
                      Direct Download Available
                    </h4>
                    <p className="text-xs text-slate-600">
                      Click to download the attached resource instantly
                    </p>
                  </div>
                </div>
                <a
                  href={activeArticle.downloadUrl}
                  download
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-6 py-3 rounded-xl bg-[#071B3B] hover:bg-[#0F294A] text-[#F4B942] text-xs font-bold uppercase tracking-wider transition shrink-0 inline-flex items-center gap-2 shadow-md hover:scale-102 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Now</span>
                </a>
              </div>
            )}

            {/* Interactive Website URL Live Embed */}
            {(activeArticle.websiteUrl || activeArticle.embedUrl) && (
              <div className="rounded-3xl overflow-hidden border border-slate-200 bg-white shadow-md space-y-0">
                <div className="p-3.5 sm:p-4 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-800 truncate">
                    <Globe className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="truncate max-w-xs sm:max-w-md">{activeArticle.websiteUrl || activeArticle.embedUrl}</span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                      Live Embed
                    </span>
                  </div>
                  <a
                    href={activeArticle.websiteUrl || activeArticle.embedUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#071B3B] hover:bg-[#0F294A] text-[#F4B942] text-xs font-bold transition shadow-2xs shrink-0 cursor-pointer"
                  >
                    <span>Open in New Tab</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
                <div className="w-full h-[560px] sm:h-[720px] md:h-[820px] lg:h-[900px] xl:h-[960px] bg-slate-50 relative">
                  <iframe
                    src={activeArticle.websiteUrl || activeArticle.embedUrl}
                    title="Embedded Website"
                    sandbox="allow-same-origin allow-scripts allow-popups allow-forms"
                    loading="lazy"
                    className="w-full h-full border-0"
                  />
                </div>
              </div>
            )}

            {/* Bottom Navigation */}
            <div className="pt-6 border-t border-slate-100 flex items-center justify-between">
              <button
                onClick={() => { setActiveArticle(null); window.scrollTo({ top: 300, behavior: 'smooth' }); }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 text-[#C59B27]" />
                <span>{isTelugu ? '← జాబితాకు తిరిగి వెళ్ళండి' : `← Back to ${pageTitle}`}</span>
              </button>

              <button
                onClick={() => {
                  if (navigator.share) {
                    navigator.share({
                      title: getText(activeArticle, 'title'),
                      url: window.location.href,
                    }).catch(() => {});
                  } else {
                    navigator.clipboard.writeText(window.location.href);
                    alert('Page link copied to clipboard!');
                  }
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>
            </div>
          </article>
        ) : loading ? (
          /* Loading Skeleton */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-2xl border border-slate-200 p-6 animate-pulse space-y-4">
                <div className="h-40 bg-slate-100 rounded-xl"></div>
                <div className="h-4 bg-slate-100 rounded w-1/3"></div>
                <div className="h-6 bg-slate-100 rounded w-3/4"></div>
                <div className="h-16 bg-slate-100 rounded"></div>
              </div>
            ))}
          </div>
        ) : subpages.length > 0 ? (
          /* Multi-Subpage Section Cards (Matching CategoryPage & Photo media_1795954518593_b6fe0063.jpg) */
          <div className="space-y-6">
            {/* If Parent Page itself has direct articles */}
            {(() => {
              const directParentContents = contents.filter(
                (item) => item.pageSlug === pageSlug && (!Array.isArray(item.targetPages) || !item.targetPages.some((tp) => subpages.some((sp) => sp.pageSlug === tp)))
              );
              if (directParentContents.length === 0) return null;
              const currentMode = subpageViewMode[pageSlug] || 'grid';
              return (
                <section className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-sm space-y-6">
                  <div className="flex items-center justify-between pb-4 border-b border-slate-100 flex-wrap gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#0F294A] text-[#C59B27] flex items-center justify-center shadow-xs">
                        <PortalIcon name={pageInfo?.page?.iconName || 'BookOpen'} className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className={`text-xl sm:text-2xl font-bold text-[#0F294A] tracking-tight ${isTelugu ? 'font-telugu' : 'font-serif'}`}>
                          {pageTitle} (Overview)
                        </h2>
                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                          {directParentContents.length} Recent Updates
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-4 gap-6">
                    {directParentContents.slice(0, 4).map((item) => (
                      <article
                        key={item.id}
                        onClick={() => navigate(`/Home/${categorySlug}/${pageSlug}/${item.id}`)}
                        className="group bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col justify-between cursor-pointer hover:-translate-y-1 hover:border-[#C59B27]/60 p-5 space-y-3"
                      >
                        <h3 className="text-base font-bold text-[#0F294A] group-hover:text-[#C59B27] transition-colors line-clamp-2">
                          {getText(item, 'title')}
                        </h3>
                        <p className="text-slate-600 text-xs line-clamp-3">
                          {getDesc(item).replace(/<[^>]*>/g, '').trim()}
                        </p>
                      </article>
                    ))}
                  </div>
                </section>
              );
            })()}

            {/* Subpage Section Cards */}
            {subpages.map((subPage) => {
              const subTitle = isTelugu ? subPage.titleTe : subPage.titleEn;
              const currentMode = subpageViewMode[subPage.pageSlug] || 'grid';
              // Find any child subpages under this subpage (e.g. grandchildren folders)
              const childSubpages = getSubpages
                ? getSubpages(categorySlug, subPage.pageSlug)
                : (allAvailablePages || []).filter(
                    (p) => (p.parentPageSlug || '').toLowerCase() === (subPage.pageSlug || '').toLowerCase()
                  );
              const subpageSlugs = [subPage.pageSlug, ...childSubpages.map((c) => c.pageSlug)];
              const subPageContents = contents.filter(
                (item) =>
                  subpageSlugs.includes(item.pageSlug) ||
                  (Array.isArray(item.targetPages) && item.targetPages.some((tp) => subpageSlugs.includes(tp)))
              );

              return (
                <section
                  key={subPage.pageSlug}
                  className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-sm space-y-6"
                >
                  {/* Section Header with View Switcher and "All ->" */}
                  <div className="flex items-center justify-between pb-4 border-b border-slate-100 flex-wrap gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#0F294A] text-[#C59B27] flex items-center justify-center shadow-xs">
                        <PortalIcon name={subPage.iconName || 'FileText'} className="w-5 h-5" />
                      </div>
                      <div>
                        <h2
                          className={`text-xl sm:text-2xl font-bold text-[#0F294A] tracking-tight ${
                            isTelugu ? 'font-telugu' : 'font-serif'
                          }`}
                        >
                          {subTitle}
                        </h2>
                        <div className="flex items-center gap-2 flex-wrap mt-0.5">
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                            {subPageContents.length} Recent Updates
                          </span>
                          {childSubpages.length > 0 && (
                            <span className="text-[10px] text-amber-800 font-bold bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                              📁 {childSubpages.length} Subpage Folders
                            </span>
                          )}
                        </div>
                        {childSubpages.length > 0 && (
                          <div className="flex items-center gap-1.5 flex-wrap pt-2">
                            {childSubpages.slice(0, 6).map((child) => (
                              <Link
                                key={child.pageSlug}
                                to={`/page/${categorySlug}/${child.pageSlug}`}
                                className="text-[10.5px] font-semibold text-slate-700 bg-slate-50 hover:bg-amber-50 hover:text-amber-950 px-2 py-0.5 rounded-lg border border-slate-200 hover:border-amber-300 transition flex items-center gap-1"
                              >
                                <span>📁 {child.title || (isTelugu ? child.titleTe : child.titleEn)}</span>
                              </Link>
                            ))}
                            {childSubpages.length > 6 && (
                              <Link
                                to={`/page/${categorySlug}/${subPage.pageSlug}`}
                                className="text-[10px] font-bold text-amber-700 hover:underline px-1"
                              >
                                +{childSubpages.length - 6} more
                              </Link>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {/* View Switcher: ONLY options/icons */}
                      <div className="flex items-center gap-0.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
                        <button
                          type="button"
                          onClick={() => setSubpageViewMode((prev) => ({ ...prev, [subPage.pageSlug]: 'grid' }))}
                          className={`p-1.5 rounded-lg transition cursor-pointer ${
                            currentMode === 'grid'
                              ? 'bg-white text-[#071B3B] shadow-xs font-bold'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                          title="Grid View"
                        >
                          <LayoutGrid className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSubpageViewMode((prev) => ({ ...prev, [subPage.pageSlug]: 'list' }))}
                          className={`p-1.5 rounded-lg transition cursor-pointer ${
                            currentMode === 'list'
                              ? 'bg-white text-[#071B3B] shadow-xs font-bold'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                          title="List View"
                        >
                          <List className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSubpageViewMode((prev) => ({ ...prev, [subPage.pageSlug]: 'compact' }))}
                          className={`p-1.5 rounded-lg transition cursor-pointer ${
                            currentMode === 'compact'
                              ? 'bg-white text-[#071B3B] shadow-xs font-bold'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                          title="Compact View"
                        >
                          <AlignJustify className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Top Right "All ->" Button */}
                      <Link
                        to={`/page/${categorySlug}/${subPage.pageSlug}`}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-50 hover:bg-[#0F294A] hover:text-[#F4B942] text-[#0F294A] border border-[#C59B27]/40 text-xs font-bold transition shadow-xs group"
                      >
                        <span>All</span>
                        <ArrowRight className="w-4 h-4 text-[#C59B27] group-hover:translate-x-1 transition-transform" />
                      </Link>
                    </div>
                  </div>

                  {/* Content Cards */}
                  {subPageContents.length === 0 ? (
                    <div className="py-8 px-4 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center flex flex-col items-center justify-center gap-2">
                      <p className="text-xs text-slate-400 font-medium">
                        No articles published in {subTitle} yet.
                      </p>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setPrimaryPageSlug(subPage.pageSlug);
                            setEditingItem(null);
                            setIsFormOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C59B27] hover:underline cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>+ Write Note in this Sub-Page</span>
                        </button>
                      )}
                    </div>
                  ) : currentMode === 'grid' ? (
                    /* GRID VIEW */
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-4 gap-6">
                      {subPageContents.slice(0, 4).map((item) => {
                        const itemTitle = getText(item, 'title');
                        const itemDesc = getDesc(item).replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
                        return (
                          <article
                            key={item.id}
                            onClick={() => navigate(`/Home/${categorySlug}/${subPage.pageSlug}/${item.id}`)}
                            className="group bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col justify-between cursor-pointer hover:-translate-y-1 hover:border-[#C59B27]/60"
                          >
                            <div>
                              {item.imageUrl && (
                                <div className="relative aspect-video w-full overflow-hidden bg-slate-100">
                                  <img
                                    src={item.imageUrl}
                                    alt={itemTitle}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                                    loading="lazy"
                                  />
                                  {item.videoUrl && (
                                    <div className="absolute top-2.5 right-2.5 p-1 rounded-md bg-black/70 text-[#F4B942]">
                                      <Play className="w-3.5 h-3.5 fill-current" />
                                    </div>
                                  )}
                                </div>
                              )}

                              <div className="p-5">
                                <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                                  <span className="font-bold text-[#C59B27] uppercase text-[10px] tracking-wider">
                                    {subTitle}
                                  </span>
                                  {item.createdAt && (
                                    <span className="flex items-center gap-1">
                                      <Calendar className="w-3 h-3 text-[#C59B27]" />
                                      <span>
                                        {item.createdAt?.toDate
                                          ? item.createdAt.toDate().toLocaleDateString()
                                          : 'Recent'}
                                      </span>
                                    </span>
                                  )}
                                </div>

                                <h3
                                  className={`text-base font-bold text-[#0F294A] group-hover:text-[#C59B27] transition-colors line-clamp-2 leading-snug mb-2 ${
                                    isTelugu ? 'font-telugu' : 'font-serif'
                                  }`}
                                >
                                  {itemTitle}
                                </h3>

                                <p
                                  className={`text-slate-600 text-xs line-clamp-3 leading-relaxed ${
                                    isTelugu ? 'font-telugu' : ''
                                  }`}
                                >
                                  {itemDesc}
                                </p>
                              </div>
                            </div>

                            {/* Card Footer */}
                            <div className="px-5 pb-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                              <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                {((item.likesCount > 0) || (item.likedBy && item.likedBy.length > 0)) && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-500">
                                    <Heart className="w-3 h-3 fill-rose-500 text-rose-500" />
                                    <span>{item.likesCount || item.likedBy?.length}</span>
                                  </span>
                                )}
                                {item.videoUrl && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-700 text-[10px]">
                                    <Play className="w-2.5 h-2.5" />
                                  </span>
                                )}
                                {item.audioUrl && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-700 text-[10px]">
                                    <Music className="w-2.5 h-2.5" />
                                  </span>
                                )}
                                {item.fileUrl && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-semibold text-[10px]">
                                    <FileText className="w-2.5 h-2.5" />
                                    <span>PDF</span>
                                  </span>
                                )}
                              </div>

                              <span className="text-[11px] font-bold text-[#C59B27] group-hover:underline flex items-center gap-1">
                                <span>Read Page</span>
                                <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                              </span>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  ) : currentMode === 'list' ? (
                    /* LIST VIEW */
                    <div className="space-y-4">
                      {subPageContents.slice(0, 4).map((item) => {
                        const itemTitle = getText(item, 'title');
                        const itemDesc = getDesc(item).replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
                        return (
                          <article
                            key={item.id}
                            onClick={() => navigate(`/Home/${categorySlug}/${subPage.pageSlug}/${item.id}`)}
                            className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-lg transition p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-4 group cursor-pointer hover:border-amber-400"
                          >
                            {item.imageUrl && (
                              <div className="w-full sm:w-44 sm:h-28 aspect-video sm:aspect-auto rounded-xl overflow-hidden shrink-0 bg-slate-100">
                                <img
                                  src={item.imageUrl}
                                  alt={itemTitle}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                />
                              </div>
                            )}
                            <div className="flex-1 min-w-0 space-y-1.5">
                              <div className="flex items-center gap-3 text-xs text-slate-400">
                                <span className="font-bold text-[#C59B27] uppercase text-[10px]">
                                  {subTitle}
                                </span>
                                {item.createdAt && (
                                  <span className="flex items-center gap-1 text-[11px]">
                                    <Calendar className="w-3 h-3 text-[#C59B27]" />
                                    <span>{item.createdAt?.toDate ? item.createdAt.toDate().toLocaleDateString() : 'Recent'}</span>
                                  </span>
                                )}
                              </div>
                              <h3 className="text-base font-bold text-[#0F294A] group-hover:text-[#C59B27] transition-colors truncate">
                                {itemTitle}
                              </h3>
                              <p className="text-slate-600 text-xs line-clamp-2">
                                {itemDesc}
                              </p>
                            </div>
                            <span className="text-xs font-bold text-[#C59B27] group-hover:underline flex items-center gap-1">
                              <span>Read</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </span>
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    /* COMPACT VIEW */
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden bg-white">
                      {subPageContents.slice(0, 6).map((item) => (
                        <div
                          key={item.id}
                          onClick={() => navigate(`/Home/${categorySlug}/${subPage.pageSlug}/${item.id}`)}
                          className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-slate-50 transition cursor-pointer group"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-sm">📄</span>
                            <span className="text-xs font-bold text-[#0F294A] group-hover:text-amber-600 truncate">
                              {getText(item, 'title')}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400 shrink-0">
                            {item.createdAt?.toDate ? item.createdAt.toDate().toLocaleDateString() : 'Recent'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        ) : contents.length > 0 ? (
          /* Cards Grid: clicking any card opens the article in-page */
          <div className="space-y-4">
            {/* Calendar & Schedule Tracking Hub - Admin Only */}
            {isAdmin && isCalendarPage && (
              <div className="space-y-3">
                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => setShowAdminCalendar(!showAdminCalendar)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer border ${
                      showAdminCalendar
                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                        : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200 shadow-2xs'
                    }`}
                    title="Toggle Admin Calendar & Tracking"
                  >
                    <CalendarDays className="w-3.5 h-3.5 text-[#C59B27]" />
                    <span>{showAdminCalendar ? 'Hide Admin Calendar' : 'Admin: Show Calendar & Schedule Tracker'}</span>
                  </button>
                </div>

                {showAdminCalendar && (
                  <CalendarScheduleHub
                    pageSlug={pageSlug}
                    pageTitle={pageTitle}
                    contents={contents}
                    selectedDate={selectedCalendarDate}
                    onSelectDate={setSelectedCalendarDate}
                    dateRangePreset={calendarDateRange}
                    onChangeDatePreset={setCalendarDateRange}
                    selectedEventType={calendarEventType}
                    onChangeEventType={setCalendarEventType}
                    onOpenAddSchedule={(dStr) => handleOpenAddForm(dStr)}
                    onOpenArticle={(item) => navigate(`/Home/${categorySlug || 'worship'}/${pageSlug || 'sermons'}/${item.id}`)}
                    isAdmin={isAdmin}
                    isTelugu={isTelugu}
                    viewMode={viewMode}
                    onToggleViewMode={setViewMode}
                  />
                )}
              </div>
            )}

            {/* Notion-Style Organization Controls: Search, Add Content, Sort, and 5 Views */}
            <div className="border-b border-slate-200 pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                {/* Search Bar + Add Content */}
                <div className="flex items-center gap-2.5 flex-1 max-w-lg">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder={isTelugu ? 'పేజీలో వెతకండి...' : `Search in ${pageTitle}...`}
                      className="w-full pl-8 pr-7 py-1.5 rounded-xl border border-slate-200 text-xs bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C59B27]/40 transition"
                    />
                    {searchTerm && (
                      <button
                        type="button"
                        onClick={() => setSearchTerm('')}
                        className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={handleOpenAddForm}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#F4B942] hover:bg-[#e0a42e] text-[#071B3B] text-xs font-bold uppercase tracking-wider transition shadow-sm cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[3]" />
                      <span>+ Add Content</span>
                    </button>
                  )}
                </div>

                {/* Sort & View Switcher */}
                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-700 bg-white focus:outline-none font-semibold cursor-pointer shadow-2xs"
                  >
                    <option value="newest">Newest First</option>
                    <option value="oldest">Oldest First</option>
                    <option value="eventDate">Schedule Date (Earliest First)</option>
                    <option value="title">Alphabetical (A - Z)</option>
                  </select>

                  {/* Views: Calendar (Admin only), Grid, List, Table, Compact */}
                  <div className="flex items-center gap-0.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setViewMode('calendar')}
                        className={`p-1.5 rounded-lg transition cursor-pointer flex items-center gap-1 ${
                          viewMode === 'calendar'
                            ? 'bg-white text-[#071B3B] shadow-xs font-bold'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                        title="Calendar & Timeline View (Admin)"
                      >
                        <CalendarDays className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setViewMode('grid')}
                      className={`p-1.5 rounded-lg transition cursor-pointer ${
                        viewMode === 'grid'
                          ? 'bg-white text-[#071B3B] shadow-xs font-bold'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                      title="Grid / Gallery View"
                    >
                      <LayoutGrid className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('list')}
                      className={`p-1.5 rounded-lg transition cursor-pointer ${
                        viewMode === 'list'
                          ? 'bg-white text-[#071B3B] shadow-xs font-bold'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                      title="List View"
                    >
                      <List className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('table')}
                      className={`p-1.5 rounded-lg transition cursor-pointer ${
                        viewMode === 'table'
                          ? 'bg-white text-[#071B3B] shadow-xs font-bold'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                      title="Database Table View"
                    >
                      <Table className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('compact')}
                      className={`p-1.5 rounded-lg transition cursor-pointer ${
                        viewMode === 'compact'
                          ? 'bg-white text-[#071B3B] shadow-xs font-bold'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                      title="Compact View"
                    >
                      <AlignJustify className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* GRID VIEW */}
            {viewMode === 'grid' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-4 gap-6">
                {displayContents.map((item) => {
                  const itemTitle = getText(item, 'title');
                  const itemDesc = getDesc(item);

                  return (
                    <article
                      key={item.id}
                      onClick={() => navigate(`/Home/${categorySlug || 'worship'}/${pageSlug || 'sermons'}/${item.id}`)}
                      className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col justify-between group cursor-pointer hover:-translate-y-1 hover:border-[#C59B27]/60"
                    >
                      <div>
                        {item.imageUrl && (
                          <div className="aspect-video w-full overflow-hidden bg-slate-100">
                            <img
                              src={item.imageUrl}
                              alt={itemTitle}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          </div>
                        )}

                        <div className="p-6">
                          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-[#C59B27] uppercase tracking-wider text-[10px]">
                                {pageTitle}
                              </span>
                              {item.pageSlug && item.pageSlug !== pageSlug && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-900 bg-amber-100/80 px-2 py-0.5 rounded-md">
                                  <Folder className="w-2.5 h-2.5 text-amber-700" />
                                  <span>{formatSlugToTitle(item.pageSlug)}</span>
                                </span>
                              )}
                              {item.isPinned && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-100 text-[#071B3B] font-extrabold text-[10px]">
                                  📌 Pinned
                                </span>
                              )}
                            </div>
                            {item.createdAt && (
                              <span className="flex items-center gap-1 text-[11px]">
                                <Calendar className="w-3 h-3" />
                                <span>
                                  {item.createdAt?.toDate
                                    ? item.createdAt.toDate().toLocaleDateString()
                                    : 'Recent'}
                                </span>
                              </span>
                            )}
                          </div>

                          <h3
                            className={`text-lg font-bold text-[#0F294A] group-hover:text-[#C59B27] transition-colors leading-snug mb-2 flex items-center gap-1.5 ${
                              isTelugu ? 'font-telugu' : 'font-serif'
                            }`}
                          >
                            {item.icon && <span className="text-xl select-none shrink-0">{item.icon}</span>}
                            <span>{itemTitle}</span>
                          </h3>

                          <p
                            className={`text-slate-600 text-xs sm:text-sm leading-relaxed line-clamp-3 ${
                              isTelugu ? 'font-telugu' : ''
                            }`}
                          >
                            {itemDesc.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim()}
                          </p>
                        </div>
                      </div>

                      {/* Actions / Attachments / Audio / Edit */}
                      <div className="px-6 pb-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          {((item.likesCount > 0) || (item.likedBy && item.likedBy.length > 0)) && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-500">
                              <Heart className="w-3 h-3 fill-rose-500 text-rose-500" />
                              <span>{item.likesCount || item.likedBy?.length}</span>
                            </span>
                          )}
                          {item.videoUrl && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 font-semibold text-[10px]">
                              <Play className="w-2.5 h-2.5 fill-current" />
                              <span>Video</span>
                            </span>
                          )}
                          {item.audioUrl && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 font-semibold text-[10px]">
                              <Music className="w-2.5 h-2.5" />
                              <span>Audio</span>
                            </span>
                          )}
                          {item.fileUrl && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-semibold text-[10px]">
                              <FileText className="w-2.5 h-2.5" />
                              <span>PDF</span>
                            </span>
                          )}
                          {item.downloadUrl && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-semibold text-[10px]">
                              <Download className="w-2.5 h-2.5" />
                              <span>Download</span>
                            </span>
                          )}
                          {(item.websiteUrl || item.embedUrl) && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-semibold text-[10px]">
                              <Globe className="w-2.5 h-2.5" />
                              <span>Website</span>
                            </span>
                          )}
                        </div>

                        {isAdmin && (
                          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={(e) => handleTogglePin(item.id, item.isPinned, e)}
                              className={`p-1.5 rounded-lg transition cursor-pointer ${
                                item.isPinned ? 'text-[#C59B27] bg-amber-50' : 'text-slate-400 hover:text-slate-700'
                              }`}
                              title={item.isPinned ? 'Unpin' : 'Pin to top'}
                            >
                              <Pin className={`w-3.5 h-3.5 ${item.isPinned ? 'fill-current' : ''}`} />
                            </button>
                            <button
                              onClick={(e) => handleOpenEditForm(item, e)}
                              className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition cursor-pointer"
                              title="Edit this item"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={(e) => handleDeleteContent(item.id, e)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                              title="Delete this item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* LIST VIEW */}
            {/* HERO FEATURED STORY */}
            {viewMode === 'list' && displayContents.length > 0 && !searchTerm && filterType === 'all' && (
              <div
                onClick={() => navigate(`/Home/${categorySlug || 'worship'}/${pageSlug || 'sermons'}/${displayContents[0].id}`)}
                className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden shadow-xs hover:shadow-lg transition cursor-pointer grid grid-cols-1 md:grid-cols-2 gap-6 p-4 sm:p-6 group mb-6"
              >
                <div className="aspect-video w-full rounded-xl overflow-hidden bg-slate-100">
                  <img
                    src={displayContents[0].imageUrl || "https://images.unsplash.com/photo-1504052434569-70ad5836ab65?w=1200&q=80"}
                    alt={getText(displayContents[0], 'title')}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="flex flex-col justify-between py-2 space-y-3">
                  <div className="space-y-2">
                    {displayContents[0].isPinned && (
                      <span className="text-xs font-bold text-[#C59B27] uppercase tracking-wider inline-flex items-center gap-1">
                        📌 Pinned Message
                      </span>
                    )}
                    <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold font-serif text-[#071B3B] group-hover:text-amber-600 transition-colors leading-snug">
                      {getText(displayContents[0], 'title')}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 line-clamp-3 leading-relaxed">
                      {getDesc(displayContents[0]).replace(/<[^>]*>/g, '')}
                    </p>
                  </div>
                  <div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-900 group-hover:text-amber-600 group-hover:underline">
                      <span>Read more</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* WATV EDITORIAL LIST VIEW (Matching Image 1) */}
            {viewMode === 'list' && (
              <div className="divide-y divide-slate-200 bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
                {displayContents.map((item, idx) => {
                  const itemTitle = getText(item, 'title');
                  const itemDesc = getDesc(item).replace(/<[^>]*>/g, '');

                  return (
                    <article
                      key={item.id}
                      onClick={() => navigate(`/Home/${categorySlug || 'worship'}/${pageSlug || 'sermons'}/${item.id}`)}
                      className="p-5 sm:p-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-5 hover:bg-slate-50/80 transition cursor-pointer group"
                    >
                      {/* Left Thumbnail (Image 1) */}
                      <div className="w-full sm:w-56 md:w-64 aspect-video sm:aspect-[16/10] rounded-xl overflow-hidden bg-slate-100 shrink-0 border border-slate-100">
                        <img
                          src={item.imageUrl || "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=600&q=80"}
                          alt={itemTitle}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>

                      {/* Right Text (Image 1) */}
                      <div className="flex-1 min-w-0 space-y-2 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            {item.pageSlug && item.pageSlug !== pageSlug && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-900 bg-amber-100/80 px-2 py-0.5 rounded-md">
                                <Folder className="w-2.5 h-2.5 text-amber-700" />
                                <span>{formatSlugToTitle(item.pageSlug)}</span>
                              </span>
                            )}
                            {item.isPinned && (
                              <span className="px-2 py-0.5 rounded-md bg-amber-100 text-[#071B3B] font-extrabold text-[10px]">
                                📌 Pinned
                              </span>
                            )}
                            <span className="text-[11px] font-semibold text-slate-400">
                              {item.createdAt?.toDate ? item.createdAt.toDate().toLocaleDateString() : 'Recent'}
                            </span>
                          </div>

                          <h3 className="text-base sm:text-xl font-bold font-serif text-[#071B3B] group-hover:text-amber-600 transition-colors leading-snug">
                            {itemTitle}
                          </h3>
                          <p className="text-xs sm:text-sm text-slate-600 line-clamp-2 leading-relaxed mt-1">
                            {itemDesc}
                          </p>
                        </div>

                        {/* Badges & Actions */}
                        <div className="flex items-center justify-between pt-2 text-xs">
                          <div className="flex items-center gap-2 text-[11px]">
                            {item.videoUrl && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 font-bold">
                                <Play className="w-2.5 h-2.5" /> Video
                              </span>
                            )}
                            {item.audioUrl && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 font-bold">
                                <Music className="w-2.5 h-2.5" /> Audio
                              </span>
                            )}
                            {item.fileUrl && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-bold">
                                <FileText className="w-2.5 h-2.5" /> PDF
                              </span>
                            )}
                            {(item.websiteUrl || item.embedUrl) && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-bold">
                                <Globe className="w-2.5 h-2.5" /> Link
                              </span>
                            )}
                          </div>

                          {isAdmin && (
                            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                onClick={(e) => handleTogglePin(item.id, item.isPinned, e)}
                                className="p-1 text-slate-400 hover:text-amber-600 rounded"
                                title="Pin"
                              >
                                <Pin className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handleOpenEditForm(item, e)}
                                className="p-1 text-slate-400 hover:text-amber-600 rounded"
                                title="Edit"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handleDeleteContent(item.id, e)}
                                className="p-1 text-slate-400 hover:text-rose-600 rounded"
                                title="Delete"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* NOTION DATABASE TABLE VIEW */}
            {viewMode === 'table' && (
              <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-xs">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px] select-none">
                      <th className="py-3 px-3 w-10 text-center">Pin</th>
                      <th className="py-3 px-4 min-w-[260px]">Title & Note</th>
                      <th className="py-3 px-3 w-44">Media / Embed</th>
                      <th className="py-3 px-3 w-36">Page</th>
                      <th className="py-3 px-3 w-28">Created</th>
                      {isAdmin && <th className="py-3 px-4 w-24 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {displayContents.map((item) => {
                      const itemTitle = getText(item, 'title');
                      const itemDesc = getDesc(item);

                      return (
                        <tr
                          key={item.id}
                          onClick={() => navigate(`/Home/${categorySlug || 'worship'}/${pageSlug || 'sermons'}/${item.id}`)}
                          className="hover:bg-amber-50/30 transition cursor-pointer group"
                        >
                          {/* Pin Toggle */}
                          <td className="py-3 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                            {isAdmin ? (
                              <button
                                type="button"
                                onClick={(e) => handleTogglePin(item.id, item.isPinned, e)}
                                className={`p-1 rounded-md transition cursor-pointer ${
                                  item.isPinned
                                    ? 'text-[#C59B27] bg-amber-50'
                                    : 'text-slate-300 hover:text-slate-600'
                                }`}
                                title={item.isPinned ? 'Unpin from top' : 'Pin to top'}
                              >
                                <Pin className={`w-3.5 h-3.5 ${item.isPinned ? 'fill-current' : ''}`} />
                              </button>
                            ) : item.isPinned ? (
                              <span className="text-[#C59B27]" title="Pinned">📌</span>
                            ) : (
                              <span className="text-slate-200">•</span>
                            )}
                          </td>

                          {/* Title with icon & subtitle */}
                          <td className="py-3 px-4 min-w-[260px]">
                            <div className="flex items-center gap-2">
                              <span className="text-base select-none shrink-0">{item.icon || '📖'}</span>
                              <div className="min-w-0">
                                <h4 className="font-bold text-slate-900 group-hover:text-amber-600 transition-colors truncate">
                                  {itemTitle}
                                </h4>
                                {itemDesc && (
                                  <p className="text-[11px] text-slate-400 line-clamp-1">
                                    {itemDesc.replace(/<[^>]*>/g, '')}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* Media Pills */}
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-1 flex-wrap">
                              {item.videoUrl && (
                                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 text-[10px] font-bold">
                                  <Play className="w-2.5 h-2.5" /> Video
                                </span>
                              )}
                              {item.audioUrl && (
                                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 text-[10px] font-bold">
                                  <Music className="w-2.5 h-2.5" /> Audio
                                </span>
                              )}
                              {item.fileUrl && (
                                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10px] font-bold">
                                  <FileText className="w-2.5 h-2.5" /> PDF
                                </span>
                              )}
                              {(item.websiteUrl || item.embedUrl) && (
                                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                                  <Globe className="w-2.5 h-2.5" /> Link
                                </span>
                              )}
                              {!item.videoUrl && !item.audioUrl && !item.fileUrl && !item.websiteUrl && !item.embedUrl && (
                                <span className="text-slate-300 text-[11px]">—</span>
                              )}
                            </div>
                          </td>

                          {/* Page */}
                          <td className="py-3 px-3">
                            <span className="inline-block px-2 py-0.5 rounded-full bg-slate-100 text-[#071B3B] font-semibold text-[10px] truncate max-w-[120px]">
                              {item.pageSlug || pageSlug}
                            </span>
                          </td>

                          {/* Date */}
                          <td className="py-3 px-3 text-slate-500 text-[11px] whitespace-nowrap">
                            {item.createdAt?.toDate
                              ? item.createdAt.toDate().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
                              : 'Recent'}
                          </td>

                          {/* Admin Actions */}
                          {isAdmin && (
                            <td className="py-3 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={(e) => handleOpenEditForm(item, e)}
                                  className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition"
                                  title="Edit"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => handleDeleteContent(item.id, e)}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                                  title="Delete"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* COMPACT VIEW */}
            {viewMode === 'compact' && (
              <div className="space-y-1.5">
                {displayContents.map((item) => {
                  const itemTitle = getText(item, 'title');
                  const itemDesc = getDesc(item);

                  return (
                    <div
                      key={item.id}
                      onClick={() => navigate(`/Home/${categorySlug || 'worship'}/${pageSlug || 'sermons'}/${item.id}`)}
                      className="flex items-center justify-between px-4 py-3 bg-white rounded-xl border border-slate-200 hover:border-amber-400 hover:bg-amber-50/20 transition group cursor-pointer gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-8 h-8 rounded-lg bg-amber-100/60 text-[#C59B27] flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="text-xs sm:text-sm font-bold text-slate-800 group-hover:text-[#071B3B] truncate">
                            {itemTitle}
                          </h4>
                          {(item.eventDate || item.eventTime) && (
                            <span className="text-[11px] font-semibold text-amber-700 block truncate">
                              📅 {formatReadableDate(item.eventDate, isTelugu)} {item.eventTime ? `• ${item.eventTime}` : ''}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 text-xs">
                        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <a
                            href={getGoogleCalendarUrl(item)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1 text-slate-400 hover:text-indigo-600 rounded transition"
                            title="Add to Google Calendar"
                          >
                            <CalendarPlus className="w-3.5 h-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={(e) => downloadICSFile(item, e)}
                            className="p-1 text-slate-400 hover:text-amber-600 rounded transition cursor-pointer"
                            title="Download .ICS file"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {((item.likesCount > 0) || (item.likedBy && item.likedBy.length > 0)) && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-500">
                            <Heart className="w-3 h-3 fill-rose-500 text-rose-500" />
                            <span>{item.likesCount || item.likedBy?.length}</span>
                          </span>
                        )}
                        {item.createdAt && (
                          <span className="text-[11px] text-slate-400 hidden sm:inline">
                            {item.createdAt?.toDate ? item.createdAt.toDate().toLocaleDateString() : 'Recent'}
                          </span>
                        )}
                        {isAdmin && (
                          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={(e) => handleOpenEditForm(item, e)}
                              className="p-1 text-slate-400 hover:text-amber-600 rounded"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={(e) => handleDeleteContent(item.id, e)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* CALENDAR & TIMELINE AGENDA VIEW (ADMIN ONLY) */}
            {isAdmin && viewMode === 'calendar' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <CalendarCheck className="w-5 h-5 text-[#C59B27]" />
                    <h3 className="text-base sm:text-lg font-black text-[#071B3B]">
                      {selectedCalendarDate
                        ? `Schedules for ${formatReadableDate(selectedCalendarDate, isTelugu)}`
                        : 'Upcoming Schedule Timeline'}
                    </h3>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {displayContents.length} {displayContents.length === 1 ? 'item' : 'items'}
                    </span>
                  </div>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleOpenAddForm(selectedCalendarDate)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#071B3B] hover:bg-[#0F294A] text-[#F4B942] text-xs font-bold transition shadow-xs cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+ Add Schedule</span>
                    </button>
                  )}
                </div>

                {displayContents.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-dashed border-slate-200 p-12 text-center space-y-3">
                    <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 mx-auto flex items-center justify-center">
                      <CalendarDays className="w-7 h-7" />
                    </div>
                    <h4 className="text-base font-bold text-slate-800">
                      {selectedCalendarDate ? 'No schedules found on this date' : 'No upcoming schedules available'}
                    </h4>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                      {selectedCalendarDate
                        ? `There are no scheduled worship services or events recorded for ${formatReadableDate(selectedCalendarDate, isTelugu)}.`
                        : 'Use the calendar controls above to explore dates or schedule a new service.'}
                    </p>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleOpenAddForm(selectedCalendarDate)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F4B942] hover:bg-[#e0a42e] text-[#071B3B] text-xs font-black uppercase tracking-wider transition shadow-sm cursor-pointer"
                      >
                        <Plus className="w-4 h-4 stroke-[3]" />
                        <span>Schedule on this Date</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {displayContents.map((item) => {
                      const itemTitle = getText(item, 'title');
                      const itemDesc = getDesc(item).replace(/<[^>]*>/g, '');
                      const itemDateStr = getItemDateStr(item);

                      return (
                        <div
                          key={item.id}
                          onClick={() => navigate(`/Home/${categorySlug || 'worship'}/${pageSlug || 'sermons'}/${item.id}`)}
                          className="bg-white rounded-3xl border border-slate-200/90 p-5 shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col justify-between group cursor-pointer hover:-translate-y-1 hover:border-[#C59B27]/60"
                        >
                          <div className="space-y-3">
                            {/* Card Top Pill: Date, Time & Event Type */}
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              {item.eventType && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200/80 text-[10px] font-black uppercase tracking-wider">
                                  <span>📌 {item.eventType}</span>
                                </span>
                              )}
                              {item.isPinned && (
                                <span className="px-2 py-0.5 rounded-md bg-amber-100 text-[#071B3B] font-extrabold text-[10px]">
                                  📌 Pinned
                                </span>
                              )}
                            </div>

                            {/* Schedule Date & Time Highlighting */}
                            <div className="p-3 rounded-2xl bg-amber-50/70 border border-[#C59B27]/30 flex items-center justify-between gap-2">
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-1.5 text-xs font-black text-[#071B3B]">
                                  <Calendar className="w-3.5 h-3.5 text-[#C59B27]" />
                                  <span>{formatReadableDate(itemDateStr, isTelugu) || 'Schedule Date'}</span>
                                </div>
                                {item.eventTime && (
                                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
                                    <Clock className="w-3 h-3 text-[#C59B27]" />
                                    <span>{item.eventTime}</span>
                                  </div>
                                )}
                              </div>
                              {item.recurrence && item.recurrence !== 'none' && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-white border border-amber-200 text-amber-900 shrink-0">
                                  Repeat: {getRecurrenceDisplay(item.recurrence)}
                                </span>
                              )}
                            </div>

                            {/* Venue / Location */}
                            {item.eventLocation && (
                              <div className="flex items-center gap-1.5 text-xs text-slate-600 font-semibold">
                                <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                                <span className="truncate">{item.eventLocation}</span>
                              </div>
                            )}

                            {/* Title & Description */}
                            <h4 className="text-base sm:text-lg font-bold text-[#071B3B] group-hover:text-[#C59B27] transition-colors leading-snug line-clamp-2">
                              {item.icon && <span className="mr-1.5 select-none">{item.icon}</span>}
                              <span>{itemTitle}</span>
                            </h4>

                            <p className="text-xs text-slate-500 line-clamp-3 leading-relaxed">
                              {itemDesc}
                            </p>
                          </div>

                          {/* Action Footer: Calendar Export & Copy */}
                          <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs">
                            <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                              <a
                                href={getGoogleCalendarUrl(item)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 text-[11px] font-bold transition border border-slate-200/80"
                                title="Add to Google Calendar"
                              >
                                <CalendarPlus className="w-3 h-3 text-[#C59B27]" />
                                <span>Google</span>
                              </a>
                              <button
                                type="button"
                                onClick={(e) => downloadICSFile(item, e)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-amber-50 hover:text-amber-800 text-slate-700 text-[11px] font-bold transition border border-slate-200/80 cursor-pointer"
                                title="Download .ICS file"
                              >
                                <Download className="w-3 h-3 text-[#C59B27]" />
                                <span>.ICS</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handleCopySchedule(item, e)}
                                className="p-1 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer"
                                title="Copy Schedule"
                              >
                                {copiedScheduleId === item.id ? (
                                  <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>

                            {isAdmin && (
                              <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  onClick={(e) => handleOpenEditForm(item, e)}
                                  className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition cursor-pointer"
                                  title="Edit schedule"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => handleDeleteContent(item.id, e)}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                                  title="Delete schedule"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          /* Notion Empty State (Snippet 1) with Calendar integration */
          <div className="space-y-6">
            {isAdmin && isCalendarPage && showAdminCalendar && (
              <CalendarScheduleHub
                pageSlug={pageSlug}
                pageTitle={pageTitle}
                contents={[]}
                selectedDate={selectedCalendarDate}
                onSelectDate={setSelectedCalendarDate}
                dateRangePreset={calendarDateRange}
                onChangeDatePreset={setCalendarDateRange}
                selectedEventType={calendarEventType}
                onChangeEventType={setCalendarEventType}
                onOpenAddSchedule={(dStr) => handleOpenAddForm(dStr)}
                onOpenArticle={() => {}}
                isAdmin={isAdmin}
                isTelugu={isTelugu}
                viewMode={viewMode}
                onToggleViewMode={setViewMode}
              />
            )}
            <NotionEmpty pageTitle={pageTitle} onCreate={isAdmin ? handleOpenAddForm : null} />
          </div>
        )}

        {/* Add Subpage Modal */}
        <AddSubpageModal
          isOpen={isAddSubpageModalOpen}
          onClose={() => setIsAddSubpageModalOpen(false)}
          categorySlug={categorySlug}
          categoryTitle={categoryTitle}
          parentPageSlug={pageSlug}
          parentPageTitle={pageTitle}
          onSuccess={(created) => {
            navigate(`/Home/${categorySlug}/${created.pageSlug}`);
          }}
        />
      </main>
    </div>
  );
}
