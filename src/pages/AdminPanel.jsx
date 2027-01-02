import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth, isAdminAccount } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { DEFAULT_PORTAL_STRUCTURE, mergePortalStructure } from '../config/portalStructure';
import { ECOSYSTEM_APPS } from '../config/ecosystemApps';
import { usePortal, applyOrdering } from '../context/PortalContext';
import PortalIcon from '../components/PortalIcon';
import AdminDownloadPolicyCard from '../components/AdminDownloadPolicyCard';
import RichTextEditor from '../components/RichTextEditor';
import PhotoGalleryManager from '../components/PhotoGalleryManager';
import PendingApprovalsModal from '../components/PendingApprovalsModal';
import AdminNotificationCentre from '../components/AdminNotificationCentre';
import {
  collection,
  getDocs,
  addDoc,
  deleteDoc,
  doc,
  updateDoc,
  setDoc,
  query,
  orderBy,
  serverTimestamp,
  onSnapshot,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import {
  ShieldCheck,
  Megaphone,
  Video,
  FileText,
  Users,
  Plus,
  Trash2,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertCircle,
  Lock,
  UserCheck,
  FolderTree,
  ExternalLink,
  Eye,
  Pencil,
  X,
  Clock,
  UserX,
  Image as ImageIcon,
  Check,
  KeyRound,
  Globe,
  Sliders,
  ChevronDown,
  ChevronRight,
  Sparkles,
  Layers,
  Paperclip,
  LayoutGrid,
  List,
  Table,
  Filter,
  Folder,
  GripVertical,
  Bell,
} from 'lucide-react';

import { cleanObjectReplacementChars } from '../utils/fontManager';
import {
  SNI_DRIVE_OWNER_EMAIL,
  SNI_DRIVE_ROOT_FOLDER,
  SNI_DRIVE_APPS_SCRIPT_CODE,
  subscribeSniDriveConfig,
  saveSniDriveConfig,
} from '../utils/googleDriveUpload';

const OFFICIAL_ROLES = [
  { id: 'MEM', name: 'Member (MEM) — Default', nameEn: 'Member (MEM)' },
  { id: 'EVA', name: 'Evangelist (EVA)', nameEn: 'Evangelist (EVA)' },
  { id: 'CW', name: 'Co-Worker (CW)', nameEn: 'Co-Worker (CW)' },
  { id: 'UL', name: 'Unit Leader (UL)', nameEn: 'Unit Leader (UL)' },
  { id: 'GL', name: 'Group Leader (GL)', nameEn: 'Group Leader (GL)' },
  { id: 'PTS', name: 'Pre-Theological Student (PTS)', nameEn: 'Pre-Theological Student (PTS)' },
  { id: 'TS', name: 'Theological Student (TS)', nameEn: 'Theological Student (TS)' },
  { id: 'PBCL', name: 'Pre-Branch Church Leader (PBCL)', nameEn: 'Pre-Branch Church Leader (PBCL)' },
  { id: 'DEA', name: 'Deacon / Deaconess (DEA)', nameEn: 'Deacon / Deaconess (DEA)' },
  { id: '(D) OS', name: 'Deputy Overseer ((D) OS)', nameEn: 'Deputy Overseer ((D) OS)' },
  { id: 'OS', name: 'Overseer (OS)', nameEn: 'Overseer (OS)' },
  { id: 'ADMIN', name: 'Administrator (ADMIN)', nameEn: 'Administrator (ADMIN)' },
];

const FIREBASE_WEB_API_KEY = import.meta.env.VITE_FIREBASE_API_KEY || '';
const DEFAULT_ROLES = OFFICIAL_ROLES;
const RTDB_BASE = 'https://sni-org-in-default-rtdb.firebaseio.com';

export default function AdminPanel() {
  const { currentUser, userProfile } = useAuth();
  const { t, isTelugu } = useLanguage();
  const {
    portalStructure: orderedPortalStructure,
    pageOrders,
    subpageOrders,
    savePageOrder,
    saveSubpageOrder,
  } = usePortal();

  const [activeTab, setActiveTab] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      if (['users', 'pages', 'contents', 'photos', 'announcements', 'studio', 'roles'].includes(tabParam)) {
        return tabParam;
      }
      const savedTab = localStorage.getItem('sni_admin_active_tab');
      if (['users', 'pages', 'contents', 'photos', 'announcements', 'studio', 'roles'].includes(savedTab)) {
        return savedTab;
      }
    } catch {}
    return 'users';
  });

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    try {
      localStorage.setItem('sni_admin_active_tab', tabId);
      const url = new URL(window.location.href);
      url.searchParams.set('tab', tabId);
      window.history.replaceState(null, '', url.toString());
    } catch {}
  };
  const [statusMessage, setStatusMessage] = useState({ type: '', text: '' });
  const [loading, setLoading] = useState(false);

  // Google Drive Storage (admin11008@gmail.com -> SNI folder)
  const [driveConfig, setDriveConfig] = useState({
    targetEmail: SNI_DRIVE_OWNER_EMAIL,
    folderName: SNI_DRIVE_ROOT_FOLDER,
    folderId: '',
    appsScriptUrl: '',
  });
  const [isDriveModalOpen, setIsDriveModalOpen] = useState(false);
  const [driveScriptUrlInput, setDriveScriptUrlInput] = useState('');
  const [driveTesting, setDriveTesting] = useState(false);
  const [driveCopied, setDriveCopied] = useState(false);
  const [recentDriveUploads, setRecentDriveUploads] = useState([]);

  useEffect(() => {
    const unsub = subscribeSniDriveConfig((cfg) => {
      setDriveConfig(cfg);
      setDriveScriptUrlInput((prev) => prev || cfg.appsScriptUrl || '');
    });
    const unsubUploads = onSnapshot(
      query(collection(db, 'drive_uploads'), orderBy('createdAt', 'desc')),
      (snap) => {
        const items = [];
        snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
        setRecentDriveUploads(items.slice(0, 20));
      },
      () => {}
    );
    return () => {
      unsub();
      unsubUploads();
    };
  }, []);

  const handleSaveAndTestDrive = async (e) => {
    e?.preventDefault();
    const cleanUrl = (driveScriptUrlInput || '').trim();
    if (!cleanUrl) {
      await saveSniDriveConfig({ appsScriptUrl: '' });
      showFeedback('success', 'Google Drive Apps Script URL cleared.');
      return;
    }
    setDriveTesting(true);
    try {
      const res = await fetch(cleanUrl, { method: 'GET', redirect: 'follow' });
      const data = await res.json();
      if (!data?.ok) {
        throw new Error(data?.error || 'Endpoint did not verify SNI folder.');
      }
      await saveSniDriveConfig({
        appsScriptUrl: cleanUrl,
        folderId: data.folderId || driveConfig.folderId || '',
        folderName: data.folderName || SNI_DRIVE_ROOT_FOLDER,
        targetEmail: data.owner || SNI_DRIVE_OWNER_EMAIL,
      });
      showFeedback(
        'success',
        `Connected to ${SNI_DRIVE_OWNER_EMAIL} Drive -> "${SNI_DRIVE_ROOT_FOLDER}" folder!`
      );
    } catch (err) {
      await saveSniDriveConfig({ appsScriptUrl: cleanUrl });
      showFeedback(
        'error',
        `URL saved, but test check returned: ${err.message}. Make sure Apps Script is deployed as "Me (${SNI_DRIVE_OWNER_EMAIL})" & "Anyone".`
      );
    } finally {
      setDriveTesting(false);
    }
  };

  // 1. Users & Approvals State
  const [usersList, setUsersList] = useState([]);
  const [userSearchTerm, setUserSearchTerm] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('all'); // 'all', 'pending', 'approved'
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [userSortBy, setUserSortBy] = useState('newest'); // 'newest' | 'oldest' | 'name_asc' | 'name_desc' | 'role' | 'status'
  const location = useLocation();
  const [showPendingPopup, setShowPendingPopup] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('pending') === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      const params = new URLSearchParams(location.search);
      if (params.get('pending') === '1') {
        setShowPendingPopup(true);
      }
    } catch {
      // ignore
    }
  }, [location.search]);
  const [updatingUserId, setUpdatingUserId] = useState(null);

  // 2. Roles State
  const [rolesList, setRolesList] = useState(DEFAULT_ROLES);
  const [isAddRoleOpen, setIsAddRoleOpen] = useState(false);
  const [editingRoleId, setEditingRoleId] = useState(null);
  const [newRole, setNewRole] = useState({
    id: '',
    name: '',
    description: '',
    allowedCategories: ['home', 'worship', 'bible-truth'],
  });

  // 3. Pages State
  const [customPagesList, setCustomPagesList] = useState([]);
  const [newPage, setNewPage] = useState({
    categorySlug: 'home',
    customCategoryTitle: '',
    parentPageSlug: '',
    title: '',
    titleTe: '',
    pageSlug: '',
    desc: '',
    externalUrl: '',
    iconName: 'FileText',
    allowedRoleIds: null, // null = All Roles permitted by default
    allowedUserIds: [],
  });

  // Dynamic portal structure — use PortalContext's ordered structure (respects saved page/subpage order)
  // Fallback to mergePortalStructure if orderedPortalStructure is not yet loaded
  const fullPortalStructure = useMemo(() => {
    if (orderedPortalStructure && orderedPortalStructure.length > 0) {
      return orderedPortalStructure;
    }
    return mergePortalStructure(customPagesList);
  }, [orderedPortalStructure, customPagesList]);

  // Complete Portal Navigation Organization states
  const [pageSearchTerm, setPageSearchTerm] = useState('');
  const [pageCategoryFilter, setPageCategoryFilter] = useState('all');
  const [pageViewMode, setPageViewMode] = useState('grouped'); // 'grouped' | 'cards' | 'table'
  const [collapsedCategories, setCollapsedCategories] = useState({});
  const [collapsedFolderNodes, setCollapsedFolderNodes] = useState({});
  const [isAddSubPageModalOpen, setIsAddSubPageModalOpen] = useState(false);
  const [editingPageModal, setEditingPageModal] = useState(null); // page object or null
  const [pageEditForm, setPageEditForm] = useState({
    categorySlug: 'home',
    titleEn: '',
    titleTe: '',
    descEn: '',
    externalUrl: '',
    iconName: 'FileText',
    parentPageSlug: '',
    allowedRoleIds: null,
    allowedUserIds: [],
  });
  const [roleAccessTarget, setRoleAccessTarget] = useState(null);
  const [roleAccessTab, setRoleAccessTab] = useState('roles'); // 'roles' | 'users'
  const [roleAccessSearch, setRoleAccessSearch] = useState('');
  const [userAccessModal, setUserAccessModal] = useState(null); // { user, sharedItems: [], search: '', saving: false }

  // Drag and Drop Page Root organization states
  const [draggedPage, setDraggedPage] = useState(null);
  const [dragOverCategory, setDragOverCategory] = useState(null);
  const [dragOverPageSlug, setDragOverPageSlug] = useState(null);
  const [dragDropPosition, setDragDropPosition] = useState('inside'); // 'before' | 'inside' | 'after'

  const handleOpenAddSubPageModal = (catSlug = 'home', parentSlug = '') => {
    setNewPage({
      categorySlug: catSlug || 'home',
      customCategoryTitle: '',
      parentPageSlug: parentSlug || '',
      title: '',
      titleTe: '',
      pageSlug: '',
      desc: '',
      externalUrl: '',
      iconName: 'FileText',
      allowedRoleIds: null,
      allowedUserIds: [],
    });
    setIsAddSubPageModalOpen(true);
  };

  // Total pages count across all categories
  const totalPagesCount = useMemo(() => {
    return fullPortalStructure.reduce((acc, cat) => acc + (cat.pages?.length || 0), 0);
  }, [fullPortalStructure]);

  // Filtered categories and pages for the Complete Page Architecture View
  const filteredPortalCategories = useMemo(() => {
    const search = pageSearchTerm.trim().toLowerCase();

    return fullPortalStructure.map((cat) => {
      // Category filter check
      if (pageCategoryFilter !== 'all') {
        if (pageCategoryFilter === 'custom') {
          const hasCustom = cat.pages?.some((p) => p.isCustom);
          if (!hasCustom) return null;
        } else if (cat.categorySlug !== pageCategoryFilter) {
          return null;
        }
      }

      // Filter pages by search
      const matchingPages = (cat.pages || []).filter((p) => {
        if (pageCategoryFilter === 'custom' && !p.isCustom) return false;
        if (!search) return true;
        const matchTitle = (p.titleEn || p.title || '').toLowerCase().includes(search);
        const matchTitleTe = (p.titleTe || '').toLowerCase().includes(search);
        const matchSlug = (p.pageSlug || '').toLowerCase().includes(search);
        const matchCat = (cat.titleEn || cat.categorySlug || '').toLowerCase().includes(search);
        return matchTitle || matchTitleTe || matchSlug || matchCat;
      });

      if (matchingPages.length === 0 && search && !(cat.titleEn || '').toLowerCase().includes(search)) {
        return null;
      }

      return {
        ...cat,
        pages: matchingPages,
      };
    }).filter(Boolean);
  }, [fullPortalStructure, pageSearchTerm, pageCategoryFilter]);

  // Flattened list of all filtered pages for grid / table view
  const allFilteredPages = useMemo(() => {
    return filteredPortalCategories.flatMap((cat) =>
      cat.pages.map((p) => ({
        ...p,
        categorySlug: cat.categorySlug,
        categoryTitleEn: cat.titleEn,
        categoryTitleTe: cat.titleTe,
      }))
    );
  }, [filteredPortalCategories]);

  // Filtered Services & Portals for the All Portal Navigation Pages section
  const filteredPagesServices = useMemo(() => {
    if (pageCategoryFilter !== 'all' && pageCategoryFilter !== 'services_portals') {
      return [];
    }
    const search = pageSearchTerm.trim().toLowerCase();
    if (!search) return ECOSYSTEM_APPS;
    if ('services & portals'.includes(search) || 'portals'.includes(search) || 'services'.includes(search)) {
      return ECOSYSTEM_APPS;
    }
    return ECOSYSTEM_APPS.filter(
      (app) =>
        (app.name || '').toLowerCase().includes(search) ||
        (app.slug || '').toLowerCase().includes(search) ||
        (app.standaloneUrl || '').toLowerCase().includes(search)
    );
  }, [pageSearchTerm, pageCategoryFilter]);

  // Search & Accordion expansion state for role permissions modal
  const [rolePermSearch, setRolePermSearch] = useState('');
  const [roleExpandedCats, setRoleExpandedCats] = useState({});

  // 4. Articles & Contents State
  const [contentsList, setContentsList] = useState([]);
  const [contentCategoryFilter, setContentCategoryFilter] = useState('all');
  const [editingContent, setEditingContent] = useState(null);
  const [isContentFormOpen, setIsContentFormOpen] = useState(false);
  const [adminShowMedia, setAdminShowMedia] = useState(false);
  const [newContent, setNewContent] = useState({
    categorySlug: 'worship',
    pageSlug: 'sermons',
    targetPages: ['sermons'],
    title: '',
    desc: '',
    imageUrl: '',
    videoUrl: '',
    audioUrl: '',
    fileUrl: '',
    downloadUrl: '',
    websiteUrl: '',
  });

  // 5. Announcements State
  const [announcements, setAnnouncements] = useState([]);
  const [editingAnnouncementId, setEditingAnnouncementId] = useState(null);
  const [newAnnouncement, setNewAnnouncement] = useState({
    title: '',
    desc: '',
    imageUrl: '',
    date: new Date().toISOString().split('T')[0],
  });

  // Show transient feedback message
  const showFeedback = (type, text) => {
    setStatusMessage({ type, text });
    setTimeout(() => setStatusMessage({ type: '', text: '' }), 4000);
  };

  // Preserve exact Firebase Auth UID case while stripping illegal RTDB key characters
  const toRtdbKey = (id) => String(id || '').trim().replace(/[.#$[\]/]/g, '');

  // Fetch Users from both Firestore and Realtime Database (RTDB)
  const fetchUsers = useCallback(async () => {
    try {
      const userMap = new Map();

      // 1. Fetch from Firestore users
      try {
        const snap = await getDocs(collection(db, 'users'));
        snap.forEach((d) => {
          userMap.set(d.id, { id: d.id, ...d.data() });
        });
      } catch (e) {
        console.warn('Error fetching Firestore users:', e);
      }

      // 1b. Fetch from Firestore pending_registrations collection (SDK)
      try {
        const pSnap = await getDocs(collection(db, 'pending_registrations'));
        pSnap.forEach((d) => {
          const p = d.data() || {};
          const existing = userMap.get(d.id) || {};
          const isAdm = isAdminAccount({ id: d.id, email: p.email }, p);
          userMap.set(d.id, {
            ...existing,
            ...p,
            id: d.id,
            userId: p.userId || p.username || d.id,
            displayName: p.fullName || p.name || existing.displayName || d.id,
            phone: p.phone || existing.phone || p.contact || '',
            contact: p.contact || p.phone || existing.contact || '',
            email: p.email || existing.email || '',
            status: isAdm ? 'approved' : (existing.status === 'approved' ? 'approved' : 'pending'),
            phoneVerified: true,
            contactVerified: true,
            isVerified: true,
            fromPendingColl: true,
          });
        });
      } catch (e) {
        console.warn('Error fetching Firestore pending_registrations:', e);
      }

      // 1c. Fetch from Firestore pending_registrations collection (REST API fallback)
      try {
        const pRes = await fetch(`https://firestore.googleapis.com/v1/projects/sni-org-in/databases/(default)/documents/pending_registrations?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`);
        if (pRes.ok) {
          const pData = await pRes.json();
          if (pData.documents && Array.isArray(pData.documents)) {
            pData.documents.forEach((docItem) => {
              const docId = docItem.name.split('/').pop();
              if (!docId) return;
              const f = docItem.fields || {};
              const existing = userMap.get(docId) || {};
              const isAdm = isAdminAccount({ id: docId, email: f.email?.stringValue }, { role: f.role?.stringValue });
              const pStatus = f.status?.stringValue || 'pending';
              const phoneVal = f.phone?.stringValue || f.contact?.stringValue || existing.phone || '';
              const nameVal = f.fullName?.stringValue || f.name?.stringValue || existing.displayName || docId;
              userMap.set(docId, {
                ...existing,
                id: docId,
                userId: f.userId?.stringValue || docId,
                displayName: nameVal,
                phone: phoneVal,
                contact: f.contact?.stringValue || phoneVal,
                email: f.email?.stringValue || existing.email || '',
                password: f.password?.stringValue || f.plainPassword?.stringValue || existing.password || '',
                status: isAdm ? 'approved' : (existing.status === 'approved' ? 'approved' : pStatus),
                phoneVerified: true,
                contactVerified: true,
                isVerified: true,
                createdAt: f.createdAt?.stringValue || f.registeredAt?.stringValue || existing.createdAt || '',
                fromPendingColl: true,
              });
            });
          }
        }
      } catch (e) {
        console.warn('Error fetching REST pending_registrations:', e);
      }

      // 2. Fetch from Realtime Database (where auth.html registrations land)
      try {
        const res = await fetch(`${RTDB_BASE}/users.json`);
        if (res.ok) {
          const rtdbData = await res.json();
          if (rtdbData && typeof rtdbData === 'object') {
            Object.keys(rtdbData).forEach((key) => {
              const u = rtdbData[key];
              if (!u) return;
              // Skip incomplete/orphan RTDB fragments that lack any profile identity
              if (!u.email && !u.displayName && !u.fullName && !u.name && !u.userId && !u.uid) {
                return;
              }
              const lowKey = String(key).toLowerCase();
              const matchedCanonicalKey =
                Array.from(userMap.keys()).find((k) => String(k).toLowerCase() === lowKey) || key;
              const existing = userMap.get(matchedCanonicalKey) || {};
              const isAdm = isAdminAccount(
                { id: matchedCanonicalKey, email: u.email || existing.email },
                { role: u.role || existing.role }
              );
              const isVerified = isAdm ? true : (u.isVerified === true || u.phoneVerified === true || u.contactVerified === true || u.emailVerified === true);
              const userStatus = isAdm ? 'approved' : (u.status || existing.status || 'unverified');
              userMap.set(matchedCanonicalKey, {
                ...existing,
                ...u,
                id: matchedCanonicalKey,
                userId: u.userId || existing.userId || matchedCanonicalKey,
                displayName: existing.displayName || u.fullName || u.displayName || existing.fullName || matchedCanonicalKey,
                email: u.email || existing.email || (u.contact && u.contact.includes('@') ? u.contact : ''),
                phone: u.phone || existing.phone || (u.contact && !u.contact.includes('@') ? u.contact : ''),
                password: u.password || existing.password || '',
                role: existing.role || u.role || 'MEM',
                status: userStatus,
                contactVerified: isVerified,
                isVerified: isVerified,
                createdAt: u.joinedAt || existing.createdAt || existing.joinedAt || '',
                fromRtdb: true,
              });
            });
          }
        }
      } catch (e) {
        console.warn('Error fetching RTDB users:', e);
      }

      let items = Array.from(userMap.values());

      if (items.length === 0 && currentUser) {
        items.push({
          id: currentUser.uid,
          uid: currentUser.uid,
          email: currentUser.email,
          displayName: userProfile?.displayName || 'Admin',
          role: 'admin',
          status: 'approved',
          createdAt: new Date().toISOString(),
        });
      }
      setUsersList(items);
    } catch (err) {
      console.warn('Error fetching users:', err);
    }
  }, [currentUser, userProfile]);

  // Fetch Custom Roles & Merge with Official Roles
  const fetchRoles = useCallback(async () => {
    try {
      const snap = await getDocs(collection(db, 'roles'));
      // Clone official roles as starting baseline
      const items = OFFICIAL_ROLES.map((r) => ({ ...r, allowedCategories: ['*'] }));

      snap.forEach((d) => {
        const data = d.data();
        const docId = d.id;
        // Match case-insensitively with official roles
        const existingIdx = items.findIndex(
          (r) => r.id.toLowerCase() === docId.toLowerCase()
        );
        if (existingIdx >= 0) {
          items[existingIdx] = {
            ...items[existingIdx],
            ...data,
            id: items[existingIdx].id, // preserve canonical uppercase id like MEM
          };
        } else {
          // If custom role created by admin
          const customIdx = items.findIndex(
            (r) => r.id.toLowerCase() === docId.toLowerCase()
          );
          if (customIdx >= 0) {
            items[customIdx] = { ...items[customIdx], ...data };
          } else {
            items.push({ id: docId, ...data });
          }
        }
      });
      setRolesList(items);
    } catch (err) {
      console.warn('Error fetching roles:', err);
      setRolesList(OFFICIAL_ROLES);
    }
  }, []);

  // Fetch Custom Pages
  const fetchPages = useCallback(async () => {
    try {
      const snap = await getDocs(collection(db, 'portal_pages'));
      const items = [];
      snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
      setCustomPagesList(items);
    } catch (err) {
      console.warn('Error fetching portal_pages:', err);
    }
  }, []);

  // Fetch Page Contents
  const fetchContents = useCallback(async () => {
    try {
      const snap = await getDocs(collection(db, 'page_contents'));
      const items = [];
      snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
      setContentsList(items);
    } catch (err) {
      console.warn('Error fetching page_contents:', err);
    }
  }, []);

  // Fetch Announcements
  const fetchAnnouncements = useCallback(async () => {
    try {
      const q = query(collection(db, 'announcements'), orderBy('date', 'desc'));
      const snap = await getDocs(q);
      const items = [];
      snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
      setAnnouncements(items);
    } catch (err) {
      console.warn('Error fetching announcements:', err);
    }
  }, []);

  // Initial load + Real-time Firestore Listeners across ALL admin collections
  useEffect(() => {
    fetchUsers();

    const mergeRolesFromSnap = (snap) => {
      const items = OFFICIAL_ROLES.map((r) => ({ ...r, allowedCategories: ['*'] }));
      snap.forEach((d) => {
        const data = d.data();
        const docId = d.id;
        const existingIdx = items.findIndex((r) => r.id.toLowerCase() === docId.toLowerCase());
        if (existingIdx >= 0) {
          items[existingIdx] = { ...items[existingIdx], ...data, id: items[existingIdx].id };
        } else {
          items.push({ id: docId, ...data });
        }
      });
      setRolesList(items);
    };

    const unsubs = [
      onSnapshot(collection(db, 'users'), () => fetchUsers(), (err) => console.warn('users live listener error:', err)),
      onSnapshot(collection(db, 'pending_registrations'), () => fetchUsers(), (err) => console.warn('pending_registrations live listener error:', err)),
      onSnapshot(collection(db, 'roles'), mergeRolesFromSnap, (err) => console.warn('roles live listener error:', err)),
      onSnapshot(
        collection(db, 'portal_pages'),
        (snap) => {
          const items = [];
          snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
          setCustomPagesList(items);
        },
        (err) => console.warn('portal_pages live listener error:', err)
      ),
      onSnapshot(
        collection(db, 'page_contents'),
        (snap) => {
          const items = [];
          snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
          setContentsList(items);
        },
        (err) => console.warn('page_contents live listener error:', err)
      ),
      onSnapshot(
        query(collection(db, 'announcements'), orderBy('date', 'desc')),
        (snap) => {
          const items = [];
          snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
          setAnnouncements(items);
        },
        (err) => console.warn('announcements live listener error:', err)
      ),
    ];

    return () => {
      unsubs.forEach((u) => {
        try {
          u();
        } catch {
          // ignore
        }
      });
    };
  }, [fetchUsers]);

  // ----------------------------------------------------
  // USER APPROVAL & ROLE HANDLERS
  // ----------------------------------------------------
  const handleApproveUser = async (userId, targetRole = 'MEM') => {
    setUpdatingUserId(userId);
    try {
      const target = usersList.find(u => u.id === userId || u.userId === userId || u.username === userId);
      const cleanIds = new Set([userId, target?.id, target?.userId, target?.username].filter(Boolean));

      // 1. Update Firestore (SDK + REST Fallback)
      for (const id of cleanIds) {
        try {
          await setDoc(
            doc(db, 'users', id),
            {
              status: 'approved',
              role: targetRole,
              isVerified: true,
              contactVerified: true,
              approvedAt: serverTimestamp(),
              approvedBy: currentUser?.email || 'admin',
            },
            { merge: true }
          );
        } catch (sdkErr) {
          console.warn('Firestore SDK update error, attempting REST fallback:', sdkErr);
          try {
            await fetch(`https://firestore.googleapis.com/v1/projects/sni-org-in/databases/(default)/documents/users/${encodeURIComponent(id)}?updateMask.fieldPaths=status&updateMask.fieldPaths=role&updateMask.fieldPaths=isVerified&updateMask.fieldPaths=contactVerified&updateMask.fieldPaths=approvedAt&updateMask.fieldPaths=approvedBy&key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                fields: {
                  status: { stringValue: 'approved' },
                  role: { stringValue: targetRole },
                  isVerified: { booleanValue: true },
                  contactVerified: { booleanValue: true },
                  approvedAt: { stringValue: new Date().toISOString() },
                  approvedBy: { stringValue: currentUser?.email || 'admin' }
                }
              })
            });
          } catch (restErr) {
            console.warn('Firestore REST fallback error:', restErr);
          }
        }
      }

      // 2. Dual-sync to RTDB for all matching IDs (case-preserved)
      for (const id of cleanIds) {
        try {
          const cleanKey = toRtdbKey(id);
          if (cleanKey) {
            await fetch(`${RTDB_BASE}/users/${encodeURIComponent(cleanKey)}.json`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                status: 'approved',
                role: targetRole,
                isVerified: true,
                contactVerified: true,
                approvedAt: new Date().toISOString(),
                approvedBy: currentUser?.email || 'admin',
              }),
            });
          }
        } catch (e) {
          console.warn('Error syncing approval to RTDB:', e);
        }
      }

      // 3. Remove from pending registrations in Firestore if present
      for (const id of cleanIds) {
        try {
          await fetch(`https://firestore.googleapis.com/v1/projects/sni-org-in/databases/(default)/documents/pending_registrations/${encodeURIComponent(id)}?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`, {
            method: 'DELETE'
          });
        } catch (e) {}
      }

      showFeedback('success', 'User account approved successfully!');
      await fetchUsers();
    } catch (err) {
      showFeedback('error', 'Failed to approve user: ' + err.message);
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleApproveAllPending = async () => {
    const pendingList = usersList.filter(isUserPending);
    if (pendingList.length === 0) return;
    if (!window.confirm(`Approve all ${pendingList.length} pending user account(s) now?`)) return;

    setLoading(true);
    let successCount = 0;
    try {
      for (const u of pendingList) {
        await handleApproveUser(u.id, u.role || 'MEM');
        successCount++;
      }
      showFeedback('success', `All ${successCount} pending user account(s) approved successfully!`);
    } catch (err) {
      showFeedback('error', 'Error approving users: ' + err.message);
    } finally {
      setLoading(false);
      await fetchUsers();
    }
  };

  const handleManualVerifyContact = async (userId) => {
    setUpdatingUserId(userId);
    try {
      const target = usersList.find(u => u.id === userId || u.userId === userId || u.username === userId);
      const cleanIds = new Set([userId, target?.id, target?.userId, target?.username].filter(Boolean));

      for (const id of cleanIds) {
        try {
          await setDoc(
            doc(db, 'users', id),
            {
              contactVerified: true,
              isVerified: true,
              status: 'pending', // Contact verified, now moves to Admin Pending Approval queue!
              verifiedAt: serverTimestamp(),
              verifiedBy: currentUser?.email || 'admin',
            },
            { merge: true }
          );
        } catch (sdkErr) {
          try {
            await fetch(`https://firestore.googleapis.com/v1/projects/sni-org-in/databases/(default)/documents/users/${encodeURIComponent(id)}?updateMask.fieldPaths=contactVerified&updateMask.fieldPaths=isVerified&updateMask.fieldPaths=status&updateMask.fieldPaths=verifiedAt&key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                fields: {
                  contactVerified: { booleanValue: true },
                  isVerified: { booleanValue: true },
                  status: { stringValue: 'pending' },
                  verifiedAt: { stringValue: new Date().toISOString() }
                }
              })
            });
          } catch (e) {}
        }

        try {
          const cleanKey = toRtdbKey(id);
          if (cleanKey) {
            await fetch(`${RTDB_BASE}/users/${encodeURIComponent(cleanKey)}.json`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contactVerified: true,
                isVerified: true,
                status: 'pending',
                verifiedAt: new Date().toISOString(),
                verifiedBy: currentUser?.email || 'admin',
              }),
            });
          }
        } catch (e) {
          console.warn('Error syncing verify to RTDB:', e);
        }
      }

      showFeedback('success', `Contact for user "${userId}" verified! Now in pending approval queue.`);
      await fetchUsers();
    } catch (err) {
      showFeedback('error', 'Failed to verify contact: ' + err.message);
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleRejectUser = async (userId) => {
    if (!window.confirm('Are you sure you want to reject this user registration?')) return;
    setUpdatingUserId(userId);
    try {
      const target = usersList.find(u => u.id === userId || u.userId === userId || u.username === userId);
      const cleanIds = new Set([userId, target?.id, target?.userId, target?.username].filter(Boolean));

      for (const id of cleanIds) {
        try {
          await setDoc(
            doc(db, 'users', id),
            {
              status: 'rejected',
              rejectedAt: serverTimestamp(),
            },
            { merge: true }
          );
        } catch (e) {}

        try {
          const cleanKey = toRtdbKey(id);
          if (cleanKey) {
            await fetch(`${RTDB_BASE}/users/${encodeURIComponent(cleanKey)}.json`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                status: 'rejected',
                rejectedAt: new Date().toISOString(),
              }),
            });
          }
        } catch (e) {
          console.warn('Error syncing rejection to RTDB:', e);
        }
      }

      showFeedback('success', 'User status set to rejected.');
      await fetchUsers();
    } catch (err) {
      showFeedback('error', 'Failed to update user: ' + err.message);
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleRevokeUser = async (userId) => {
    if (!window.confirm('Are you sure you want to revoke this user account? They will lose access to the portal.')) return;
    setUpdatingUserId(userId);
    try {
      const target = usersList.find(u => u.id === userId || u.userId === userId || u.username === userId);
      const cleanIds = new Set([userId, target?.id, target?.userId, target?.username].filter(Boolean));

      for (const id of cleanIds) {
        try {
          await setDoc(
            doc(db, 'users', id),
            {
              status: 'revoked',
              revokedAt: serverTimestamp(),
            },
            { merge: true }
          );
        } catch (e) {}

        try {
          const cleanKey = toRtdbKey(id);
          if (cleanKey) {
            await fetch(`${RTDB_BASE}/users/${encodeURIComponent(cleanKey)}.json`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                status: 'revoked',
                revokedAt: new Date().toISOString(),
              }),
            });
          }
        } catch (e) {
          console.warn('Error syncing revocation to RTDB:', e);
        }
      }

      showFeedback('success', 'User access revoked.');
      await fetchUsers();
    } catch (err) {
      showFeedback('error', 'Failed to revoke user: ' + err.message);
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleResetTempPassword = async (userId, userEmail) => {
    if (!window.confirm(`Reset temporary password for ${userEmail || 'this user'}? It will be set to "123456" valid for exactly 3 hours.`)) return;
    setUpdatingUserId(userId);
    try {
      const expiresAt = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString();
      const target = usersList.find(u => u.id === userId || u.userId === userId || u.username === userId);
      const cleanIds = new Set([userId, target?.id, target?.userId, target?.username].filter(Boolean));

      for (const id of cleanIds) {
        try {
          await setDoc(
            doc(db, 'users', id),
            {
              tempPassword: '123456',
              tempPasswordExpiresAt: expiresAt,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        } catch (e) {}

        try {
          const cleanKey = toRtdbKey(id);
          if (cleanKey) {
            await fetch(`${RTDB_BASE}/users/${encodeURIComponent(cleanKey)}.json`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                tempPassword: '123456',
                tempPasswordExpiresAt: expiresAt,
              }),
            });
          }
        } catch (e) {
          console.warn('Error syncing temp password to RTDB:', e);
        }
      }

      showFeedback('success', `Temporary password "123456" enabled for 3 hours (expires at ${new Date(expiresAt).toLocaleTimeString()}).`);
      await fetchUsers();
    } catch (err) {
      showFeedback('error', 'Failed to set temporary password: ' + err.message);
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleChangeUserRole = async (userId, newRole) => {
    setUpdatingUserId(userId);
    try {
      const target = usersList.find(u => u.id === userId || u.userId === userId || u.username === userId);
      const cleanIds = new Set([userId, target?.id, target?.userId, target?.username].filter(Boolean));

      for (const id of cleanIds) {
        try {
          await setDoc(
            doc(db, 'users', id),
            {
              role: newRole,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        } catch (e) {}

        try {
          const cleanKey = toRtdbKey(id);
          if (cleanKey) {
            await fetch(`${RTDB_BASE}/users/${encodeURIComponent(cleanKey)}.json`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                role: newRole,
                updatedAt: new Date().toISOString(),
              }),
            });
          }
        } catch (e) {
          console.warn('Error syncing role change to RTDB:', e);
        }
      }

      showFeedback('success', `User role updated to ${newRole}`);
      await fetchUsers();
    } catch (err) {
      showFeedback('error', 'Failed to change role: ' + err.message);
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm('Delete this user record from database? This cannot be undone.')) return;
    setUpdatingUserId(userId);
    try {
      const target = usersList.find(u => u.id === userId || u.userId === userId || u.username === userId);
      const cleanIds = new Set([userId, target?.id, target?.userId, target?.username].filter(Boolean));

      for (const id of cleanIds) {
        // Delete from Firestore via SDK
        try {
          await deleteDoc(doc(db, 'users', id));
        } catch (e) {
          try {
            await fetch(`https://firestore.googleapis.com/v1/projects/sni-org-in/databases/(default)/documents/users/${encodeURIComponent(id)}?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`, {
              method: 'DELETE'
            });
          } catch (err2) {}
        }

        // Delete from pending registrations in Firestore
        try {
          await fetch(`https://firestore.googleapis.com/v1/projects/sni-org-in/databases/(default)/documents/pending_registrations/${encodeURIComponent(id)}?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`, {
            method: 'DELETE'
          });
        } catch (e) {}

        // Delete from RTDB (both exact UID and any legacy lowercase key)
        try {
          const exactKey = toRtdbKey(id);
          const lowerKey = exactKey.toLowerCase();
          for (const k of new Set([exactKey, lowerKey].filter(Boolean))) {
            await fetch(`${RTDB_BASE}/users/${encodeURIComponent(k)}.json`, {
              method: 'DELETE',
            });
          }
        } catch (e) {
          console.warn('Error deleting user from RTDB:', e);
        }
      }

      showFeedback('success', 'User removed from all databases.');
      await fetchUsers();
    } catch (err) {
      showFeedback('error', 'Failed to delete user: ' + err.message);
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleOpenAddRole = () => {
    setEditingRoleId(null);
    setNewRole({
      id: '',
      name: '',
      description: '',
      allowedCategories: ['home', 'worship', 'bible-truth'],
    });
    setRolePermSearch('');
    const map = { services_portals: true };
    fullPortalStructure.forEach((c) => {
      map[c.categorySlug] = true;
    });
    setRoleExpandedCats(map);
    setIsAddRoleOpen(true);
  };

  const handleOpenEditRole = (role) => {
    setEditingRoleId(role.id);
    const existingAllowed = Array.isArray(role.allowedCategories)
      ? role.allowedCategories
      : ['*'];
    setNewRole({
      id: role.id,
      name: role.nameEn || role.name || role.id,
      description: role.description || '',
      allowedCategories: existingAllowed,
    });
    setRolePermSearch('');
    const map = { services_portals: true };
    fullPortalStructure.forEach((c) => {
      map[c.categorySlug] = true;
    });
    setRoleExpandedCats(map);
    setIsAddRoleOpen(true);
  };

  const handleDeleteRole = async (role) => {
    if (!window.confirm(`Are you sure you want to remove role "${role.nameEn || role.name || role.id}"?`)) return;
    try {
      await deleteDoc(doc(db, 'roles', role.id));
      setRolesList((prev) => prev.filter((r) => r.id !== role.id));
      showFeedback('success', `Role "${role.nameEn || role.name}" removed successfully.`);
    } catch (err) {
      setRolesList((prev) => prev.filter((r) => r.id !== role.id));
      showFeedback('success', `Role removed from active configuration.`);
    }
  };

  // Add / Edit Ministerial Role
  const handleCreateRole = async (e) => {
    e.preventDefault();
    const cleanName = newRole.name.trim();
    if (!cleanName) {
      alert('Please provide a Role Title.');
      return;
    }

    const autoSlug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/(^_|_$)/g, '');
    const canonicalRoleId = (editingRoleId || newRole.id || autoSlug || ('role_' + Date.now())).trim();

    try {
      const allowed = Array.isArray(newRole.allowedCategories) ? newRole.allowedCategories : ['*'];
      const payload = {
        id: canonicalRoleId,
        name: cleanName,
        nameEn: cleanName,
        description: newRole.description.trim(),
        allowedCategories: allowed,
        updatedAt: serverTimestamp(),
      };

      // Save to canonical ID (e.g. 'MEM')
      await setDoc(doc(db, 'roles', canonicalRoleId), payload, { merge: true });
      // Also save to lowercase and uppercase variants to prevent any case mismatch across auth/session
      if (canonicalRoleId.toLowerCase() !== canonicalRoleId) {
        await setDoc(doc(db, 'roles', canonicalRoleId.toLowerCase()), payload, { merge: true });
      }
      if (canonicalRoleId.toUpperCase() !== canonicalRoleId) {
        await setDoc(doc(db, 'roles', canonicalRoleId.toUpperCase()), payload, { merge: true });
      }

      showFeedback('success', `Role "${cleanName}" permissions saved successfully!`);
      setIsAddRoleOpen(false);
      setEditingRoleId(null);
      setNewRole({
        id: '',
        name: '',
        description: '',
        allowedCategories: ['*'],
      });
      await fetchRoles();
    } catch (err) {
      showFeedback('error', 'Failed to save role: ' + err.message);
    }
  };

  // ----------------------------------------------------
  // ROLE PERMISSIONS & SUB-PAGE SELECTION HELPERS
  // ----------------------------------------------------
  const isMasterAllSelected = newRole.allowedCategories?.includes('*');

  // Helper to expand all portal categories, page slugs, and services into an explicit list
  const getAllPortalIdentifiers = (structure = fullPortalStructure) => {
    const list = [];
    (structure || []).forEach((c) => {
      list.push(c.categorySlug);
      (c.pages || []).forEach((p) => {
        list.push(p.pageSlug);
        list.push(`${c.categorySlug}/${p.pageSlug}`);
      });
    });
    ECOSYSTEM_APPS.forEach((app) => {
      list.push(`service:${app.slug}`);
    });
    return Array.from(new Set(list));
  };

  const areAllPermissionsSelected = (current, structure = fullPortalStructure) => {
    const allCatsSelected = (structure || []).every((c) => current.includes(c.categorySlug));
    const allServicesSelected = ECOSYSTEM_APPS.every(
      (app) => current.includes('service:*') || current.includes(`service:${app.slug}`)
    );
    return allCatsSelected && allServicesSelected;
  };

  // Bidirectional helpers: check & sync Page / Category permissions with Roles
  const isRolePermittedForPage = (role, catSlug, pageSlug) => {
    const allowed = Array.isArray(role?.allowedCategories) ? role.allowedCategories : ['*'];
    if (allowed.includes('*')) return true;
    if (catSlug && allowed.includes(catSlug)) return true;
    return Boolean(
      pageSlug &&
        (allowed.includes(pageSlug) || (catSlug && allowed.includes(`${catSlug}/${pageSlug}`)))
    );
  };

  const getAllowedRoleIdsForPage = (catSlug, pageSlug) =>
    rolesList.filter((r) => isRolePermittedForPage(r, catSlug, pageSlug)).map((r) => r.id);

  const getRoleSelectionArray = (rawRoleIds) =>
    Array.isArray(rawRoleIds) ? rawRoleIds : rolesList.map((r) => r.id);

  const toggleRoleSelectionId = (rawRoleIds, roleId) => {
    const current = getRoleSelectionArray(rawRoleIds);
    return current.includes(roleId)
      ? current.filter((id) => id !== roleId)
      : [...current, roleId];
  };

  const computeUpdatedAllowedCategoriesForPage = (
    currentRaw,
    catSlug,
    pageSlug,
    checked,
    structure = fullPortalStructure
  ) => {
    const cat = (structure || []).find((c) => c.categorySlug === catSlug);
    const comboSlug = `${catSlug}/${pageSlug}`;
    let current = Array.isArray(currentRaw) ? [...currentRaw] : ['*'];

    if (current.includes('*')) {
      if (checked) return ['*'];
      current = getAllPortalIdentifiers(structure);
    }

    if (!checked && current.includes(catSlug)) {
      current = current.filter((x) => x !== catSlug);
      const otherPages = (cat?.pages || []).filter((p) => p.pageSlug !== pageSlug);
      otherPages.forEach((p) => {
        current.push(p.pageSlug);
        current.push(`${catSlug}/${p.pageSlug}`);
      });
    }

    if (checked) {
      current = Array.from(new Set([...current, pageSlug, comboSlug]));
      const allCatPagesSelected = (cat?.pages || []).every(
        (p) => current.includes(p.pageSlug) || current.includes(`${catSlug}/${p.pageSlug}`)
      );
      if (allCatPagesSelected && (cat?.pages || []).length > 0) {
        current.push(catSlug);
      }
    } else {
      current = current.filter((x) => x !== pageSlug && x !== comboSlug && x !== catSlug && x !== '*');
    }

    if (areAllPermissionsSelected(current, structure)) {
      return ['*'];
    }
    return Array.from(new Set(current));
  };

  const samePermissionSet = (a, b) => {
    const setA = new Set(Array.isArray(a) ? a : ['*']);
    const setB = new Set(Array.isArray(b) ? b : ['*']);
    if (setA.size !== setB.size) return false;
    for (const item of setA) {
      if (!setB.has(item)) return false;
    }
    return true;
  };

  const persistRoleAllowedCategories = async (role, allowedCategories) => {
    const canonicalRoleId = String(role.id || '').trim();
    if (!canonicalRoleId) return;
    const cleanName = role.nameEn || role.name || canonicalRoleId;
    const payload = {
      id: canonicalRoleId,
      name: cleanName,
      nameEn: cleanName,
      description: role.description || '',
      allowedCategories,
      updatedAt: serverTimestamp(),
    };
    const variants = Array.from(
      new Set([canonicalRoleId, canonicalRoleId.toLowerCase(), canonicalRoleId.toUpperCase()])
    );
    await Promise.all(
      variants.map((docId) => setDoc(doc(db, 'roles', docId), payload, { merge: true }))
    );
  };

  const syncPageRolesToFirestore = async (
    catSlug,
    pageSlug,
    selectedRoleIds,
    structure = fullPortalStructure
  ) => {
    const selectedSet = new Set(getRoleSelectionArray(selectedRoleIds));
    const updates = [];
    for (const role of rolesList) {
      const currentAllowed = Array.isArray(role.allowedCategories) ? role.allowedCategories : ['*'];
      const shouldAllow = selectedSet.has(role.id);
      const nextAllowed = computeUpdatedAllowedCategoriesForPage(
        currentAllowed,
        catSlug,
        pageSlug,
        shouldAllow,
        structure
      );
      if (!samePermissionSet(currentAllowed, nextAllowed)) {
        updates.push(persistRoleAllowedCategories(role, nextAllowed));
      }
    }
    if (updates.length > 0) {
      await Promise.all(updates);
      await fetchRoles();
    }
  };

  const syncCategoryRolesToFirestore = async (
    catSlug,
    selectedRoleIds,
    partialRoleIds = [],
    structure = fullPortalStructure
  ) => {
    const cat = (structure || []).find((c) => c.categorySlug === catSlug);
    if (!cat) return;
    const pageSlugs = (cat.pages || []).map((p) => p.pageSlug);
    const comboSlugs = (cat.pages || []).map((p) => `${catSlug}/${p.pageSlug}`);
    const allCatIdentifiers = new Set([catSlug, ...pageSlugs, ...comboSlugs]);
    const selectedSet = new Set(selectedRoleIds || []);
    const partialSet = new Set(partialRoleIds || []);
    const updates = [];

    for (const role of rolesList) {
      if (partialSet.has(role.id)) continue; // preserve untouched partial role access
      const currentAllowed = Array.isArray(role.allowedCategories) ? role.allowedCategories : ['*'];
      let nextAllowed = [...currentAllowed];
      if (selectedSet.has(role.id)) {
        if (!currentAllowed.includes('*') && !currentAllowed.includes(catSlug)) {
          nextAllowed = Array.from(new Set([...currentAllowed, catSlug, ...pageSlugs, ...comboSlugs]));
          if (areAllPermissionsSelected(nextAllowed, structure)) {
            nextAllowed = ['*'];
          }
        }
      } else {
        if (nextAllowed.includes('*')) {
          nextAllowed = getAllPortalIdentifiers(structure);
        }
        nextAllowed = nextAllowed.filter((x) => !allCatIdentifiers.has(x) && x !== '*');
      }
      if (!samePermissionSet(currentAllowed, nextAllowed)) {
        updates.push(persistRoleAllowedCategories(role, nextAllowed));
      }
    }
    if (updates.length > 0) {
      await Promise.all(updates);
      await fetchRoles();
    }
  };

  // Individual User direct sharedAccess helpers
  const nonAdminUsersList = useMemo(
    () => usersList.filter((u) => !isAdminAccount(u, u)),
    [usersList]
  );

  const isUserDirectlySharedForPage = (user, catSlug, pageSlug) => {
    const shared = Array.isArray(user?.sharedAccess) ? user.sharedAccess : [];
    return Boolean(
      shared.includes('*') ||
        (catSlug && shared.includes(catSlug)) ||
        (pageSlug && (shared.includes(pageSlug) || (catSlug && shared.includes(`${catSlug}/${pageSlug}`))))
    );
  };

  const isUserDirectlySharedForService = (user, serviceSlug) => {
    const shared = Array.isArray(user?.sharedAccess) ? user.sharedAccess : [];
    return Boolean(shared.includes('*') || shared.includes('service:*') || shared.includes(`service:${serviceSlug}`));
  };

  const getDirectSharedUserIdsForPage = (catSlug, pageSlug) =>
    nonAdminUsersList.filter((u) => isUserDirectlySharedForPage(u, catSlug, pageSlug)).map((u) => u.id);

  const getDirectSharedUserIdsForService = (serviceSlug) =>
    nonAdminUsersList.filter((u) => isUserDirectlySharedForService(u, serviceSlug)).map((u) => u.id);

  const persistUserSharedAccess = async (user, nextSharedAccess) => {
    if (!user?.id) return;
    const cleanList = Array.from(new Set((nextSharedAccess || []).filter(Boolean)));
    await setDoc(
      doc(db, 'users', user.id),
      { sharedAccess: cleanList, updatedAt: serverTimestamp() },
      { merge: true }
    );
    if (user.fromRtdb) {
      const rtdbKey = toRtdbKey(user.id);
      if (rtdbKey) {
        await fetch(`${RTDB_BASE}/users/${rtdbKey}/sharedAccess.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cleanList),
        }).catch(() => {});
      }
    }
  };

  const syncUsersSharedForPage = async (
    catSlug,
    pageSlug,
    selectedUserIds,
    structure = fullPortalStructure
  ) => {
    const selectedSet = new Set(Array.isArray(selectedUserIds) ? selectedUserIds : []);
    const updates = [];
    for (const user of nonAdminUsersList) {
      const currentShared = Array.isArray(user.sharedAccess) ? user.sharedAccess : [];
      const shouldShare = selectedSet.has(user.id);
      const nextShared = computeUpdatedAllowedCategoriesForPage(
        currentShared,
        catSlug,
        pageSlug,
        shouldShare,
        structure
      );
      if (!samePermissionSet(currentShared, nextShared)) {
        updates.push(persistUserSharedAccess(user, nextShared));
      }
    }
    if (updates.length > 0) {
      await Promise.all(updates);
      await fetchUsers();
    }
  };

  const syncUsersSharedForService = async (
    serviceSlug,
    selectedUserIds,
    structure = fullPortalStructure
  ) => {
    const selectedSet = new Set(Array.isArray(selectedUserIds) ? selectedUserIds : []);
    const updates = [];
    for (const user of nonAdminUsersList) {
      const currentShared = Array.isArray(user.sharedAccess) ? user.sharedAccess : [];
      const shouldShare = selectedSet.has(user.id);
      const nextShared = computeUpdatedAllowedCategoriesForService(
        currentShared,
        serviceSlug,
        shouldShare,
        structure
      );
      if (!samePermissionSet(currentShared, nextShared)) {
        updates.push(persistUserSharedAccess(user, nextShared));
      }
    }
    if (updates.length > 0) {
      await Promise.all(updates);
      await fetchUsers();
    }
  };

  const syncUsersSharedForCategory = async (
    catSlug,
    selectedUserIds,
    partialUserIds = [],
    structure = fullPortalStructure
  ) => {
    const cat = (structure || []).find((c) => c.categorySlug === catSlug);
    if (!cat) return;
    const pageSlugs = (cat.pages || []).map((p) => p.pageSlug);
    const comboSlugs = (cat.pages || []).map((p) => `${catSlug}/${p.pageSlug}`);
    const allCatIdentifiers = new Set([catSlug, ...pageSlugs, ...comboSlugs]);
    const selectedSet = new Set(selectedUserIds || []);
    const partialSet = new Set(partialUserIds || []);
    const updates = [];

    for (const user of nonAdminUsersList) {
      if (partialSet.has(user.id)) continue;
      const currentShared = Array.isArray(user.sharedAccess) ? user.sharedAccess : [];
      let nextShared = [...currentShared];
      if (selectedSet.has(user.id)) {
        if (!currentShared.includes('*') && !currentShared.includes(catSlug)) {
          nextShared = Array.from(new Set([...currentShared, catSlug, ...pageSlugs, ...comboSlugs]));
        }
      } else {
        if (nextShared.includes('*')) {
          nextShared = getAllPortalIdentifiers(structure);
        }
        nextShared = nextShared.filter((x) => !allCatIdentifiers.has(x) && x !== '*');
      }
      if (!samePermissionSet(currentShared, nextShared)) {
        updates.push(persistUserSharedAccess(user, nextShared));
      }
    }
    if (updates.length > 0) {
      await Promise.all(updates);
      await fetchUsers();
    }
  };

  const syncUsersSharedForAllServices = async (
    selectedUserIds,
    partialUserIds = [],
    structure = fullPortalStructure
  ) => {
    const allServiceKeys = ECOSYSTEM_APPS.map((app) => `service:${app.slug}`);
    const serviceKeySet = new Set(['service:*', ...allServiceKeys]);
    const selectedSet = new Set(selectedUserIds || []);
    const partialSet = new Set(partialUserIds || []);
    const updates = [];

    for (const user of nonAdminUsersList) {
      if (partialSet.has(user.id)) continue;
      const currentShared = Array.isArray(user.sharedAccess) ? user.sharedAccess : [];
      let nextShared = [...currentShared];
      if (selectedSet.has(user.id)) {
        if (!currentShared.includes('*') && !currentShared.includes('service:*')) {
          nextShared = Array.from(new Set([...currentShared, ...allServiceKeys]));
        }
      } else {
        if (nextShared.includes('*')) {
          nextShared = getAllPortalIdentifiers(structure);
        }
        nextShared = nextShared.filter((x) => !serviceKeySet.has(x) && x !== '*');
      }
      if (!samePermissionSet(currentShared, nextShared)) {
        updates.push(persistUserSharedAccess(user, nextShared));
      }
    }
    if (updates.length > 0) {
      await Promise.all(updates);
      await fetchUsers();
    }
  };

  const handleOpenPageRoleModal = (page, cat) => {
    const catSlug = cat?.categorySlug || page?.categorySlug || 'home';
    const catTitle = cat?.titleEn || page?.categoryTitleEn || catSlug;
    setRoleAccessTab('roles');
    setRoleAccessSearch('');
    setRoleAccessTarget({
      type: 'page',
      categorySlug: catSlug,
      categoryTitle: catTitle,
      pageSlug: page.pageSlug,
      pageTitle: page.titleEn || page.title || page.pageSlug,
      selectedRoleIds: getAllowedRoleIdsForPage(catSlug, page.pageSlug),
      partialRoleIds: [],
      selectedUserIds: getDirectSharedUserIdsForPage(catSlug, page.pageSlug),
      partialUserIds: [],
      saving: false,
    });
  };

  const handleOpenCategoryRoleModal = (cat) => {
    const pages = cat?.pages || [];
    const fullIds = [];
    const partialIds = [];
    rolesList.forEach((role) => {
      const allowedCount = pages.filter((p) =>
        isRolePermittedForPage(role, cat.categorySlug, p.pageSlug)
      ).length;
      if (pages.length === 0) {
        if ((role.allowedCategories || ['*']).includes('*') || (role.allowedCategories || []).includes(cat.categorySlug)) {
          fullIds.push(role.id);
        }
      } else if (allowedCount === pages.length) {
        fullIds.push(role.id);
      } else if (allowedCount > 0) {
        partialIds.push(role.id);
      }
    });
    const fullUserIds = [];
    const partialUserIds = [];
    nonAdminUsersList.forEach((u) => {
      const count = pages.filter((p) => isUserDirectlySharedForPage(u, cat.categorySlug, p.pageSlug)).length;
      if (pages.length === 0) {
        if ((u.sharedAccess || []).includes('*') || (u.sharedAccess || []).includes(cat.categorySlug)) {
          fullUserIds.push(u.id);
        }
      } else if (count === pages.length) {
        fullUserIds.push(u.id);
      } else if (count > 0) {
        partialUserIds.push(u.id);
      }
    });
    setRoleAccessTab('roles');
    setRoleAccessSearch('');
    setRoleAccessTarget({
      type: 'category',
      categorySlug: cat.categorySlug,
      categoryTitle: cat.titleEn || cat.categorySlug,
      pageCount: pages.length,
      selectedRoleIds: fullIds,
      partialRoleIds: partialIds,
      selectedUserIds: fullUserIds,
      partialUserIds,
      saving: false,
    });
  };

  const isRolePermittedForService = (role, serviceSlug) => {
    const allowed = Array.isArray(role?.allowedCategories) ? role.allowedCategories : ['*'];
    if (allowed.includes('*') || allowed.includes('service:*')) return true;
    return allowed.includes(`service:${serviceSlug}`);
  };

  const getAllowedRoleIdsForService = (serviceSlug) =>
    rolesList.filter((r) => isRolePermittedForService(r, serviceSlug)).map((r) => r.id);

  const computeUpdatedAllowedCategoriesForService = (
    currentRaw,
    serviceSlug,
    checked,
    structure = fullPortalStructure
  ) => {
    const key = `service:${serviceSlug}`;
    let current = Array.isArray(currentRaw) ? [...currentRaw] : ['*'];
    if (current.includes('*')) {
      if (checked) return ['*'];
      current = getAllPortalIdentifiers(structure);
    }
    if (current.includes('service:*')) {
      current = Array.from(
        new Set([
          ...current.filter((x) => x !== 'service:*'),
          ...ECOSYSTEM_APPS.map((app) => `service:${app.slug}`),
        ])
      );
    }
    if (checked) {
      current = Array.from(new Set([...current, key]));
    } else {
      current = current.filter((x) => x !== key && x !== 'service:*' && x !== '*');
    }
    if (areAllPermissionsSelected(current, structure)) {
      return ['*'];
    }
    return Array.from(new Set(current));
  };

  const syncServiceRolesToFirestore = async (
    serviceSlug,
    selectedRoleIds,
    structure = fullPortalStructure
  ) => {
    const selectedSet = new Set(getRoleSelectionArray(selectedRoleIds));
    const updates = [];
    for (const role of rolesList) {
      const currentAllowed = Array.isArray(role.allowedCategories) ? role.allowedCategories : ['*'];
      const shouldAllow = selectedSet.has(role.id);
      const nextAllowed = computeUpdatedAllowedCategoriesForService(
        currentAllowed,
        serviceSlug,
        shouldAllow,
        structure
      );
      if (!samePermissionSet(currentAllowed, nextAllowed)) {
        updates.push(persistRoleAllowedCategories(role, nextAllowed));
      }
    }
    if (updates.length > 0) {
      await Promise.all(updates);
      await fetchRoles();
    }
  };

  const syncAllServicesRolesToFirestore = async (
    selectedRoleIds,
    partialRoleIds = [],
    structure = fullPortalStructure
  ) => {
    const allServiceKeys = ECOSYSTEM_APPS.map((app) => `service:${app.slug}`);
    const serviceKeySet = new Set(['service:*', ...allServiceKeys]);
    const selectedSet = new Set(selectedRoleIds || []);
    const partialSet = new Set(partialRoleIds || []);
    const updates = [];

    for (const role of rolesList) {
      if (partialSet.has(role.id)) continue;
      const currentAllowed = Array.isArray(role.allowedCategories) ? role.allowedCategories : ['*'];
      let nextAllowed = [...currentAllowed];
      if (selectedSet.has(role.id)) {
        if (!currentAllowed.includes('*') && !currentAllowed.includes('service:*')) {
          nextAllowed = Array.from(new Set([...currentAllowed, ...allServiceKeys]));
          if (areAllPermissionsSelected(nextAllowed, structure)) {
            nextAllowed = ['*'];
          }
        }
      } else {
        if (nextAllowed.includes('*')) {
          nextAllowed = getAllPortalIdentifiers(structure);
        }
        nextAllowed = nextAllowed.filter((x) => !serviceKeySet.has(x) && x !== '*');
      }
      if (!samePermissionSet(currentAllowed, nextAllowed)) {
        updates.push(persistRoleAllowedCategories(role, nextAllowed));
      }
    }
    if (updates.length > 0) {
      await Promise.all(updates);
      await fetchRoles();
    }
  };

  const handleOpenServiceRoleModal = (app) => {
    setRoleAccessTab('roles');
    setRoleAccessSearch('');
    setRoleAccessTarget({
      type: 'service',
      serviceSlug: app.slug,
      pageTitle: app.name,
      subtitle: `/app/${app.slug}${app.isExternalHost && app.standaloneUrl ? ` · ${app.standaloneUrl.replace(/^https?:\/\//, '')}` : ''}`,
      selectedRoleIds: getAllowedRoleIdsForService(app.slug),
      partialRoleIds: [],
      selectedUserIds: getDirectSharedUserIdsForService(app.slug),
      partialUserIds: [],
      saving: false,
    });
  };

  const handleOpenServicesGroupRoleModal = () => {
    const fullIds = [];
    const partialIds = [];
    rolesList.forEach((role) => {
      const allowedCount = ECOSYSTEM_APPS.filter((app) =>
        isRolePermittedForService(role, app.slug)
      ).length;
      if (ECOSYSTEM_APPS.length === 0) {
        fullIds.push(role.id);
      } else if (allowedCount === ECOSYSTEM_APPS.length) {
        fullIds.push(role.id);
      } else if (allowedCount > 0) {
        partialIds.push(role.id);
      }
    });
    const fullUserIds = [];
    const partialUserIds = [];
    nonAdminUsersList.forEach((u) => {
      const count = ECOSYSTEM_APPS.filter((app) => isUserDirectlySharedForService(u, app.slug)).length;
      if (ECOSYSTEM_APPS.length > 0 && count === ECOSYSTEM_APPS.length) {
        fullUserIds.push(u.id);
      } else if (count > 0) {
        partialUserIds.push(u.id);
      }
    });
    setRoleAccessTab('roles');
    setRoleAccessSearch('');
    setRoleAccessTarget({
      type: 'services_group',
      categoryTitle: 'Services & Portals',
      pageCount: ECOSYSTEM_APPS.length,
      selectedRoleIds: fullIds,
      partialRoleIds: partialIds,
      selectedUserIds: fullUserIds,
      partialUserIds,
      saving: false,
    });
  };

  const handleSaveRoleAccessModal = async () => {
    if (!roleAccessTarget) return;
    setRoleAccessTarget((prev) => (prev ? { ...prev, saving: true } : prev));
    try {
      if (roleAccessTarget.type === 'page') {
        await Promise.all([
          syncPageRolesToFirestore(
            roleAccessTarget.categorySlug,
            roleAccessTarget.pageSlug,
            roleAccessTarget.selectedRoleIds
          ),
          syncUsersSharedForPage(
            roleAccessTarget.categorySlug,
            roleAccessTarget.pageSlug,
            roleAccessTarget.selectedUserIds
          ),
        ]);
        showFeedback(
          'success',
          `Role & User sharing for "${roleAccessTarget.pageTitle}" saved & synced!`
        );
      } else if (roleAccessTarget.type === 'service') {
        await Promise.all([
          syncServiceRolesToFirestore(
            roleAccessTarget.serviceSlug,
            roleAccessTarget.selectedRoleIds
          ),
          syncUsersSharedForService(
            roleAccessTarget.serviceSlug,
            roleAccessTarget.selectedUserIds
          ),
        ]);
        showFeedback(
          'success',
          `Role & User sharing for portal "${roleAccessTarget.pageTitle}" saved & synced!`
        );
      } else if (roleAccessTarget.type === 'services_group') {
        await Promise.all([
          syncAllServicesRolesToFirestore(
            roleAccessTarget.selectedRoleIds,
            roleAccessTarget.partialRoleIds
          ),
          syncUsersSharedForAllServices(
            roleAccessTarget.selectedUserIds,
            roleAccessTarget.partialUserIds
          ),
        ]);
        showFeedback(
          'success',
          `Role & User sharing for all Services & Portals saved & synced!`
        );
      } else {
        await Promise.all([
          syncCategoryRolesToFirestore(
            roleAccessTarget.categorySlug,
            roleAccessTarget.selectedRoleIds,
            roleAccessTarget.partialRoleIds
          ),
          syncUsersSharedForCategory(
            roleAccessTarget.categorySlug,
            roleAccessTarget.selectedUserIds,
            roleAccessTarget.partialUserIds
          ),
        ]);
        showFeedback(
          'success',
          `Role & User sharing for "${roleAccessTarget.categoryTitle}" saved & synced!`
        );
      }
      setRoleAccessTarget(null);
    } catch (err) {
      showFeedback('error', 'Failed to update access & sharing: ' + err.message);
      setRoleAccessTarget((prev) => (prev ? { ...prev, saving: false } : prev));
    }
  };

  // Individual User "Share Access" Modal handlers (from Users & Approvals tab)
  const handleOpenUserShareModal = (user) => {
    setUserAccessModal({
      user,
      sharedItems: Array.isArray(user?.sharedAccess) ? [...user.sharedAccess] : [],
      search: '',
      saving: false,
    });
  };

  const handleSaveUserShareModal = async () => {
    if (!userAccessModal?.user) return;
    setUserAccessModal((prev) => (prev ? { ...prev, saving: true } : prev));
    try {
      await persistUserSharedAccess(userAccessModal.user, userAccessModal.sharedItems);
      await fetchUsers();
      showFeedback(
        'success',
        `Direct shared access updated for "${userAccessModal.user.displayName || userAccessModal.user.email}"!`
      );
      setUserAccessModal(null);
    } catch (err) {
      showFeedback('error', 'Failed to save user shares: ' + err.message);
      setUserAccessModal((prev) => (prev ? { ...prev, saving: false } : prev));
    }
  };

  // Helpers for Services & Portals role permissions (dynamically covers current + future portals)
  const isServiceSelected = (serviceSlug) => {
    if (isMasterAllSelected) return true;
    if (newRole.allowedCategories?.includes('service:*')) return true;
    return Boolean(newRole.allowedCategories?.includes(`service:${serviceSlug}`));
  };

  const selectedServicesCount = ECOSYSTEM_APPS.filter((app) => isServiceSelected(app.slug)).length;
  const areAllServicesSelected = ECOSYSTEM_APPS.length > 0 && selectedServicesCount === ECOSYSTEM_APPS.length;

  const handleToggleAllServices = (checked) => {
    const allServiceKeys = ECOSYSTEM_APPS.map((app) => `service:${app.slug}`);
    const serviceKeySet = new Set(['service:*', ...allServiceKeys]);

    setNewRole((prev) => {
      let current = prev.allowedCategories || [];
      if (current.includes('*')) {
        current = getAllPortalIdentifiers();
      }
      current = current.filter((x) => !serviceKeySet.has(x) && x !== '*');
      if (checked) {
        current = Array.from(new Set([...current, ...allServiceKeys]));
      }
      if (areAllPermissionsSelected(current)) {
        return { ...prev, allowedCategories: ['*'] };
      }
      return { ...prev, allowedCategories: Array.from(new Set(current)) };
    });
  };

  const handleToggleService = (serviceSlug, checked) => {
    const key = `service:${serviceSlug}`;
    setNewRole((prev) => {
      let current = prev.allowedCategories || [];
      if (current.includes('*')) {
        current = getAllPortalIdentifiers();
      }
      if (current.includes('service:*')) {
        current = Array.from(
          new Set([
            ...current.filter((x) => x !== 'service:*'),
            ...ECOSYSTEM_APPS.map((app) => `service:${app.slug}`),
          ])
        );
      }

      if (checked) {
        current = Array.from(new Set([...current, key]));
      } else {
        current = current.filter((x) => x !== key && x !== 'service:*' && x !== '*');
      }

      if (areAllPermissionsSelected(current)) {
        return { ...prev, allowedCategories: ['*'] };
      }
      return { ...prev, allowedCategories: Array.from(new Set(current)) };
    });
  };

  // Check if a category is considered fully selected
  const isCategoryFullySelected = (cat) => {
    if (isMasterAllSelected) return true;
    if (newRole.allowedCategories?.includes(cat.categorySlug)) return true;
    if (!cat.pages || cat.pages.length === 0) return false;
    return cat.pages.every(
      (p) =>
        newRole.allowedCategories?.includes(p.pageSlug) ||
        newRole.allowedCategories?.includes(`${cat.categorySlug}/${p.pageSlug}`)
    );
  };

  // Check if a specific sub-page is selected
  const isPageSelected = (cat, page) => {
    if (isMasterAllSelected) return true;
    if (newRole.allowedCategories?.includes(cat.categorySlug)) return true;
    return (
      newRole.allowedCategories?.includes(page.pageSlug) ||
      newRole.allowedCategories?.includes(`${cat.categorySlug}/${page.pageSlug}`)
    );
  };

  // Count how many sub-pages of a category are selected
  const getCategorySelectedCount = (cat) => {
    if (isMasterAllSelected || newRole.allowedCategories?.includes(cat.categorySlug)) {
      return cat.pages?.length || 0;
    }
    return (
      cat.pages?.filter(
        (p) =>
          newRole.allowedCategories?.includes(p.pageSlug) ||
          newRole.allowedCategories?.includes(`${cat.categorySlug}/${p.pageSlug}`)
      ).length || 0
    );
  };

  // Toggle master "Full Access (All Pages & Contents)"
  const handleToggleMasterAll = (checked) => {
    if (checked) {
      setNewRole((prev) => ({ ...prev, allowedCategories: ['*'] }));
    } else {
      setNewRole((prev) => ({ ...prev, allowedCategories: [] }));
    }
  };

  // Toggle all pages within a single category
  const handleToggleCategory = (cat, checked) => {
    const catSlug = cat.categorySlug;
    const pageSlugs = cat.pages ? cat.pages.map((p) => p.pageSlug) : [];
    const comboSlugs = cat.pages ? cat.pages.map((p) => `${catSlug}/${p.pageSlug}`) : [];
    const allCatIdentifiers = new Set([catSlug, ...pageSlugs, ...comboSlugs]);

    setNewRole((prev) => {
      let current = (prev.allowedCategories || []);
      // If master all '*' was active, expand into all portal slugs first!
      if (current.includes('*')) {
        current = getAllPortalIdentifiers();
      }

      if (checked) {
        current = Array.from(new Set([...current, catSlug, ...pageSlugs, ...comboSlugs]));
      } else {
        current = current.filter((x) => !allCatIdentifiers.has(x) && x !== '*');
      }

      // Check if all categories AND all services are now selected; if so, condense back to ['*']
      if (areAllPermissionsSelected(current)) {
        return { ...prev, allowedCategories: ['*'] };
      }

      return {
        ...prev,
        allowedCategories: Array.from(new Set(current)),
      };
    });
  };

  // Toggle individual sub-page
  const handleTogglePage = (cat, page, checked) => {
    const catSlug = cat.categorySlug;
    const pageSlug = page.pageSlug;
    const comboSlug = `${catSlug}/${pageSlug}`;

    setNewRole((prev) => {
      let current = (prev.allowedCategories || []);
      // If master all '*' was active, expand into all portal slugs first!
      if (current.includes('*')) {
        current = getAllPortalIdentifiers();
      }

      // If category-level slug was present and we uncheck one subpage, remove catSlug and keep remaining pages
      if (!checked && current.includes(catSlug)) {
        current = current.filter((x) => x !== catSlug);
        const otherPages = (cat.pages || []).filter((p) => p.pageSlug !== pageSlug);
        otherPages.forEach((p) => {
          current.push(p.pageSlug);
          current.push(`${catSlug}/${p.pageSlug}`);
        });
      }

      if (checked) {
        current = Array.from(new Set([...current, pageSlug, comboSlug]));
        // If all pages of this category are now checked, also add category slug
        const allCatPagesSelected = (cat.pages || []).every(
          (p) => current.includes(p.pageSlug) || current.includes(`${catSlug}/${p.pageSlug}`)
        );
        if (allCatPagesSelected) {
          current.push(catSlug);
        }
      } else {
        current = current.filter((x) => x !== pageSlug && x !== comboSlug && x !== catSlug && x !== '*');
      }

      // Check if all categories AND all services are now selected; if so, condense back to ['*']
      if (areAllPermissionsSelected(current)) {
        return { ...prev, allowedCategories: ['*'] };
      }

      return {
        ...prev,
        allowedCategories: Array.from(new Set(current)),
      };
    });
  };

  // Expand / collapse all categories & Services section
  const handleExpandAllCats = (expand) => {
    const map = { services_portals: expand };
    fullPortalStructure.forEach((c) => {
      map[c.categorySlug] = expand;
    });
    setRoleExpandedCats(map);
  };

  const handleSelectAllPages = () => {
    handleToggleMasterAll(true);
  };

  const handleClearAllPages = () => {
    handleToggleMasterAll(false);
  };

  const toggleExpandCategory = (catSlug) => {
    setRoleExpandedCats((prev) => ({
      ...prev,
      [catSlug]: prev[catSlug] === false ? true : false,
    }));
  };

  // Filter Services & Portals by search query
  const filteredEcosystemApps = useMemo(() => {
    const q = rolePermSearch.trim().toLowerCase();
    if (!q) return ECOSYSTEM_APPS;
    if ('services & portals'.includes(q) || 'portals'.includes(q) || 'services'.includes(q)) {
      return ECOSYSTEM_APPS;
    }
    return ECOSYSTEM_APPS.filter(
      (app) =>
        app.name.toLowerCase().includes(q) ||
        app.slug.toLowerCase().includes(q)
    );
  }, [rolePermSearch]);

  // Filter categories and sub-pages by search query
  const filteredPortalStructure = useMemo(() => {
    if (!rolePermSearch.trim()) return fullPortalStructure;
    const q = rolePermSearch.trim().toLowerCase();
    return fullPortalStructure
      .map((cat) => {
        const catTitleEn = (cat.titleEn || '').toLowerCase();
        const catTitleTe = (cat.titleTe || '').toLowerCase();
        const catSlug = (cat.categorySlug || '').toLowerCase();
        const catMatch = catTitleEn.includes(q) || catTitleTe.includes(q) || catSlug.includes(q);

        const matchedPages = (cat.pages || []).filter((p) => {
          const pTitleEn = (p.titleEn || '').toLowerCase();
          const pTitleTe = (p.titleTe || '').toLowerCase();
          const pSlug = (p.pageSlug || '').toLowerCase();
          return pTitleEn.includes(q) || pTitleTe.includes(q) || pSlug.includes(q);
        });

        if (catMatch || matchedPages.length > 0) {
          return {
            ...cat,
            pages: catMatch ? cat.pages : matchedPages,
          };
        }
        return null;
      })
      .filter(Boolean);
  }, [fullPortalStructure, rolePermSearch]);

  // ----------------------------------------------------
  // PAGE MANAGEMENT HANDLERS
  // ----------------------------------------------------
  const handleAddPage = async (e) => {
    e.preventDefault();
    if (!newPage.title.trim()) {
      alert('Please provide a page title.');
      return;
    }

    setLoading(true);
    try {
      const cleanTitle = newPage.title.trim();
      const cleanTitleTe = (newPage.titleTe || '').trim() || cleanTitle;
      const generatedSlug =
        newPage.pageSlug.trim() ||
        cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

      const payload = {
        categorySlug: newPage.categorySlug,
        pageSlug: generatedSlug,
        parentPageSlug: (newPage.parentPageSlug || '').trim() || null,
        title: cleanTitle,
        titleEn: cleanTitle,
        titleTe: cleanTitleTe,
        desc: newPage.desc.trim(),
        descEn: newPage.desc.trim(),
        descTe: newPage.desc.trim(),
        externalUrl: newPage.externalUrl.trim() || null,
        iconName: newPage.iconName.trim() || 'FileText',
        createdAt: serverTimestamp(),
      };

      if (newPage.categorySlug === 'custom') {
        const catName = newPage.customCategoryTitle.trim() || 'Custom';
        payload.customCategorySlug = catName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        payload.customCategoryTitle = catName;
        payload.customCategoryTitleEn = catName;
        payload.customCategoryTitleTe = catName;
      }

      await addDoc(collection(db, 'portal_pages'), payload);

      const targetCat = newPage.categorySlug === 'custom' ? (payload.customCategorySlug || 'more') : newPage.categorySlug;
      const newPageEntry = {
        pageSlug: generatedSlug,
        parentPageSlug: payload.parentPageSlug,
        title: cleanTitle,
        titleEn: cleanTitle,
        titleTe: cleanTitleTe,
      };
      const existingCatFound = fullPortalStructure.some((c) => c.categorySlug === targetCat);
      const structureWithNewPage = existingCatFound
        ? fullPortalStructure.map((c) =>
            c.categorySlug === targetCat
              ? {
                  ...c,
                  pages: [
                    ...(c.pages || []).filter((p) => p.pageSlug !== generatedSlug),
                    newPageEntry,
                  ],
                }
              : c
          )
        : [
            ...fullPortalStructure,
            {
              categorySlug: targetCat,
              titleEn: payload.customCategoryTitle || targetCat,
              pages: [newPageEntry],
            },
          ];

      await Promise.all([
        syncPageRolesToFirestore(
          targetCat,
          generatedSlug,
          getRoleSelectionArray(newPage.allowedRoleIds),
          structureWithNewPage
        ),
        syncUsersSharedForPage(
          targetCat,
          generatedSlug,
          Array.isArray(newPage.allowedUserIds) ? newPage.allowedUserIds : [],
          structureWithNewPage
        ),
      ]);

      showFeedback('success', `Page "${cleanTitle}" added & synced with Roles & User shares!`);
      setNewPage({
        categorySlug: targetCat,
        customCategoryTitle: '',
        parentPageSlug: '',
        title: '',
        titleTe: '',
        pageSlug: '',
        desc: '',
        externalUrl: '',
        iconName: 'FileText',
        allowedRoleIds: null,
        allowedUserIds: [],
      });
      setIsAddSubPageModalOpen(false);
      await fetchPages();
      setPageCategoryFilter(targetCat);
      setCollapsedCategories((prev) => ({ ...prev, [targetCat]: false }));
    } catch (err) {
      showFeedback('error', 'Failed to add page: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenEditPage = (page, cat) => {
    const catSlug = cat?.categorySlug || page.categorySlug || 'home';
    setEditingPageModal({
      ...page,
      categorySlug: catSlug,
      categoryTitle: cat?.titleEn || page.categorySlug,
    });
    setPageEditForm({
      categorySlug: catSlug,
      titleEn: page.titleEn || page.title || '',
      titleTe: page.titleTe || '',
      descEn: page.descEn || page.desc || '',
      externalUrl: page.externalUrl || '',
      iconName: page.iconName || 'FileText',
      parentPageSlug: page.parentPageSlug || '',
      allowedRoleIds: getAllowedRoleIdsForPage(catSlug, page.pageSlug),
      allowedUserIds: getDirectSharedUserIdsForPage(catSlug, page.pageSlug),
    });
  };

  const handleSavePageEdit = async (e) => {
    e.preventDefault();
    if (!editingPageModal) return;
    if (!pageEditForm.titleEn.trim()) {
      alert('Please enter a page title.');
      return;
    }
    setLoading(true);
    try {
      const targetCategorySlug = pageEditForm.categorySlug || editingPageModal.categorySlug || 'home';
      const cleanSlug = (editingPageModal.pageSlug || '').toLowerCase();
      const payload = {
        categorySlug: targetCategorySlug,
        pageSlug: cleanSlug,
        parentPageSlug: (pageEditForm.parentPageSlug || '').trim() || null,
        title: pageEditForm.titleEn.trim(),
        titleEn: pageEditForm.titleEn.trim(),
        titleTe: pageEditForm.titleTe.trim() || pageEditForm.titleEn.trim(),
        desc: pageEditForm.descEn.trim(),
        descEn: pageEditForm.descEn.trim(),
        descTe: pageEditForm.descEn.trim(),
        externalUrl: pageEditForm.externalUrl.trim() || null,
        iconName: pageEditForm.iconName.trim() || 'FileText',
        isDeleted: false,
        updatedAt: serverTimestamp(),
      };

      const existingDoc = customPagesList.find(
        (cp) => (cp.pageSlug || '').toLowerCase() === cleanSlug
      );

      if (editingPageModal.id) {
        await updateDoc(doc(db, 'portal_pages', editingPageModal.id), payload);
      } else if (existingDoc?.id) {
        await updateDoc(doc(db, 'portal_pages', existingDoc.id), payload);
      } else {
        payload.createdAt = serverTimestamp();
        await addDoc(collection(db, 'portal_pages'), payload);
      }

      const oldCatSlug = editingPageModal.categorySlug || targetCategorySlug;
      const updatedStructureForEdit = fullPortalStructure.map((c) => {
        if (oldCatSlug !== targetCategorySlug && c.categorySlug === oldCatSlug) {
          return { ...c, pages: (c.pages || []).filter((p) => p.pageSlug !== cleanSlug) };
        }
        if (c.categorySlug === targetCategorySlug) {
          const existsInCat = (c.pages || []).some((p) => p.pageSlug === cleanSlug);
          return existsInCat
            ? c
            : { ...c, pages: [...(c.pages || []), { pageSlug: cleanSlug, titleEn: payload.titleEn }] };
        }
        return c;
      });
      await Promise.all([
        syncPageRolesToFirestore(
          targetCategorySlug,
          cleanSlug,
          getRoleSelectionArray(pageEditForm.allowedRoleIds),
          updatedStructureForEdit
        ),
        syncUsersSharedForPage(
          targetCategorySlug,
          cleanSlug,
          Array.isArray(pageEditForm.allowedUserIds) ? pageEditForm.allowedUserIds : [],
          updatedStructureForEdit
        ),
      ]);

      showFeedback('success', `Page "${pageEditForm.titleEn}" updated & synced with Roles & Users!`);
      setEditingPageModal(null);
      setIsAddSubPageModalOpen(false);
      await fetchPages();
    } catch (err) {
      showFeedback('error', 'Failed to update page: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePage = async (page, cat) => {
    const pageTitle = page?.titleEn || page?.title || page?.pageSlug || 'this page';
    if (!window.confirm(`Are you sure you want to delete "${pageTitle}" from navigation?`)) return;
    setLoading(true);
    try {
      const cleanSlug = (page.pageSlug || '').toLowerCase();
      const existingDoc = customPagesList.find(
        (cp) => (cp.pageSlug || '').toLowerCase() === cleanSlug
      );

      const isDefaultSystemPage = DEFAULT_PORTAL_STRUCTURE.some((c) =>
        c.pages.some((p) => p.pageSlug.toLowerCase() === cleanSlug)
      );

      if (existingDoc?.id && !isDefaultSystemPage) {
        await deleteDoc(doc(db, 'portal_pages', existingDoc.id));
      } else if (existingDoc?.id) {
        await updateDoc(doc(db, 'portal_pages', existingDoc.id), {
          isDeleted: true,
          updatedAt: serverTimestamp(),
        });
      } else {
        await addDoc(collection(db, 'portal_pages'), {
          pageSlug: cleanSlug,
          categorySlug: cat?.categorySlug || page.categorySlug || 'home',
          title: pageTitle,
          isDeleted: true,
          createdAt: serverTimestamp(),
        });
      }

      showFeedback('success', `Page "${pageTitle}" deleted from navigation.`);
      setIsAddSubPageModalOpen(false);
      setEditingPageModal(null);
      await fetchPages();
    } catch (err) {
      showFeedback('error', 'Failed to delete page: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Drag and drop: Move page root category or parent page
  const handleMovePage = async (dragged, targetCategorySlug, targetParentPageSlug) => {
    if (!dragged || !dragged.pageSlug) return;
    const cleanSlug = dragged.pageSlug.toLowerCase();
    const targetParentLow = (targetParentPageSlug || '').toLowerCase();
    if (cleanSlug === targetParentLow) return;
    if (targetParentLow && isDescendantPage(targetCategorySlug, targetParentLow, cleanSlug)) {
      showFeedback('error', 'Cannot move a folder inside one of its own child folders.');
      return;
    }
    setLoading(true);
    try {
      const existingDoc = customPagesList.find(
        (cp) => (cp.pageSlug || '').toLowerCase() === cleanSlug
      );

      const payload = {
        categorySlug: targetCategorySlug,
        parentPageSlug: targetParentPageSlug || null,
        pageSlug: cleanSlug,
        title: dragged.titleEn || dragged.title || cleanSlug,
        titleEn: dragged.titleEn || dragged.title || cleanSlug,
        titleTe: dragged.titleTe || '',
        desc: dragged.descEn || dragged.desc || '',
        descEn: dragged.descEn || dragged.desc || '',
        descTe: dragged.descTe || '',
        iconName: dragged.iconName || 'FileText',
        isDeleted: false,
        updatedAt: serverTimestamp(),
      };

      if (existingDoc?.id) {
        await updateDoc(doc(db, 'portal_pages', existingDoc.id), payload);
      } else {
        payload.createdAt = serverTimestamp();
        await addDoc(collection(db, 'portal_pages'), payload);
      }

      const moveMsg = targetParentPageSlug
        ? `nested under "${targetParentPageSlug}"`
        : `moved to root of "${targetCategorySlug}" category`;
      showFeedback('success', `Page "${dragged.titleEn || dragged.title}" ${moveMsg}!`);
      await fetchPages();
    } catch (err) {
      showFeedback('error', 'Failed to move page: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  // ----------------------------------------------------
  // ARTICLE & CONTENT HANDLERS
  // ----------------------------------------------------
  const handleSaveContent = async (e) => {
    e.preventDefault();
    if (!newContent.title.trim()) {
      alert('Please provide a title for the content.');
      return;
    }

    setLoading(true);
    try {
      const cleanTitle = cleanObjectReplacementChars(newContent.title.trim());
      const cleanDesc = cleanObjectReplacementChars(newContent.desc.trim());
      const payload = {
        categorySlug: newContent.categorySlug,
        pageSlug: newContent.pageSlug,
        targetPages: Array.isArray(newContent.targetPages) && newContent.targetPages.length > 0 ? newContent.targetPages : [newContent.pageSlug],
        title: cleanTitle,
        titleEn: cleanTitle,
        titleTe: cleanTitle,
        desc: cleanDesc,
        descEn: cleanDesc,
        descTe: cleanDesc,
        imageUrl: newContent.imageUrl.trim() || null,
        videoUrl: newContent.videoUrl.trim() || null,
        audioUrl: newContent.audioUrl.trim() || null,
        fileUrl: newContent.fileUrl.trim() || null,
        downloadUrl: newContent.downloadUrl.trim() || null,
        websiteUrl: newContent.websiteUrl?.trim() || null,
        embedUrl: newContent.websiteUrl?.trim() || null,
        updatedAt: serverTimestamp(),
      };

      if (editingContent?.id) {
        await updateDoc(doc(db, 'page_contents', editingContent.id), payload);
        showFeedback('success', 'Article updated successfully!');
      } else {
        payload.createdAt = serverTimestamp();
        payload.authorEmail = currentUser?.email || 'admin11008@gmail.com';
        await addDoc(collection(db, 'page_contents'), payload);
        showFeedback('success', 'Article published successfully!');
      }

      setIsContentFormOpen(false);
      setEditingContent(null);
      setNewContent({
        categorySlug: 'worship',
        pageSlug: 'sermons',
        targetPages: ['sermons'],
        title: '',
        desc: '',
        imageUrl: '',
        videoUrl: '',
        audioUrl: '',
        fileUrl: '',
        downloadUrl: '',
        websiteUrl: '',
      });
      await fetchContents();
    } catch (err) {
      showFeedback('error', 'Failed to save content: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleEditContentClick = (item) => {
    setEditingContent(item);
    setNewContent({
      categorySlug: item.categorySlug || 'worship',
      pageSlug: item.pageSlug || 'sermons',
      targetPages: item.targetPages || [item.pageSlug || 'sermons'],
      title: item.title || item.titleEn || item.titleTe || '',
      desc: item.desc || item.content || item.descEn || item.descTe || '',
      imageUrl: item.imageUrl || '',
      videoUrl: item.videoUrl || '',
      audioUrl: item.audioUrl || '',
      fileUrl: item.fileUrl || '',
      downloadUrl: item.downloadUrl || '',
      websiteUrl: item.websiteUrl || item.embedUrl || '',
    });
    setAdminShowMedia(Boolean(item.imageUrl || item.videoUrl || item.audioUrl || item.fileUrl || item.downloadUrl || item.websiteUrl || item.embedUrl));
    setIsContentFormOpen(true);
  };

  const handleDeleteContentItem = async (contentId) => {
    if (!window.confirm('Are you sure you want to delete this article?')) return;
    try {
      await deleteDoc(doc(db, 'page_contents', contentId));
      showFeedback('success', 'Article removed.');
      await fetchContents();
    } catch (err) {
      showFeedback('error', 'Failed to delete article: ' + err.message);
    }
  };

  // ----------------------------------------------------
  // ANNOUNCEMENTS HANDLERS
  // ----------------------------------------------------
  const handleSaveAnnouncement = async (e) => {
    e.preventDefault();
    if (!newAnnouncement.title.trim()) {
      alert('Please provide an announcement title.');
      return;
    }

    setLoading(true);
    try {
      const cleanTitle = newAnnouncement.title.trim();
      const cleanDesc = newAnnouncement.desc.trim();
      const payload = {
        title: cleanTitle,
        titleEn: cleanTitle,
        titleTe: cleanTitle,
        desc: cleanDesc,
        descEn: cleanDesc,
        descTe: cleanDesc,
        imageUrl: newAnnouncement.imageUrl.trim() || null,
        date: newAnnouncement.date || new Date().toISOString().split('T')[0],
        category: 'New Updates',
        updatedAt: serverTimestamp(),
      };

      if (editingAnnouncementId) {
        await updateDoc(doc(db, 'announcements', editingAnnouncementId), payload);
        showFeedback('success', 'Announcement updated successfully!');
      } else {
        payload.createdAt = serverTimestamp();
        await addDoc(collection(db, 'announcements'), payload);
        showFeedback('success', 'Announcement published successfully!');
      }

      setEditingAnnouncementId(null);
      setNewAnnouncement({
        title: '',
        desc: '',
        imageUrl: '',
        date: new Date().toISOString().split('T')[0],
      });
      await fetchAnnouncements();
    } catch (err) {
      showFeedback('error', 'Failed to save announcement: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAnnouncement = async (id) => {
    if (!window.confirm('Delete this announcement?')) return;
    try {
      await deleteDoc(doc(db, 'announcements', id));
      showFeedback('success', 'Announcement removed.');
      await fetchAnnouncements();
    } catch (err) {
      showFeedback('error', 'Failed to delete: ' + err.message);
    }
  };

  // Filtered users
  const isUserApproved = (u) => {
    if (!u) return false;
    const isUserAdmin = isAdminAccount(u, u);
    return isUserAdmin || u.status === 'approved';
  };

  const isUserPending = (u) => {
    if (!u) return false;
    if (isUserApproved(u)) return false;
    if (u.status === 'revoked' || u.status === 'rejected') return false;
    return true; // Any non-approved, non-revoked user is pending approval!
  };

  const isUserUnverified = (u) => {
    if (!u) return false;
    if (isUserApproved(u) || u.status === 'revoked' || u.status === 'rejected') return false;
    return u.status === 'unverified' || u.status === 'awaiting_verification';
  };

  const pendingUsersList = usersList.filter(isUserPending);
  const pendingUsersCount = pendingUsersList.length;
  const pendingUsersSig = pendingUsersList.map((u) => u.id).sort().join('|');
  const unverifiedUsersCount = usersList.filter(isUserUnverified).length;

  useEffect(() => {
    if (pendingUsersCount <= 0 || !pendingUsersSig) return;
    try {
      if (sessionStorage.getItem('sni_seen_pending_sig') !== pendingUsersSig) {
        sessionStorage.setItem('sni_seen_pending_sig', pendingUsersSig);
        setShowPendingPopup(true);
      }
    } catch {
      setShowPendingPopup(true);
    }
  }, [pendingUsersCount, pendingUsersSig]);
  const parseUserTimestamp = (val) => {
    if (!val) return 0;
    if (typeof val?.toDate === 'function') {
      const d = val.toDate();
      return d instanceof Date && !Number.isNaN(d.getTime()) ? d.getTime() : 0;
    }
    if (typeof val?.seconds === 'number') return val.seconds * 1000;
    if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
    const d = new Date(val);
    return !Number.isNaN(d.getTime()) ? d.getTime() : 0;
  };

  const getUserJoinedMs = (u) =>
    parseUserTimestamp(u?.createdAt || u?.joinedAt || u?.registeredAt || u?.metadata?.creationTime || u?.updatedAt);

  const formatUserDateTime = (ms) => {
    if (!ms) return { date: '—', time: '' };
    const d = new Date(ms);
    return {
      date: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
      time: d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
    };
  };

  const filteredUsers = usersList
    .filter((u) => {
      const q = userSearchTerm.trim().toLowerCase();
      const matchesSearch =
        !q ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.displayName || '').toLowerCase().includes(q) ||
        (u.id || '').toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q) ||
        (u.role || '').toLowerCase().includes(q);

      if (!matchesSearch) return false;
      if (userStatusFilter === 'pending' && !isUserPending(u)) return false;
      if (userStatusFilter === 'unverified' && !isUserUnverified(u)) return false;
      if (userStatusFilter === 'approved' && !isUserApproved(u)) return false;
      if (userRoleFilter !== 'all' && (u.role || '').toLowerCase() !== userRoleFilter.toLowerCase()) return false;
      return true;
    })
    .sort((a, b) => {
      if (userSortBy === 'oldest') return getUserJoinedMs(a) - getUserJoinedMs(b);
      if (userSortBy === 'name_asc') {
        return (a.displayName || a.email || '').localeCompare(b.displayName || b.email || '');
      }
      if (userSortBy === 'name_desc') {
        return (b.displayName || b.email || '').localeCompare(a.displayName || a.email || '');
      }
      if (userSortBy === 'role') {
        return (a.role || '').localeCompare(b.role || '');
      }
      if (userSortBy === 'status') {
        const rank = (u) => (isUserPending(u) ? 0 : isUserApproved(u) ? 1 : 2);
        return rank(a) - rank(b);
      }
      // default: newest joined first
      return getUserJoinedMs(b) - getUserJoinedMs(a);
    });

  // Filtered contents
  const filteredContents = contentsList.filter((item) => {
    if (contentCategoryFilter === 'all') return true;
    return item.categorySlug === contentCategoryFilter;
  });

  // Reusable Role Access checklist UI for Add / Edit Page forms
  const renderRoleSelectionField = (
    rawRoleIds,
    onChangeRoleIds,
    titleText = 'Role Access (Visible To Roles)'
  ) => {
    const selectedIds = getRoleSelectionArray(rawRoleIds);
    const selectedCount = selectedIds.length;
    const totalRoles = rolesList.length;
    const isAllSelected = totalRoles > 0 && selectedCount === totalRoles;

    return (
      <div className="p-3 rounded-2xl bg-slate-50/90 border border-slate-200 space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="font-bold text-slate-700 flex items-center gap-1.5 text-xs">
            <ShieldCheck className="w-3.5 h-3.5 text-[#C59B27]" />
            <span>{titleText}</span>
          </span>
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
              isAllSelected
                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                : selectedCount > 0
                ? 'bg-amber-100 text-amber-800 border border-amber-200'
                : 'bg-rose-100 text-rose-700 border border-rose-200'
            }`}
          >
            {isAllSelected ? `All Roles (${totalRoles})` : `${selectedCount}/${totalRoles} Roles`}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap text-[10px]">
          <button
            type="button"
            onClick={() => onChangeRoleIds(rolesList.map((r) => r.id))}
            className="px-2 py-0.5 rounded-md bg-white border border-slate-200 hover:border-[#0F294A] text-slate-700 font-bold cursor-pointer transition"
          >
            All Roles
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeRoleIds(
                rolesList
                  .filter((r) => String(r.id).toUpperCase() === 'ADMIN')
                  .map((r) => r.id)
              )
            }
            className="px-2 py-0.5 rounded-md bg-white border border-slate-200 hover:border-[#0F294A] text-slate-700 font-bold cursor-pointer transition"
          >
            Admin Only
          </button>
          <button
            type="button"
            onClick={() => onChangeRoleIds([])}
            className="px-2 py-0.5 rounded-md bg-white border border-slate-200 hover:border-rose-400 text-rose-600 font-bold cursor-pointer transition"
          >
            Clear
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pt-0.5">
          {rolesList.map((role) => {
            const isChecked = selectedIds.includes(role.id);
            return (
              <label
                key={role.id}
                title={role.nameEn || role.name || role.id}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition select-none ${
                  isChecked
                    ? 'bg-[#0F294A] text-[#F4B942] border-[#0F294A] shadow-2xs'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() =>
                    onChangeRoleIds(toggleRoleSelectionId(rawRoleIds, role.id))
                  }
                  className="sr-only"
                />
                <span className="font-mono font-bold text-[10px]">{role.id}</span>
              </label>
            );
          })}
        </div>
        <p className="text-[10px] text-slate-400 leading-snug">
          Automatically syncs with the Role Permissions tab.
        </p>
      </div>
    );
  };

  // Reusable Individual User Share checklist for Add / Edit Page forms
  const renderUserShareSelectionField = (
    selectedUserIds,
    onChangeUserIds,
    titleText = 'Share With Individual Users (Optional)'
  ) => {
    const selected = Array.isArray(selectedUserIds) ? selectedUserIds : [];
    return (
      <div className="p-3 rounded-2xl bg-indigo-50/50 border border-indigo-200/80 space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="font-bold text-slate-700 flex items-center gap-1.5 text-xs">
            <Users className="w-3.5 h-3.5 text-indigo-600" />
            <span>{titleText}</span>
          </span>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-indigo-800 border border-indigo-200">
            {selected.length > 0 ? `${selected.length} Shared` : 'None'}
          </span>
        </div>
        {nonAdminUsersList.length === 0 ? (
          <p className="text-[10px] text-slate-400">No non-admin users available yet.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pt-0.5">
            {nonAdminUsersList.map((u) => {
              const isChecked = selected.includes(u.id);
              const label = u.displayName || u.email || u.phone || u.id;
              return (
                <label
                  key={u.id}
                  title={`${label}${u.email ? ` (${u.email})` : ''} · Role: ${u.role || 'MEM'}`}
                  className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition select-none ${
                    isChecked
                      ? 'bg-indigo-700 text-white border-indigo-700 shadow-2xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => {
                      const next = isChecked
                        ? selected.filter((id) => id !== u.id)
                        : [...selected, u.id];
                      onChangeUserIds(next);
                    }}
                    className="sr-only"
                  />
                  <span className="truncate max-w-[140px]">{label}</span>
                  <span className={`text-[9px] font-mono ${isChecked ? 'text-indigo-100' : 'text-slate-400'}`}>
                    {u.role || 'MEM'}
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  // Shared Role & Individual User Access badge button for pages and Services & Portals
  const renderRoleBadgeButton = (
    allowedIds,
    onClick,
    compact = false,
    itemLabel = 'page',
    directUserCount = 0
  ) => {
    const total = rolesList.length;
    const isAll = total > 0 && allowedIds.length === total;
    const labelText = isAll
      ? 'All Roles'
      : allowedIds.length === 0
      ? 'No Roles'
      : compact
      ? `${allowedIds.length}/${total}`
      : `${allowedIds.length}/${total} Roles`;

    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        title={
          (isAll
            ? `All roles can access this ${itemLabel}.`
            : `Permitted roles: ${allowedIds.join(', ') || 'None'}.`) +
          (directUserCount > 0 ? ` Directly shared with ${directUserCount} user(s).` : '') +
          ' Click to manage Roles & Users.'
        }
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border transition cursor-pointer shrink-0 ${
          isAll
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
            : allowedIds.length > 0
            ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
            : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
        }`}
      >
        <ShieldCheck className="w-3 h-3 shrink-0" />
        <span>{labelText}</span>
        {directUserCount > 0 && (
          <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-indigo-600 text-white text-[9px] font-extrabold">
            +{directUserCount}{compact ? 'U' : directUserCount === 1 ? ' User' : ' Users'}
          </span>
        )}
      </button>
    );
  };

  // Clickable Role & User Access status pill for each page row/card/table cell
  const renderPageRoleBadge = (page, cat, compact = false) => {
    const catSlug = cat?.categorySlug || page?.categorySlug || 'home';
    const allowedIds = getAllowedRoleIdsForPage(catSlug, page.pageSlug);
    const directUserCount = getDirectSharedUserIdsForPage(catSlug, page.pageSlug).length;
    return renderRoleBadgeButton(
      allowedIds,
      () => handleOpenPageRoleModal(page, cat),
      compact,
      'page',
      directUserCount
    );
  };

  const renderServiceRoleBadge = (app, compact = false) => {
    const allowedIds = getAllowedRoleIdsForService(app.slug);
    const directUserCount = getDirectSharedUserIdsForService(app.slug).length;
    return renderRoleBadgeButton(
      allowedIds,
      () => handleOpenServiceRoleModal(app),
      compact,
      'portal',
      directUserCount
    );
  };

  // Cycle guard: check if candidateSlug is ancestorSlug or inside ancestorSlug's subtree
  const isDescendantPage = (catSlug, candidateSlug, ancestorSlug) => {
    if (!candidateSlug || !ancestorSlug) return false;
    const lowCandidate = candidateSlug.toLowerCase();
    const lowAncestor = ancestorSlug.toLowerCase();
    if (lowCandidate === lowAncestor) return true;
    const pages = fullPortalStructure.find((c) => c.categorySlug === catSlug)?.pages || [];
    const queue = [lowAncestor];
    const visited = new Set([lowAncestor]);
    while (queue.length > 0) {
      const curr = queue.shift();
      for (const p of pages) {
        if ((p.parentPageSlug || '').toLowerCase() === curr) {
          const pLow = (p.pageSlug || '').toLowerCase();
          if (pLow === lowCandidate) return true;
          if (pLow && !visited.has(pLow)) {
            visited.add(pLow);
            queue.push(pLow);
          }
        }
      }
    }
    return false;
  };

  // Build hierarchical indented Parent Page options for unlimited folder depth
  const getHierarchicalParentOptions = (catSlug, excludeSlug = null) => {
    const pages = fullPortalStructure.find((c) => c.categorySlug === catSlug)?.pages || [];
    const excludeLow = excludeSlug ? excludeSlug.toLowerCase() : null;
    const pageSet = new Set(pages.map((p) => (p.pageSlug || '').toLowerCase()));
    const roots = pages.filter(
      (p) => !p.parentPageSlug || !pageSet.has((p.parentPageSlug || '').toLowerCase())
    );
    const result = [];
    const visited = new Set();

    const walk = (nodes, depth) => {
      for (const node of nodes) {
        const low = (node.pageSlug || '').toLowerCase();
        if (!low || visited.has(low)) continue;
        if (excludeLow && (low === excludeLow || isDescendantPage(catSlug, low, excludeLow))) {
          continue;
        }
        visited.add(low);
        result.push({ page: node, depth });
        const children = pages.filter((p) => (p.parentPageSlug || '').toLowerCase() === low);
        if (children.length > 0) {
          walk(children, depth + 1);
        }
      }
    };
    walk(roots, 0);
    return result;
  };

  // Unlimited recursive folder tree renderer for Grouped Portal Pages view
  // Drag and drop: reorder up/down between siblings, move across categories, nest inside, or promote to root
  const handleReorderPageDrop = async (
    dragged,
    targetCategorySlug,
    targetPage,
    position,
    allCatPages = []
  ) => {
    if (!dragged || !dragged.pageSlug || !targetPage || !targetPage.pageSlug) return;
    const draggedSlugLow = dragged.pageSlug.toLowerCase();
    const targetSlugLow = targetPage.pageSlug.toLowerCase();
    if (draggedSlugLow === targetSlugLow) return;

    if (position === 'inside') {
      await handleMovePage(dragged, targetCategorySlug, targetPage.pageSlug);
      return;
    }

    const targetParentSlug = targetPage.parentPageSlug || null;
    const targetParentLow = (targetParentSlug || '').toLowerCase();
    const draggedParentLow = (dragged.parentPageSlug || '').toLowerCase();
    const sameCategory =
      (dragged.currentCategorySlug || '').toLowerCase() ===
      (targetCategorySlug || '').toLowerCase();
    const sameParent = draggedParentLow === targetParentLow;

    if (targetParentLow && isDescendantPage(targetCategorySlug, targetParentLow, draggedSlugLow)) {
      showFeedback('error', 'Cannot move a folder inside one of its own child folders.');
      return;
    }

    try {
      // If moving from another category or another parent/depth, update the page record first
      if (!sameCategory || !sameParent) {
        await handleMovePage(dragged, targetCategorySlug, targetParentSlug);
      }

      // Compute sibling list in target category + parent
      const siblings = allCatPages
        .filter((item) => {
          const pLow = (item.parentPageSlug || '').toLowerCase();
          return pLow === targetParentLow && (item.pageSlug || '').toLowerCase() !== draggedSlugLow;
        })
        .map((item) => item.pageSlug);

      const targetIdx = siblings.findIndex((s) => (s || '').toLowerCase() === targetSlugLow);
      const insertAt =
        targetIdx === -1
          ? siblings.length
          : position === 'before'
            ? targetIdx
            : targetIdx + 1;
      siblings.splice(insertAt, 0, dragged.pageSlug);

      if (targetParentSlug && typeof saveSubpageOrder === 'function') {
        await saveSubpageOrder(targetCategorySlug, targetParentSlug, siblings);
      } else if (typeof savePageOrder === 'function') {
        await savePageOrder(targetCategorySlug, siblings);
      }

      showFeedback(
        'success',
        `Reordered "${dragged.titleEn || dragged.title}" ${position} "${targetPage.titleEn || targetPage.title}"!`
      );
    } catch (err) {
      showFeedback('error', 'Failed to reorder page: ' + (err?.message || err));
    }
  };

  const renderFolderTreeRows = (nodes, allCatPages, cat, depth = 0, visited = new Set()) => {
    return nodes.map((p, idx) => {
      const lowSlug = (p.pageSlug || '').toLowerCase();
      if (!lowSlug || visited.has(lowSlug)) return null;
      const nextVisited = new Set(visited);
      nextVisited.add(lowSlug);

      const childNodes = allCatPages.filter(
        (child) => (child.parentPageSlug || '').toLowerCase() === lowSlug
      );
      const articleCount = contentsList.filter(
        (c) =>
          c.pageSlug === p.pageSlug ||
          (Array.isArray(c.targetPages) && c.targetPages.includes(p.pageSlug))
      ).length;
      const isBeingDraggedOver = dragOverPageSlug === p.pageSlug;
      const isFolderCollapsed = Boolean(collapsedFolderNodes[p.pageSlug]);
      const indentPx = 14 + depth * 20;

      const iconBgClass =
        depth === 0
          ? 'w-7 h-7 rounded-lg bg-[#071B3B] text-[#F4B942]'
          : depth === 1
          ? 'w-6 h-6 rounded-md bg-amber-100 text-amber-800'
          : depth === 2
          ? 'w-5 h-5 rounded bg-purple-100 text-purple-700'
          : 'w-5 h-5 rounded bg-indigo-100 text-indigo-700';

      return (
        <div key={p.pageSlug}>
          <div
            draggable={true}
            onDragStart={(e) => {
              e.stopPropagation();
              e.dataTransfer.setData('text/plain', p.pageSlug);
              setDraggedPage({ ...p, currentCategorySlug: cat.categorySlug });
            }}
            onDragEnd={() => {
              setDraggedPage(null);
              setDragOverCategory(null);
              setDragOverPageSlug(null);
              setDragDropPosition('inside');
            }}
            onDragOver={(e) => {
              if (draggedPage && draggedPage.pageSlug !== p.pageSlug) {
                e.preventDefault();
                e.stopPropagation();
                const rect = e.currentTarget.getBoundingClientRect();
                const relY = (e.clientY - rect.top) / Math.max(1, rect.height);
                const pos = relY < 0.28 ? 'before' : relY > 0.72 ? 'after' : 'inside';
                setDragOverPageSlug(p.pageSlug);
                setDragDropPosition(pos);
              }
            }}
            onDragLeave={() => {
              if (dragOverPageSlug === p.pageSlug) {
                setDragOverPageSlug(null);
                setDragDropPosition('inside');
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const pos = dragOverPageSlug === p.pageSlug ? dragDropPosition : 'inside';
              if (draggedPage && draggedPage.pageSlug !== p.pageSlug) {
                handleReorderPageDrop(draggedPage, cat.categorySlug, p, pos, allCatPages);
              }
              setDragOverPageSlug(null);
              setDragDropPosition('inside');
              setDraggedPage(null);
            }}
            style={{ paddingLeft: `${indentPx}px` }}
            className={`flex items-center gap-2.5 pr-4 py-2 group hover:bg-slate-50/90 transition cursor-grab active:cursor-grabbing ${
              depth > 0 ? 'border-t border-slate-50' : ''
            } ${
              isBeingDraggedOver && dragDropPosition === 'inside'
                ? 'bg-amber-50 ring-inset ring-2 ring-amber-400'
                : isBeingDraggedOver && dragDropPosition === 'before'
                  ? 'border-t-2 border-t-amber-500 bg-amber-50/40'
                  : isBeingDraggedOver && dragDropPosition === 'after'
                    ? 'border-b-2 border-b-amber-500 bg-amber-50/40'
                    : ''
            }`}
          >
            {/* Tree connector / collapse chevron */}
            <div className="shrink-0 flex items-center gap-1">
              <GripVertical className="w-3 h-3 text-slate-300 group-hover:text-amber-500 transition" />
              {depth > 0 && (
                <div
                  className={`w-3.5 border-t-2 border-l-2 h-2.5 mt-0.5 rounded-tl-sm ${
                    depth === 1
                      ? 'border-amber-200'
                      : depth === 2
                      ? 'border-purple-200'
                      : 'border-indigo-200'
                  }`}
                />
              )}
              {childNodes.length > 0 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCollapsedFolderNodes((prev) => ({
                      ...prev,
                      [p.pageSlug]: !prev[p.pageSlug],
                    }));
                  }}
                  title={isFolderCollapsed ? 'Expand sub-folders' : 'Collapse sub-folders'}
                  className="p-0.5 rounded hover:bg-slate-200/70 text-slate-400 hover:text-slate-700 cursor-pointer transition"
                >
                  {isFolderCollapsed ? (
                    <ChevronRight className="w-3 h-3" />
                  ) : (
                    <ChevronDown className="w-3 h-3" />
                  )}
                </button>
              )}
            </div>

            {/* Folder / Page Icon */}
            <div className={`${iconBgClass} flex items-center justify-center shrink-0 shadow-2xs`}>
              <PortalIcon
                name={p.iconName || (childNodes.length > 0 ? 'Folder' : 'FileText')}
                className={depth === 0 ? 'w-3.5 h-3.5' : depth === 1 ? 'w-3 h-3' : 'w-2.5 h-2.5'}
              />
            </div>

            {/* Title & meta */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className={`truncate ${
                    depth === 0
                      ? 'text-xs font-bold text-slate-900'
                      : depth === 1
                      ? 'text-[11px] font-semibold text-slate-800'
                      : 'text-[11px] font-medium text-slate-700'
                  }`}
                >
                  {p.titleEn || p.title}
                </span>
                {depth >= 2 && (
                  <span className="text-[8.5px] font-bold px-1 py-0.2 rounded bg-slate-100 text-slate-500 border border-slate-200 font-mono">
                    L{depth + 1}
                  </span>
                )}
                {p.isCustom && depth === 0 && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                    Custom
                  </span>
                )}
                {childNodes.length > 0 && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center gap-0.5">
                    <FolderTree className="w-2.5 h-2.5" />
                    {childNodes.length} sub
                  </span>
                )}
                <span className="text-[9px] text-slate-400 font-mono truncate">
                  /{p.pageSlug}
                </span>
              </div>
              {articleCount > 0 && (
                <span className="text-[9px] text-slate-400">{articleCount} articles</span>
              )}
            </div>

            {/* Role Access Pill (Always visible) */}
            <div className="shrink-0">
              {renderPageRoleBadge(p, cat, depth > 0)}
            </div>

            {/* Actions on EVERY folder depth (Open, Add child, Edit, Delete) */}
            <div className="flex items-center gap-1 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition shrink-0">
              <Link
                to={`/page/${cat.categorySlug}/${p.pageSlug}`}
                title="Open Page"
                className="p-1 rounded-lg text-slate-400 hover:text-[#0F294A] hover:bg-slate-100 transition"
              >
                <ExternalLink className={depth === 0 ? 'w-3.5 h-3.5' : 'w-3 h-3'} />
              </Link>
              <button
                type="button"
                onClick={() => handleOpenAddSubPageModal(cat.categorySlug, p.pageSlug)}
                title="Add child"
                className="p-1 rounded-lg text-indigo-500 sm:text-slate-400 hover:text-indigo-700 hover:bg-indigo-50 transition cursor-pointer"
              >
                <FolderTree className={depth === 0 ? 'w-3.5 h-3.5' : 'w-3 h-3'} />
              </button>
              <button
                type="button"
                onClick={() => handleOpenEditPage(p, cat)}
                title="Edit"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer"
              >
                <Pencil className={depth === 0 ? 'w-3.5 h-3.5' : 'w-3 h-3'} />
              </button>
              <button
                type="button"
                onClick={() => handleDeletePage(p, cat)}
                title="Delete"
                className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
              >
                <Trash2 className={depth === 0 ? 'w-3.5 h-3.5' : 'w-3 h-3'} />
              </button>
            </div>
          </div>

          {/* Unlimited recursive child folders */}
          {childNodes.length > 0 &&
            !isFolderCollapsed &&
            renderFolderTreeRows(childNodes, allCatPages, cat, depth + 1, nextVisited)}
        </div>
      );
    });
  };

  return (
    <div className="bg-[#F8FAFC] font-sans text-slate-800 pb-20 selection:bg-amber-200 selection:text-[#0F294A]">
      {/* 1. Top Header Banner */}
      <section className="bg-white text-slate-900 pt-8 pb-14 px-4 sm:px-6 lg:px-8 border-b border-slate-200">
        <div className="w-full max-w-[1720px] mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-50 text-[#92400E] border border-amber-200 text-xs font-semibold uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5 text-[#9A6B16]" />
              <span>Administrative Central Console</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#0F294A] tracking-tight font-serif">
              Administration & Governance
            </h1>
            <p className="text-slate-600 text-xs sm:text-sm max-w-2xl">
              Approve new users, assign ministerial roles, manage website navigation, publish rich articles, manage photo galleries, and post announcements.
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setDriveScriptUrlInput(driveConfig.appsScriptUrl || '');
                setIsDriveModalOpen(true);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition border shadow-2xs cursor-pointer ${
                driveConfig.appsScriptUrl
                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 hover:bg-amber-100 text-[#92400E] border-amber-200'
              }`}
              title={`Configure uploads to ${SNI_DRIVE_OWNER_EMAIL} Drive -> ${SNI_DRIVE_ROOT_FOLDER}`}
            >
              <Folder className="w-4 h-4" />
              <span>
                Drive: {SNI_DRIVE_ROOT_FOLDER}{' '}
                {driveConfig.appsScriptUrl ? '(Connected)' : '(Setup)'}
              </span>
            </button>
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-[#0F294A] text-xs font-bold transition border border-slate-200 shadow-2xs"
            >
              <Eye className="w-4 h-4 text-[#9A6B16]" />
              <span>View Public Website</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Main Navigation Tabs */}
      <div className="w-full max-w-[1720px] mx-auto px-3 sm:px-6 md:px-8 lg:px-12 -mt-7">
        <div className="bg-white border border-slate-200 rounded-2xl p-1.5 shadow-sm flex flex-wrap items-center gap-1.5">
          {/* Tab 1: Users & Approvals */}
          <button
            onClick={() => handleTabChange('users')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer shrink-0 ${
              activeTab === 'users'
                ? 'bg-[#0F294A] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F294A]'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Users & Approvals</span>
            {pendingUsersCount > 0 && (
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  handleTabChange('users');
                  setShowPendingPopup(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    handleTabChange('users');
                    setShowPendingPopup(true);
                  }
                }}
                title="Open Pending Approvals Popup"
                className="px-2 py-0.5 rounded-full bg-rose-500 hover:bg-rose-600 text-white font-mono text-[10px] animate-pulse cursor-pointer"
              >
                {pendingUsersCount} pending
              </span>
            )}
          </button>

          {/* Tab 2: Pages & Menus */}
          <button
            onClick={() => handleTabChange('pages')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer shrink-0 ${
              activeTab === 'pages'
                ? 'bg-[#0F294A] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F294A]'
            }`}
          >
            <FolderTree className="w-4 h-4" />
            <span>Categories & Pages</span>
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
              activeTab === 'pages' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
            }`}>
              {customPagesList.length}
            </span>
          </button>

          {/* Tab 3: Articles & Contents */}
          <button
            onClick={() => handleTabChange('contents')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer shrink-0 ${
              activeTab === 'contents'
                ? 'bg-[#0F294A] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F294A]'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Articles & Content</span>
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
              activeTab === 'contents' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
            }`}>
              {contentsList.length}
            </span>
          </button>

          {/* Tab 4: Photo Gallery & Banners */}
          <button
            onClick={() => handleTabChange('photos')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer shrink-0 ${
              activeTab === 'photos'
                ? 'bg-[#0F294A] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F294A]'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>Photos & Banners</span>
          </button>

          {/* Tab 5: Announcements */}
          <button
            onClick={() => handleTabChange('announcements')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer shrink-0 ${
              activeTab === 'announcements'
                ? 'bg-[#0F294A] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F294A]'
            }`}
          >
            <Megaphone className="w-4 h-4" />
            <span>Announcements</span>
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
              activeTab === 'announcements' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
            }`}>
              {announcements.length}
            </span>
          </button>

          {/* Tab 6: SNI Studio */}
          <button
            onClick={() => handleTabChange('studio')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer shrink-0 ${
              activeTab === 'studio'
                ? 'bg-[#0F294A] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F294A]'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>Studio</span>
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border ${
              activeTab === 'studio'
                ? 'bg-[#F4B942]/20 text-[#F4B942] border-[#F4B942]/40'
                : 'bg-amber-50 text-[#92400E] border-amber-200'
            }`}>
              PRO
            </span>
          </button>

          {/* Tab 7: Role Management */}
          <button
            onClick={() => handleTabChange('roles')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer shrink-0 ${
              activeTab === 'roles'
                ? 'bg-[#0F294A] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F294A]'
            }`}
          >
            <KeyRound className="w-4 h-4" />
            <span>Role</span>
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
              activeTab === 'roles' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
            }`}>
              {rolesList.length}
            </span>
          </button>
          {/* Tab 8: Notification Centre */}
          <button
            onClick={() => handleTabChange('notifications')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer shrink-0 ${
              activeTab === 'notifications'
                ? 'bg-[#0F294A] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F294A]'
            }`}
          >
            <Bell className="w-4 h-4" />
            <span>Notifications</span>
          </button>
        </div>
      </div>

      {/* 3. Feedback Banner */}
      <div className="w-full max-w-[1720px] mx-auto px-3 sm:px-6 md:px-8 lg:px-12 mt-6">
        {statusMessage.text && (
          <div
            className={`p-4 rounded-2xl flex items-center gap-3 text-xs sm:text-sm font-bold border animate-in fade-in duration-150 ${
              statusMessage.type === 'error'
                ? 'bg-rose-50 text-rose-800 border-rose-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
          >
            {statusMessage.type === 'error' ? (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}
      </div>

      {/* 4. Tab Panels */}
      <main className="w-full max-w-[1720px] mx-auto px-3 sm:px-6 md:px-8 lg:px-12 mt-6">
        {/* ======================================================== */}
        {/* TAB 1: USERS & APPROVALS                                 */}
        {/* ======================================================== */}
        {activeTab === 'users' && (
          <div className="space-y-6">
            <AdminDownloadPolicyCard />
            {/* Top Toolbar: Filters & Search */}
            <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'all', label: `All Users (${usersList.length})` },
                  { id: 'pending', label: `Pending Approvals (${pendingUsersCount})` },
                  { id: 'approved', label: 'Approved Members' },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setUserStatusFilter(f.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                      userStatusFilter === f.id
                        ? 'bg-[#0F294A] text-[#F4B942] shadow-sm'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => setShowPendingPopup(true)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold shadow-sm transition cursor-pointer ${
                    pendingUsersCount > 0
                      ? 'bg-rose-600 hover:bg-rose-700 text-white'
                      : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200'
                  }`}
                >
                  <Clock className="w-4 h-4" />
                  <span>Pending Popup ({pendingUsersCount})</span>
                </button>

                {pendingUsersCount > 0 && (
                  <button
                    type="button"
                    onClick={handleApproveAllPending}
                    disabled={loading}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Approve All ({pendingUsersCount})</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearchTerm}
                    onChange={(e) => setUserSearchTerm(e.target.value)}
                    placeholder="Search name, email, phone, ID..."
                    className="pl-9 pr-4 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs w-48 sm:w-56 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
                <select
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value)}
                  aria-label="Filter by role"
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-500/20 cursor-pointer"
                >
                  <option value="all">All Roles</option>
                  {rolesList.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.nameEn || r.name || r.id}
                    </option>
                  ))}
                </select>
                <select
                  value={userSortBy}
                  onChange={(e) => setUserSortBy(e.target.value)}
                  aria-label="Sort users"
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-500/20 cursor-pointer"
                >
                  <option value="newest">Sort: Newest Joined</option>
                  <option value="oldest">Sort: Oldest Joined</option>
                  <option value="name_asc">Sort: Name (A → Z)</option>
                  <option value="name_desc">Sort: Name (Z → A)</option>
                  <option value="role">Sort: Role</option>
                  <option value="status">Sort: Status</option>
                </select>
              </div>
            </div>

            {/* Users Table */}
            <div className="bg-white rounded-3xl border border-slate-200/90 overflow-hidden shadow-sm">
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#0F294A]">
                    Registered User Accounts & Approvals
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Click "Approve" to activate a user account and select their ministerial role.
                  </p>
                </div>
                <button
                  onClick={fetchUsers}
                  className="p-2 text-slate-500 hover:text-[#0F294A] hover:bg-slate-100 rounded-xl transition"
                  title="Refresh User List"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 uppercase font-bold text-[10px] tracking-wider border-b border-slate-200">
                    <tr>
                      <th
                        onClick={() => setUserSortBy((s) => (s === 'name_asc' ? 'name_desc' : 'name_asc'))}
                        className="py-3 px-5 cursor-pointer hover:text-[#0F294A] select-none"
                        title="Click to sort by name"
                      >
                        Full Name & ID {userSortBy === 'name_asc' ? '↑' : userSortBy === 'name_desc' ? '↓' : ''}
                      </th>
                      <th className="py-3 px-4">Contact (Email / Phone)</th>
                      <th
                        onClick={() => setUserSortBy((s) => (s === 'newest' ? 'oldest' : 'newest'))}
                        className="py-3 px-4 cursor-pointer hover:text-[#0F294A] select-none whitespace-nowrap"
                        title="Click to sort by joined date"
                      >
                        Joined Date & Time {userSortBy === 'newest' ? '↓' : userSortBy === 'oldest' ? '↑' : ''}
                      </th>
                      <th className="py-3 px-4">Approval Status</th>
                      <th className="py-3 px-4">Ministerial Role</th>
                      <th className="py-3 px-4">Password</th>
                      <th className="py-3 px-4">Temp Pass (123456 - 3h)</th>
                      <th className="py-3 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-slate-400 font-medium">
                          No users found matching current filter.
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((u) => {
                        const isUserAdmin = isAdminAccount(u, u);
                        const isApproved = isUserApproved(u);
                        const isRevoked = u.status === 'revoked';
                        const isRejected = u.status === 'rejected';
                        const isPending = isUserPending(u);
                        const joinedInfo = formatUserDateTime(getUserJoinedMs(u));
                        const lastLoginMs = parseUserTimestamp(u.lastLoginAt || u.lastSignInAt || u.metadata?.lastSignInTime);
                        const lastLoginInfo = lastLoginMs ? formatUserDateTime(lastLoginMs) : null;

                        const isTempPassActive =
                          u.tempPassword === '123456' &&
                          u.tempPasswordExpiresAt &&
                          new Date(u.tempPasswordExpiresAt) > new Date();

                        return (
                          <tr key={u.id} className="hover:bg-slate-50 transition">
                            {/* Full Name & User ID */}
                            <td className="py-4 px-5">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-[#0F294A] text-[#F4B942] font-bold flex items-center justify-center shrink-0 text-xs">
                                  {(u.displayName || u.email || 'U')[0].toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-bold text-slate-900 truncate">
                                    {u.displayName || 'Unnamed User'}
                                  </div>
                                  <div className="text-[10px] text-slate-400 font-mono truncate">
                                    ID: {u.id || u.userId}
                                  </div>
                                  {!isUserAdmin && Array.isArray(u.sharedAccess) && u.sharedAccess.length > 0 && (
                                    <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[9.5px] font-bold">
                                      <Users className="w-2.5 h-2.5" />
                                      {Array.from(new Set(u.sharedAccess.map((x) => x.split('/').pop()))).length} Direct Shares
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>

                            {/* Contact: Email & Phone */}
                            <td className="py-4 px-4">
                              <div className="text-xs text-slate-800 font-medium truncate">
                                {u.phone || u.contact || u.email || 'No contact'}
                              </div>
                              <div className="text-[11px] text-slate-500 font-mono">
                                {u.email && u.phone ? `Email: ${u.email}` : ''}
                              </div>
                              <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                                {u.phoneVerified || (u.phone && (u.contactVerified || u.isVerified)) ? (
                                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                                    <Check className="w-2.5 h-2.5 text-emerald-600" />
                                    <span>Phone Verified</span>
                                  </span>
                                ) : u.emailVerified || u.role === 'admin' || u.role === 'ADMIN' ? (
                                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                                    <Check className="w-2.5 h-2.5 text-emerald-600" />
                                    <span>Verified</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold" title="Applicant must verify their phone or email before approval">
                                    <Clock className="w-2.5 h-2.5 text-amber-600" />
                                    <span>Unverified</span>
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Joined Date, Time & Extra Account Details */}
                            <td className="py-4 px-4 whitespace-nowrap">
                              <div className="font-bold text-slate-800 text-[11px]">
                                {joinedInfo.date}
                              </div>
                              {joinedInfo.time && (
                                <div className="text-[10.5px] text-slate-500 font-mono">
                                  {joinedInfo.time}
                                </div>
                              )}
                              {lastLoginInfo && (
                                <div className="text-[9.5px] text-slate-400 mt-0.5" title="Last sign-in">
                                  Last: {lastLoginInfo.date} {lastLoginInfo.time}
                                </div>
                              )}
                              {u.authProvider && (
                                <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[9px] font-bold uppercase">
                                  {u.authProvider}
                                </span>
                              )}
                            </td>

                            {/* Approval Status */}
                            <td className="py-4 px-4">
                              {isApproved ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold uppercase tracking-wider">
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  <span>Approved</span>
                                </span>
                              ) : isRevoked ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-800 border border-rose-200 text-[10px] font-bold uppercase tracking-wider">
                                  <UserX className="w-3 h-3 text-rose-600" />
                                  <span>Revoked</span>
                                </span>
                              ) : isRejected ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold uppercase tracking-wider">
                                  <X className="w-3 h-3 text-rose-500" />
                                  <span>Rejected</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-300 text-[10px] font-bold uppercase tracking-wider animate-pulse">
                                  <Clock className="w-3 h-3 text-amber-600" />
                                  <span>Pending Approval</span>
                                </span>
                              )}
                            </td>

                            {/* Role Selector */}
                            <td className="py-4 px-4">
                              <select
                                value={u.role || ''}
                                onChange={(e) => handleChangeUserRole(u.id, e.target.value)}
                                disabled={updatingUserId === u.id}
                                className="p-1.5 rounded-lg border border-slate-300 bg-white font-bold text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20 cursor-pointer"
                              >
                                <option value="" disabled>Select Role</option>
                                {rolesList.map((r) => (
                                  <option key={r.id} value={r.id}>
                                    {r.nameEn || r.name || r.id}
                                  </option>
                                ))}
                                {u.role && !rolesList.find((r) => r.id === u.role) && (
                                  <option value={u.role}>
                                    {u.role}
                                  </option>
                                )}
                              </select>
                            </td>

                            {/* Password */}
                            <td className="py-4 px-4 font-mono text-xs text-slate-700">
                              {u.password || '—'}
                            </td>

                            {/* Temporary Password Status */}
                            <td className="py-4 px-4">
                              {isTempPassActive ? (
                                <div>
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-mono font-bold text-[10px]">
                                    <Lock className="w-3 h-3 text-amber-600" />
                                    <span>123456</span>
                                  </span>
                                  <div className="text-[10px] text-amber-700 font-semibold mt-0.5">
                                    Expires {new Date(u.tempPasswordExpiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-[11px] text-slate-400">Regular</span>
                              )}
                            </td>

                            {/* Actions: Approve / Revoke / Reset Temp Pass (3h) / Delete */}
                            <td className="py-4 px-5 text-right">
                              <div className="flex items-center justify-end gap-1.5 flex-wrap">
                                {!isApproved && (
                                  <button
                                    onClick={() => handleApproveUser(u.id, u.role || 'member')}
                                    disabled={updatingUserId === u.id}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] shadow-xs transition cursor-pointer"
                                    title="Approve User"
                                  >
                                    <Check className="w-3 h-3" />
                                    <span>Approve</span>
                                  </button>
                                )}

                                {isApproved && !isUserAdmin && (
                                  <button
                                    onClick={() => handleRevokeUser(u.id)}
                                    disabled={updatingUserId === u.id}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] border border-rose-200 transition cursor-pointer"
                                    title="Revoke access"
                                  >
                                    <UserX className="w-3 h-3 text-rose-600" />
                                    <span>Revoke</span>
                                  </button>
                                )}

                                <button
                                  onClick={() => handleResetTempPassword(u.id, u.email)}
                                  disabled={updatingUserId === u.id}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-[11px] border border-amber-300 transition cursor-pointer"
                                  title="Reset password to 123456 valid for 3 hours"
                                >
                                  <KeyRound className="w-3 h-3 text-amber-600" />
                                  <span>Reset 123456 (3h)</span>
                                </button>

                                {!isUserAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenUserShareModal(u)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[11px] border border-indigo-200 transition cursor-pointer"
                                    title="Share individual pages, categories, or portals with this user"
                                  >
                                    <Users className="w-3 h-3 text-indigo-600" />
                                    <span>Share Access</span>
                                  </button>
                                )}

                                {!isUserAdmin && (
                                  <button
                                    onClick={() => handleDeleteUser(u.id)}
                                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                                    title="Delete User Record"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* MODAL: SHARE CONTENT WITH INDIVIDUAL USER */}
            {userAccessModal && (
              <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
                <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
                  <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/80">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0">
                        <Users className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-[#0F294A] truncate">
                          Individual Access & Share: {userAccessModal.user.displayName || userAccessModal.user.email}
                        </h3>
                        <p className="text-[11px] text-slate-400 font-mono truncate">
                          {userAccessModal.user.email || userAccessModal.user.phone || userAccessModal.user.id} · Role: {userAccessModal.user.role || 'MEM'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setUserAccessModal(null)}
                      className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="p-5 overflow-y-auto space-y-4 text-xs flex-1">
                    <p className="text-[11px] text-slate-500">
                      Select specific Services & Portals, Categories, or Pages to share directly with this user (in addition to permissions granted by their role).
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="relative flex-1 min-w-[200px]">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={userAccessModal.search}
                          onChange={(e) =>
                            setUserAccessModal((prev) =>
                              prev ? { ...prev, search: e.target.value } : prev
                            )
                          }
                          placeholder="Search portals, categories or pages..."
                          className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setUserAccessModal((prev) => (prev ? { ...prev, sharedItems: [] } : prev))
                        }
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] cursor-pointer transition"
                      >
                        Clear All Direct Shares
                      </button>
                    </div>

                    {/* Services & Portals for User */}
                    <div className="border border-indigo-200 rounded-2xl overflow-hidden bg-white">
                      <div className="p-3 bg-indigo-50/70 flex items-center justify-between">
                        <span className="font-extrabold text-xs text-slate-800 flex items-center gap-2">
                          <LayoutGrid className="w-4 h-4 text-indigo-600" />
                          <span>Services & Portals</span>
                        </span>
                        <span className="text-[10px] font-bold text-indigo-700">
                          {ECOSYSTEM_APPS.filter((a) => userAccessModal.sharedItems.includes(`service:${a.slug}`)).length} / {ECOSYSTEM_APPS.length} shared
                        </span>
                      </div>
                      <div className="p-3 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                        {ECOSYSTEM_APPS.filter((app) => {
                          const q = userAccessModal.search.trim().toLowerCase();
                          return !q || app.name.toLowerCase().includes(q) || app.slug.toLowerCase().includes(q);
                        }).map((app) => {
                          const key = `service:${app.slug}`;
                          const isChecked =
                            userAccessModal.sharedItems.includes('*') ||
                            userAccessModal.sharedItems.includes('service:*') ||
                            userAccessModal.sharedItems.includes(key);
                          return (
                            <label
                              key={app.slug}
                              className={`flex items-center gap-2 p-2 rounded-xl border cursor-pointer transition ${
                                isChecked
                                  ? 'bg-indigo-50 border-indigo-400 text-[#071B3B] font-bold'
                                  : 'bg-slate-50/60 border-slate-200 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setUserAccessModal((prev) => {
                                    if (!prev) return prev;
                                    let next = computeUpdatedAllowedCategoriesForService(
                                      prev.sharedItems,
                                      app.slug,
                                      checked
                                    );
                                    return { ...prev, sharedItems: next };
                                  });
                                }}
                                className="rounded text-indigo-700 cursor-pointer"
                              />
                              <span className="truncate text-xs">{app.name}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    {/* Categories & Pages for User */}
                    <div className="space-y-2.5">
                      {fullPortalStructure.map((cat) => {
                        const q = userAccessModal.search.trim().toLowerCase();
                        const matchedPages = (cat.pages || []).filter((p) => {
                          if (!q) return true;
                          return (
                            (p.titleEn || p.title || '').toLowerCase().includes(q) ||
                            (p.pageSlug || '').toLowerCase().includes(q) ||
                            (cat.titleEn || '').toLowerCase().includes(q)
                          );
                        });
                        if (matchedPages.length === 0 && q) return null;
                        const catChecked =
                          userAccessModal.sharedItems.includes('*') ||
                          userAccessModal.sharedItems.includes(cat.categorySlug);

                        return (
                          <div key={cat.categorySlug} className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
                            <div className="p-2.5 bg-slate-50 flex items-center justify-between gap-2">
                              <label className="flex items-center gap-2 font-bold text-xs text-slate-800 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={catChecked}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    const pageSlugs = (cat.pages || []).map((p) => p.pageSlug);
                                    const comboSlugs = (cat.pages || []).map((p) => `${cat.categorySlug}/${p.pageSlug}`);
                                    const removeSet = new Set([cat.categorySlug, ...pageSlugs, ...comboSlugs]);
                                    setUserAccessModal((prev) => {
                                      if (!prev) return prev;
                                      let curr = [...prev.sharedItems];
                                      if (checked) {
                                        curr = Array.from(new Set([...curr, cat.categorySlug, ...pageSlugs, ...comboSlugs]));
                                      } else {
                                        curr = curr.filter((x) => !removeSet.has(x) && x !== '*');
                                      }
                                      return { ...prev, sharedItems: curr };
                                    });
                                  }}
                                  className="rounded text-[#0F294A] cursor-pointer"
                                />
                                <span>{cat.titleEn}</span>
                              </label>
                              <span className="text-[10px] text-slate-400 font-mono">/{cat.categorySlug}</span>
                            </div>
                            <div className="p-2.5 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5 border-t border-slate-100">
                              {matchedPages.map((p) => {
                                const pChecked =
                                  userAccessModal.sharedItems.includes('*') ||
                                  userAccessModal.sharedItems.includes(cat.categorySlug) ||
                                  userAccessModal.sharedItems.includes(p.pageSlug) ||
                                  userAccessModal.sharedItems.includes(`${cat.categorySlug}/${p.pageSlug}`);
                                return (
                                  <label
                                    key={p.pageSlug}
                                    className={`flex items-center gap-2 p-2 rounded-xl border text-[11px] cursor-pointer transition ${
                                      pChecked
                                        ? 'bg-amber-50/90 border-amber-300 text-[#071B3B] font-bold'
                                        : 'bg-slate-50/60 border-slate-200 text-slate-700 hover:bg-slate-100'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={pChecked}
                                      onChange={(e) => {
                                        const checked = e.target.checked;
                                        setUserAccessModal((prev) => {
                                          if (!prev) return prev;
                                          const next = computeUpdatedAllowedCategoriesForPage(
                                            prev.sharedItems,
                                            cat.categorySlug,
                                            p.pageSlug,
                                            checked
                                          );
                                          return { ...prev, sharedItems: next };
                                        });
                                      }}
                                      className="rounded text-[#0F294A] cursor-pointer"
                                    />
                                    <span className="truncate">{p.titleEn || p.title}</span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 px-6 py-4 border-t border-slate-100 bg-slate-50/70 text-xs">
                    <span className="text-[11px] font-semibold text-slate-500">
                      {Array.from(new Set(userAccessModal.sharedItems.map((x) => x.split('/').pop()))).length} items shared directly
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setUserAccessModal(null)}
                        className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-200/70 font-bold cursor-pointer transition"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={userAccessModal.saving}
                        onClick={handleSaveUserShareModal}
                        className="px-5 py-2 rounded-xl bg-[#0F294A] hover:bg-[#071B3B] text-[#F4B942] font-bold uppercase tracking-wider text-xs shadow-sm transition disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                      >
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>{userAccessModal.saving ? 'Saving...' : 'Save User Shares'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 2: COMPLETE PORTAL PAGES & NAVIGATION ARCHITECTURE   */}
        {/* ======================================================== */}
        {activeTab === 'pages' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Create Sub-Page Form */}
              <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-sm self-start">
                <h2 className="text-base font-bold text-[#0F294A] mb-1 flex items-center gap-2">
                  <Plus className="w-5 h-5 text-[#C59B27]" />
                  <span>Add New Sub-Page to Menu</span>
                </h2>
                <p className="text-xs text-slate-500 mb-5">
                  Create a new sub-page under any category. It instantly appears across navigation menus, subnav bars, and at <code className="bg-slate-100 px-1 py-0.5 rounded text-[#071B3B]">/page/:category/:slug</code>.
                </p>

                <form onSubmit={handleAddPage} className="space-y-4 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Select Target Category *
                    </label>
                    <select
                      value={newPage.categorySlug}
                      onChange={(e) => setNewPage({ ...newPage, categorySlug: e.target.value, parentPageSlug: '' })}
                      className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-semibold text-xs"
                    >
                      <option value="home">Home</option>
                      <option value="worship">Worship</option>
                      <option value="bible-truth">Bible & Truth</option>
                      <option value="family">Family & Faith</option>
                      <option value="grow">Grow</option>
                      <option value="go-come">Go & Come</option>
                      <option value="program">Program</option>
                      <option value="more">More</option>
                      <option value="custom">+ Create Brand New Category</option>
                    </select>
                  </div>

                  {/* Parent Page Selection (for unlimited nested subpages) */}
                  {newPage.categorySlug !== 'custom' && (
                    <div>
                      <label className="block font-bold text-slate-700 mb-1 flex items-center justify-between">
                        <span>Parent Page (Optional)</span>
                        <span className="text-[10px] font-normal text-slate-400">Leave empty for category page</span>
                      </label>
                      <select
                        value={newPage.parentPageSlug}
                        onChange={(e) => setNewPage({ ...newPage, parentPageSlug: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-semibold text-xs"
                      >
                        <option value="">None (Top-Level Category Page)</option>
                        {getHierarchicalParentOptions(newPage.categorySlug).map(({ page: p, depth }) => (
                          <option key={p.pageSlug} value={p.pageSlug}>
                            {depth === 0
                              ? (p.titleEn || p.title)
                              : `${'\u00A0\u00A0'.repeat(depth)}↳ ${p.titleEn || p.title}`}
                          </option>
                        ))}
                      </select>
                      {newPage.parentPageSlug && (
                        <p className="text-[10px] text-amber-700 font-semibold mt-1">
                          ↳ Will be created as a subpage under: <strong>{newPage.parentPageSlug}</strong>
                        </p>
                      )}
                    </div>
                  )}

                  {newPage.categorySlug === 'custom' && (
                    <div className="p-3 rounded-2xl bg-amber-50/70 border border-[#C59B27]/40 space-y-2">
                      <label className="block font-bold text-slate-700">
                        New Category Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={newPage.customCategoryTitle}
                        onChange={(e) =>
                          setNewPage({ ...newPage, customCategoryTitle: e.target.value })
                        }
                        placeholder="e.g. Community"
                        className="w-full p-2 rounded-xl border border-slate-300 bg-white"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Page Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={newPage.title}
                      onChange={(e) => setNewPage({ ...newPage, title: e.target.value })}
                      placeholder="e.g. New Song Festival"
                      className="w-full p-2.5 rounded-xl border border-slate-300 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Page URL Slug (optional)
                    </label>
                    <input
                      type="text"
                      value={newPage.pageSlug}
                      onChange={(e) => setNewPage({ ...newPage, pageSlug: e.target.value })}
                      placeholder="e.g. new-song-festival"
                      className="w-full p-2.5 rounded-xl border border-slate-300 font-mono text-xs"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">
                      URL: /page/{newPage.categorySlug}/{newPage.pageSlug || newPage.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'slug'}
                    </p>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Description (optional)
                    </label>
                    <textarea
                      rows={2}
                      value={newPage.desc}
                      onChange={(e) => setNewPage({ ...newPage, desc: e.target.value })}
                      placeholder="Brief description of this section..."
                      className="w-full p-2.5 rounded-xl border border-slate-300 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      External Link URL (optional)
                    </label>
                    <input
                      type="url"
                      value={newPage.externalUrl}
                      onChange={(e) => setNewPage({ ...newPage, externalUrl: e.target.value })}
                      placeholder="https://..."
                      className="w-full p-2.5 rounded-xl border border-slate-300 text-xs"
                    />
                  </div>

                  {renderRoleSelectionField(
                    newPage.allowedRoleIds,
                    (nextIds) => setNewPage((prev) => ({ ...prev, allowedRoleIds: nextIds })),
                    'Role Access (Who can view)'
                  )}

                  {renderUserShareSelectionField(
                    newPage.allowedUserIds,
                    (nextUserIds) => setNewPage((prev) => ({ ...prev, allowedUserIds: nextUserIds })),
                    'Individual Users (Optional Direct Share)'
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#071B3B] text-[#F4B942] font-bold uppercase tracking-wider text-xs shadow-md transition disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{loading ? 'Adding Page...' : 'Publish Page to Menu'}</span>
                  </button>
                </form>
              </div>

              {/* Complete Portal Pages Architecture Section */}
              <div className="lg:col-span-2 space-y-4">
                <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-sm">
                  {/* Top Bar with Title, Total Count, and Refresh */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-bold text-[#0F294A]">
                          All Portal Navigation Pages
                        </h3>
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-[#0F294A] text-xs font-extrabold">
                          {totalPagesCount} Pages
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-900 text-xs font-extrabold">
                          {ECOSYSTEM_APPS.length} Portals
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Manage, organize, edit and inspect all official system pages and custom navigation subpages.
                      </p>
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-auto">
                      {/* View mode toggle */}
                      <div className="flex items-center p-1 bg-slate-100 rounded-xl">
                        <button
                          type="button"
                          onClick={() => setPageViewMode('grouped')}
                          className={`p-1.5 rounded-lg transition ${
                            pageViewMode === 'grouped' ? 'bg-white shadow-xs text-[#071B3B]' : 'text-slate-500 hover:text-slate-800'
                          }`}
                          title="Grouped by Category"
                        >
                          <FolderTree className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPageViewMode('cards')}
                          className={`p-1.5 rounded-lg transition ${
                            pageViewMode === 'cards' ? 'bg-white shadow-xs text-[#071B3B]' : 'text-slate-500 hover:text-slate-800'
                          }`}
                          title="Grid Cards"
                        >
                          <LayoutGrid className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPageViewMode('table')}
                          className={`p-1.5 rounded-lg transition ${
                            pageViewMode === 'table' ? 'bg-white shadow-xs text-[#071B3B]' : 'text-slate-500 hover:text-slate-800'
                          }`}
                          title="Compact Table"
                        >
                          <Table className="w-4 h-4" />
                        </button>
                      </div>

                      <button
                        onClick={fetchPages}
                        className="p-2 rounded-xl text-slate-500 hover:text-[#0F294A] hover:bg-slate-100 border border-slate-200 transition"
                        title="Reload Pages"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Search Bar */}
                  <div className="relative mb-3">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={pageSearchTerm}
                      onChange={(e) => setPageSearchTerm(e.target.value)}
                      placeholder="Search any page by title, slug, or category..."
                      className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/20 bg-slate-50/50"
                    />
                    {pageSearchTerm && (
                      <button
                        onClick={() => setPageSearchTerm('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Category Filter Pills */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-3 mb-4 scrollbar-none text-xs border-b border-slate-100">
                    <button
                      type="button"
                      onClick={() => setPageCategoryFilter('all')}
                      className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition cursor-pointer ${
                        pageCategoryFilter === 'all'
                          ? 'bg-[#071B3B] text-[#F4B942] shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      <span>All ({totalPagesCount + ECOSYSTEM_APPS.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPageCategoryFilter('services_portals')}
                      className={`px-3 py-1.5 rounded-xl font-semibold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                        pageCategoryFilter === 'services_portals'
                          ? 'bg-[#071B3B] text-[#F4B942] shadow-xs'
                          : 'bg-indigo-50 text-indigo-900 border border-indigo-200 hover:bg-indigo-100'
                      }`}
                    >
                      <span>Services & Portals</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                          pageCategoryFilter === 'services_portals'
                            ? 'bg-amber-400 text-slate-900'
                            : 'bg-indigo-200 text-indigo-900'
                        }`}
                      >
                        {ECOSYSTEM_APPS.length}
                      </span>
                    </button>
                    {fullPortalStructure.map((cat) => {
                      const count = cat.pages?.length || 0;
                      const isActive = pageCategoryFilter === cat.categorySlug;
                      return (
                        <button
                          key={cat.categorySlug}
                          type="button"
                          onClick={() => setPageCategoryFilter(cat.categorySlug)}
                          className={`px-3 py-1.5 rounded-xl font-semibold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                            isActive
                              ? 'bg-[#071B3B] text-[#F4B942] shadow-xs'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          <span>{cat.titleEn}</span>
                          <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${isActive ? 'bg-amber-400 text-slate-900 font-bold' : 'bg-slate-200 text-slate-600'}`}>
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* 1. VIEW MODE: TREE (Grouped by Category with proper hierarchy) */}
                  {pageViewMode === 'grouped' && (
                    <div className="space-y-3">
                      {filteredPortalCategories.length === 0 && filteredPagesServices.length === 0 ? (
                        <div className="text-center py-12 text-slate-400 text-xs">
                          No pages matched your search query.
                        </div>
                      ) : (
                        <>
                          {/* Services & Portals Accordion Card */}
                          {filteredPagesServices.length > 0 && (
                            <div className="rounded-2xl border border-indigo-200/90 overflow-hidden bg-white shadow-2xs">
                              <div
                                onClick={() =>
                                  setCollapsedCategories((prev) => ({
                                    ...prev,
                                    services_portals: !prev.services_portals,
                                  }))
                                }
                                className="px-4 py-3 bg-indigo-50/70 hover:bg-indigo-100/60 border-b border-indigo-100 text-[#0F294A] transition flex items-center justify-between cursor-pointer"
                              >
                                <div className="flex items-center gap-2.5">
                                  <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-xs shadow-2xs">
                                    <LayoutGrid className="w-3.5 h-3.5" />
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <h4 className="text-xs font-bold text-[#0F294A]">
                                        Services & Portals
                                      </h4>
                                      <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-white border border-indigo-200 text-indigo-700 font-semibold font-mono">
                                        /app/*
                                      </span>
                                    </div>
                                    <p className="text-[10px] text-slate-500 mt-0.5">
                                      {filteredPagesServices.length} integrated portals · role-synced
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOpenServicesGroupRoleModal();
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 text-[#0F294A] border border-amber-200 text-[11px] font-bold shadow-2xs transition cursor-pointer"
                                    title="Manage role access for all Services & Portals"
                                  >
                                    <ShieldCheck className="w-3.5 h-3.5 text-[#C59B27]" />
                                    <span>Roles</span>
                                  </button>
                                  {collapsedCategories.services_portals ? (
                                    <ChevronRight className="w-4 h-4 text-slate-400" />
                                  ) : (
                                    <ChevronDown className="w-4 h-4 text-slate-400" />
                                  )}
                                </div>
                              </div>

                              {!collapsedCategories.services_portals && (
                                <div className="divide-y divide-slate-50">
                                  {filteredPagesServices.map((app) => {
                                    const IconComp = app.icon;
                                    const hostLabel =
                                      app.isExternalHost && app.standaloneUrl
                                        ? app.standaloneUrl.replace(/^https?:\/\//, '')
                                        : app.standaloneUrl || `/app/${app.slug}`;
                                    return (
                                      <div
                                        key={app.slug}
                                        className="flex items-center gap-3 px-4 py-2.5 group hover:bg-indigo-50/30 transition"
                                      >
                                        <span
                                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 shadow-2xs ${app.color}`}
                                        >
                                          <IconComp className={app.fullBleed ? 'w-6 h-6' : 'w-3.5 h-3.5'} />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                          <div className="flex items-center gap-2 flex-wrap">
                                            <span className="text-xs font-bold text-slate-900 truncate">
                                              {app.name}
                                            </span>
                                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                                              Portal
                                            </span>
                                            <span className="text-[9px] text-slate-400 font-mono truncate">
                                              /app/{app.slug}
                                            </span>
                                          </div>
                                          <span className="text-[9px] text-slate-400 font-mono truncate block">
                                            {hostLabel}
                                          </span>
                                        </div>

                                        <div className="shrink-0">
                                          {renderServiceRoleBadge(app)}
                                        </div>

                                        <div className="flex items-center gap-1 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition shrink-0">
                                          <Link
                                            to={`/app/${app.slug}`}
                                            title={`Open ${app.name}`}
                                            className="p-1 rounded-lg text-slate-400 hover:text-[#0F294A] hover:bg-slate-100 transition"
                                          >
                                            <ExternalLink className="w-3.5 h-3.5" />
                                          </Link>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}

                          {filteredPortalCategories.map((cat) => {
                          const isCollapsed = Boolean(collapsedCategories[cat.categorySlug]);
                          const allCatPages = cat.pages || [];
                          const presentSlugs = new Set(
                            allCatPages.map((p) => (p.pageSlug || '').toLowerCase())
                          );
                          const rootPages = allCatPages.filter(
                            (p) =>
                              !p.parentPageSlug ||
                              !presentSlugs.has((p.parentPageSlug || '').toLowerCase())
                          );

                          return (
                            <div
                              key={cat.categorySlug}
                              className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-2xs"
                            >
                              {/* Category Accordion Header (also acts as a Drop Target to move/promote pages to root!) */}
                              <div
                                onClick={() =>
                                  setCollapsedCategories((prev) => ({
                                    ...prev,
                                    [cat.categorySlug]: !prev[cat.categorySlug],
                                  }))
                                }
                                onDragOver={(e) => {
                                  if (
                                    draggedPage &&
                                    (draggedPage.currentCategorySlug !== cat.categorySlug ||
                                      Boolean(draggedPage.parentPageSlug))
                                  ) {
                                    e.preventDefault();
                                    setDragOverCategory(cat.categorySlug);
                                  }
                                }}
                                onDragLeave={() => {
                                  if (dragOverCategory === cat.categorySlug) setDragOverCategory(null);
                                }}
                                onDrop={(e) => {
                                  if (
                                    draggedPage &&
                                    (draggedPage.currentCategorySlug !== cat.categorySlug ||
                                      Boolean(draggedPage.parentPageSlug))
                                  ) {
                                    e.preventDefault();
                                    handleMovePage(draggedPage, cat.categorySlug, null);
                                    setDragOverCategory(null);
                                    setDraggedPage(null);
                                  }
                                }}
                                className={`px-4 py-3 border-b border-slate-200 text-[#0F294A] transition flex items-center justify-between cursor-pointer ${
                                  dragOverCategory === cat.categorySlug
                                    ? 'bg-amber-100 ring-inset ring-2 ring-amber-500'
                                    : 'bg-slate-50 hover:bg-slate-100/80'
                                }`}
                              >
                                <div className="flex items-center gap-2.5">
                                  <div className="w-7 h-7 rounded-lg bg-amber-50 border border-amber-200/80 text-[#9A6B16] flex items-center justify-center font-bold text-xs shadow-2xs">
                                    <PortalIcon name={cat.iconName || 'Folder'} className="w-3.5 h-3.5" />
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <h4 className="text-xs font-bold text-[#0F294A]">
                                        {cat.titleEn}
                                      </h4>
                                      <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600 font-semibold font-mono">
                                        /{cat.categorySlug}
                                      </span>
                                    </div>
                                    <p className="text-[10px] text-slate-500 mt-0.5">
                                      {rootPages.length} root pages · {allCatPages.length - rootPages.length} subpages
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOpenCategoryRoleModal(cat);
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 text-[#0F294A] border border-amber-200 text-[11px] font-bold shadow-2xs transition cursor-pointer"
                                    title={`Manage role access for all pages in ${cat.titleEn}`}
                                  >
                                    <ShieldCheck className="w-3.5 h-3.5 text-[#C59B27]" />
                                    <span>Roles</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOpenAddSubPageModal(cat.categorySlug);
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#0F294A] hover:bg-[#173B6B] text-white text-[11px] font-bold shadow-2xs transition cursor-pointer"
                                    title={`Add new page under ${cat.titleEn}`}
                                  >
                                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                                    <span>Add Page</span>
                                  </button>
                                  <Link
                                    to={`/category/${cat.categorySlug}`}
                                    onClick={(e) => e.stopPropagation()}
                                    className="text-[11px] font-bold text-[#9A6B16] hover:text-[#0F294A] flex items-center gap-1"
                                    title="Open Category Overview"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </Link>
                                  {isCollapsed ? (
                                    <ChevronRight className="w-4 h-4 text-slate-400" />
                                  ) : (
                                    <ChevronDown className="w-4 h-4 text-slate-400" />
                                  )}
                                </div>
                              </div>

                              {/* Tree View Content */}
                              {!isCollapsed && (
                                <div className="bg-white">
                                  {/* Drag-to-category OR promote-subpage-to-root drop zone */}
                                  {draggedPage &&
                                    (draggedPage.currentCategorySlug !== cat.categorySlug ||
                                      Boolean(draggedPage.parentPageSlug)) && (
                                      <div
                                        onDragOver={(e) => {
                                          e.preventDefault();
                                          setDragOverCategory(cat.categorySlug);
                                        }}
                                        onDragLeave={() => setDragOverCategory(null)}
                                        onDrop={(e) => {
                                          e.preventDefault();
                                          handleMovePage(draggedPage, cat.categorySlug, null);
                                          setDragOverCategory(null);
                                          setDraggedPage(null);
                                        }}
                                        className={`mx-3 mt-3 p-2.5 rounded-xl border-2 border-dashed text-center text-xs font-bold transition flex items-center justify-center gap-2 ${
                                          dragOverCategory === cat.categorySlug
                                            ? 'border-amber-500 bg-amber-100 text-amber-950 scale-[1.01] shadow-md ring-2 ring-amber-300'
                                            : 'border-amber-300/80 bg-amber-50/70 text-amber-900 hover:bg-amber-100/50'
                                        }`}
                                      >
                                        <span>
                                          ↳ Drop here to move &ldquo;{draggedPage.titleEn || draggedPage.title}&rdquo; to Main / Root of {cat.titleEn}
                                        </span>
                                      </div>
                                    )}

                                  {rootPages.length === 0 && (
                                    <div className="px-4 py-6 text-center text-xs text-slate-400">
                                      No pages in this category yet.
                                    </div>
                                  )}

                                  {/* Unlimited depth recursive folder tree */}
                                  <div className="divide-y divide-slate-50 overflow-x-auto">
                                    {renderFolderTreeRows(rootPages, allCatPages, cat, 0)}
                                  </div>

                                  {/* Quick Add button at bottom */}
                                  <button
                                    type="button"
                                    onClick={() => handleOpenAddSubPageModal(cat.categorySlug)}
                                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-slate-600 hover:text-[#0F294A] hover:bg-amber-50/60 border-t border-slate-100 transition group cursor-pointer"
                                  >
                                    <div className="w-5 h-5 rounded-md bg-amber-50 border border-amber-200 text-[#9A6B16] flex items-center justify-center group-hover:scale-110 transition-transform">
                                      <Plus className="w-3 h-3 stroke-[2.5]" />
                                    </div>
                                    <span>Add New Page in {cat.titleEn}</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                        </>
                      )}
                    </div>
                  )}

                  {/* 2. VIEW MODE: GRID CARDS */}
                  {pageViewMode === 'cards' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {filteredPagesServices.map((app) => {
                        const IconComp = app.icon;
                        return (
                          <div
                            key={`service-${app.slug}`}
                            className="p-3.5 rounded-2xl bg-indigo-50/40 border border-indigo-200 hover:border-indigo-400 hover:bg-white transition flex flex-col justify-between"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-1 mb-1.5">
                                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-indigo-100 text-indigo-900">
                                  Services & Portals
                                </span>
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-white text-indigo-700 border border-indigo-200">
                                  Portal
                                </span>
                              </div>
                              <div className="flex items-center gap-2 mt-1">
                                <span className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${app.color}`}>
                                  <IconComp className={app.fullBleed ? 'w-5 h-5' : 'w-3.5 h-3.5'} />
                                </span>
                                <h5 className="text-xs font-bold text-slate-900 truncate">
                                  {app.name}
                                </h5>
                              </div>
                              <p className="text-[10px] font-mono text-slate-400 mt-1 truncate">
                                /app/{app.slug}
                              </p>
                              <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                                {renderServiceRoleBadge(app)}
                              </div>
                            </div>

                            <div className="flex items-center justify-between pt-3 mt-3 border-t border-indigo-100">
                              <Link
                                to={`/app/${app.slug}`}
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0F294A] hover:underline"
                              >
                                <span>Open</span>
                                <ExternalLink className="w-3 h-3" />
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                      {allFilteredPages.map((p) => {
                        const articleCount = contentsList.filter(
                          (c) =>
                            c.pageSlug === p.pageSlug ||
                            (Array.isArray(c.targetPages) && c.targetPages.includes(p.pageSlug))
                        ).length;

                        return (
                          <div
                            key={`${p.categorySlug}-${p.pageSlug}`}
                            className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 hover:border-[#C59B27] hover:bg-white transition flex flex-col justify-between"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-1 mb-1.5">
                                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-100 text-[#0F294A]">
                                  {p.categoryTitleEn || p.categorySlug}
                                </span>
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                  Page
                                </span>
                              </div>
                              <h5 className="text-xs font-bold text-slate-900 truncate">
                                {p.titleEn || p.title}
                              </h5>
                              <p className="text-[10px] font-mono text-slate-400 mt-1 truncate">
                                /page/{p.categorySlug}/{p.pageSlug}
                              </p>
                              <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-white text-slate-600 border border-slate-200 font-semibold">
                                  {articleCount} {articleCount === 1 ? 'Article' : 'Articles'}
                                </span>
                                {renderPageRoleBadge(p, { categorySlug: p.categorySlug, titleEn: p.categoryTitleEn })}
                              </div>
                            </div>

                            <div className="flex items-center justify-between pt-3 mt-3 border-t border-slate-100">
                              <Link
                                to={`/page/${p.categorySlug}/${p.pageSlug}`}
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9A6B16] hover:text-[#0F294A] hover:underline"
                              >
                                <span>Open</span>
                                <ExternalLink className="w-3 h-3" />
                              </Link>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleOpenAddSubPageModal(p.categorySlug, p.pageSlug)}
                                  className="inline-flex items-center gap-0.5 text-[10px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-1.5 py-0.5 rounded border border-indigo-200 cursor-pointer"
                                  title={`Add subpage under ${p.titleEn || p.title}`}
                                >
                                  <FolderTree className="w-2.5 h-2.5" />
                                  <span>+ Subpage</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditPage(p, { categorySlug: p.categorySlug, titleEn: p.categoryTitleEn })}
                                  className="p-1 text-slate-400 hover:text-slate-800"
                                  title="Edit Page"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeletePage(p, { categorySlug: p.categorySlug })}
                                  className="p-1 text-slate-400 hover:text-rose-600"
                                  title="Delete Page"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* 3. VIEW MODE: COMPACT TABLE */}
                  {pageViewMode === 'table' && (
                    <div className="overflow-x-auto rounded-2xl border border-slate-200">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px] tracking-wider">
                          <tr>
                            <th className="py-2.5 px-3">Category</th>
                            <th className="py-2.5 px-3">Page Title</th>
                            <th className="py-2.5 px-3">URL Slug</th>
                            <th className="py-2.5 px-3">Type</th>
                            <th className="py-2.5 px-3">Articles</th>
                            <th className="py-2.5 px-3">Role Access</th>
                            <th className="py-2.5 px-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredPagesServices.map((app) => {
                            const IconComp = app.icon;
                            return (
                              <tr key={`service-${app.slug}`} className="bg-indigo-50/20 hover:bg-indigo-50/50 transition">
                                <td className="py-2.5 px-3 font-semibold text-indigo-800">
                                  Services & Portals
                                </td>
                                <td className="py-2.5 px-3 font-bold text-slate-900">
                                  <span className="inline-flex items-center gap-2">
                                    <span className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${app.color}`}>
                                      <IconComp className={app.fullBleed ? 'w-4 h-4' : 'w-3 h-3'} />
                                    </span>
                                    <span>{app.name}</span>
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 font-mono text-slate-500 text-[11px]">
                                  /app/{app.slug}
                                </td>
                                <td className="py-2.5 px-3">
                                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                                    Portal
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-slate-400 font-semibold">
                                  —
                                </td>
                                <td className="py-2.5 px-3">
                                  {renderServiceRoleBadge(app)}
                                </td>
                                <td className="py-2.5 px-3 text-right">
                                  <div className="flex items-center justify-end gap-1.5">
                                    <Link
                                      to={`/app/${app.slug}`}
                                      className="p-1 text-slate-400 hover:text-[#C59B27]"
                                      title={`Open ${app.name}`}
                                    >
                                      <ExternalLink className="w-3.5 h-3.5" />
                                    </Link>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                          {allFilteredPages.map((p) => {
                            const articleCount = contentsList.filter(
                              (c) =>
                                c.pageSlug === p.pageSlug ||
                                (Array.isArray(c.targetPages) && c.targetPages.includes(p.pageSlug))
                            ).length;

                            return (
                              <tr key={`${p.categorySlug}-${p.pageSlug}`} className="hover:bg-slate-50 transition">
                                <td className="py-2.5 px-3 font-semibold text-slate-700">
                                  {p.categoryTitleEn || p.categorySlug}
                                </td>
                                <td className="py-2.5 px-3 font-bold text-slate-900">
                                  <span>{p.titleEn || p.title}</span>
                                </td>
                                <td className="py-2.5 px-3 font-mono text-slate-500 text-[11px]">
                                  /page/{p.categorySlug}/{p.pageSlug}
                                </td>
                                <td className="py-2.5 px-3">
                                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                    Page
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-slate-600 font-semibold">
                                  {articleCount}
                                </td>
                                <td className="py-2.5 px-3">
                                  {renderPageRoleBadge(p, { categorySlug: p.categorySlug, titleEn: p.categoryTitleEn })}
                                </td>
                                <td className="py-2.5 px-3 text-right">
                                  <div className="flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleOpenAddSubPageModal(p.categorySlug, p.pageSlug)}
                                      className="p-1 text-slate-400 hover:text-indigo-700 hover:bg-indigo-50 rounded transition"
                                      title={`Add subpage under ${p.titleEn || p.title}`}
                                    >
                                      <FolderTree className="w-3.5 h-3.5" />
                                    </button>
                                    <Link
                                      to={`/page/${p.categorySlug}/${p.pageSlug}`}
                                      className="p-1 text-slate-400 hover:text-[#C59B27]"
                                      title="Open Page"
                                    >
                                      <ExternalLink className="w-3.5 h-3.5" />
                                    </Link>
                                    <button
                                      type="button"
                                      onClick={() => handleOpenEditPage(p, { categorySlug: p.categorySlug, titleEn: p.categoryTitleEn })}
                                      className="p-1 text-slate-400 hover:text-slate-800"
                                      title="Edit Page"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeletePage(p, { categorySlug: p.categorySlug })}
                                      className="p-1 text-slate-400 hover:text-rose-600"
                                      title="Delete Page"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* EDIT PAGE DETAILS MODAL */}
            {editingPageModal && (
              <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
                <div className="bg-white rounded-3xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-6 shadow-2xl border border-slate-200 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 text-[#0F294A] flex items-center justify-center font-bold">
                        <Pencil className="w-4 h-4 text-[#C59B27]" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          Edit Page Details
                        </h3>
                        <p className="text-[11px] text-slate-400 font-mono">
                          /page/{editingPageModal.categorySlug}/{editingPageModal.pageSlug}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setEditingPageModal(null)}
                      className="p-1 text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <form onSubmit={handleSavePageEdit} className="space-y-3 text-xs">
                    {/* Category Selection */}
                    <div>
                      <label className="block font-bold text-slate-700 mb-1 flex items-center justify-between">
                        <span>Category / Section</span>
                        <span className="text-[10px] font-normal text-slate-400">Move page to another category</span>
                      </label>
                      <select
                        value={pageEditForm.categorySlug || editingPageModal.categorySlug}
                        onChange={(e) => setPageEditForm({ ...pageEditForm, categorySlug: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-semibold text-xs"
                      >
                        {fullPortalStructure.map((c) => (
                          <option key={c.categorySlug} value={c.categorySlug}>
                            {c.titleEn} (/{c.categorySlug})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Parent Page Selection (Optional) */}
                    <div>
                      <label className="block font-bold text-slate-700 mb-1 flex items-center justify-between">
                        <span>Parent Page (Optional)</span>
                        <span className="text-[10px] font-normal text-slate-400">Select parent to nest under</span>
                      </label>
                      <select
                        value={pageEditForm.parentPageSlug || ''}
                        onChange={(e) => setPageEditForm({ ...pageEditForm, parentPageSlug: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-semibold text-xs"
                      >
                        <option value="">None (Top-Level Category Page)</option>
                        {getHierarchicalParentOptions(
                          pageEditForm.categorySlug || editingPageModal.categorySlug,
                          editingPageModal.pageSlug
                        ).map(({ page: p, depth }) => (
                          <option key={p.pageSlug} value={p.pageSlug}>
                            {depth === 0
                              ? (p.titleEn || p.title)
                              : `${'\u00A0\u00A0'.repeat(depth)}↳ ${p.titleEn || p.title}`}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Page Title *
                      </label>
                      <input
                        type="text"
                        required
                        value={pageEditForm.titleEn}
                        onChange={(e) => setPageEditForm({ ...pageEditForm, titleEn: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 text-xs bg-white"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Description
                      </label>
                      <textarea
                        rows={3}
                        value={pageEditForm.descEn}
                        onChange={(e) => setPageEditForm({ ...pageEditForm, descEn: e.target.value })}
                        placeholder="Page description / subtitle..."
                        className="w-full p-2.5 rounded-xl border border-slate-300 text-xs bg-white"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        External Link URL (Optional)
                      </label>
                      <input
                        type="url"
                        value={pageEditForm.externalUrl}
                        onChange={(e) => setPageEditForm({ ...pageEditForm, externalUrl: e.target.value })}
                        placeholder="https://..."
                        className="w-full p-2.5 rounded-xl border border-slate-300 text-xs bg-white"
                      />
                    </div>

                    {renderRoleSelectionField(
                      pageEditForm.allowedRoleIds,
                      (nextIds) => setPageEditForm((prev) => ({ ...prev, allowedRoleIds: nextIds })),
                      'Role Access (Who can view this page)'
                    )}

                    {renderUserShareSelectionField(
                      pageEditForm.allowedUserIds,
                      (nextUserIds) => setPageEditForm((prev) => ({ ...prev, allowedUserIds: nextUserIds })),
                      'Individual Users (Optional Direct Share)'
                    )}

                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setEditingPageModal(null)}
                        className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={loading}
                        className="px-5 py-2 rounded-xl bg-[#0F294A] hover:bg-[#071B3B] text-[#F4B942] font-bold text-xs uppercase tracking-wider transition shadow-sm"
                      >
                        {loading ? 'Saving...' : 'Save & Update Page'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* ADD NEW NAVIGATION PAGE MODAL */}
            {isAddSubPageModalOpen && (
              <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
                <div className="bg-white rounded-3xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-6 shadow-2xl border border-slate-200 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 text-[#0F294A] flex items-center justify-center font-bold">
                        <Plus className="w-4 h-4 text-[#C59B27] stroke-[3]" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          Add New Sub-Page to Menu
                        </h3>
                        <p className="text-[11px] text-slate-400 font-mono">
                          /page/{newPage.categorySlug}/{newPage.pageSlug || 'new-slug'}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setIsAddSubPageModalOpen(false)}
                      className="p-1 text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <form onSubmit={handleAddPage} className="space-y-3.5 text-xs">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Target Category *
                      </label>
                      <select
                        value={newPage.categorySlug}
                        onChange={(e) => setNewPage({ ...newPage, categorySlug: e.target.value, parentPageSlug: '' })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-semibold text-xs"
                      >
                        <option value="home">Home</option>
                        <option value="worship">Worship</option>
                        <option value="bible-truth">Bible & Truth</option>
                        <option value="family">Family & Faith</option>
                        <option value="grow">Grow</option>
                        <option value="go-come">Go & Come</option>
                        <option value="program">Program</option>
                        <option value="more">More</option>
                        <option value="custom">+ Create Brand New Category</option>
                      </select>
                    </div>

                    {/* Parent Page Selection (for unlimited nested subpages) */}
                    {newPage.categorySlug !== 'custom' && (
                      <div>
                        <label className="block font-bold text-slate-700 mb-1 flex items-center justify-between">
                          <span>Parent Page (Optional)</span>
                          <span className="text-[10px] font-normal text-slate-400">Leave empty for category page</span>
                        </label>
                        <select
                          value={newPage.parentPageSlug}
                          onChange={(e) => setNewPage({ ...newPage, parentPageSlug: e.target.value })}
                          className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-semibold text-xs"
                        >
                          <option value="">None (Top-Level Category Page)</option>
                          {getHierarchicalParentOptions(newPage.categorySlug).map(({ page: p, depth }) => (
                            <option key={p.pageSlug} value={p.pageSlug}>
                              {depth === 0
                                ? (p.titleEn || p.title)
                                : `${'\u00A0\u00A0'.repeat(depth)}↳ ${p.titleEn || p.title}`}
                            </option>
                          ))}
                        </select>
                        {newPage.parentPageSlug && (
                          <p className="text-[10px] text-amber-700 font-semibold mt-1">
                            ↳ Will be created as a subpage under: <strong>{newPage.parentPageSlug}</strong>
                          </p>
                        )}
                      </div>
                    )}

                    {newPage.categorySlug === 'custom' && (
                      <div className="p-3 rounded-2xl bg-amber-50/70 border border-[#C59B27]/40 space-y-2">
                        <label className="block font-bold text-slate-700">
                          New Category Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={newPage.customCategoryTitle}
                          onChange={(e) =>
                            setNewPage({ ...newPage, customCategoryTitle: e.target.value })
                          }
                          placeholder="e.g. Community"
                          className="w-full p-2 rounded-xl border border-slate-300 bg-white"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Page Title *
                      </label>
                      <input
                        type="text"
                        required
                        value={newPage.title}
                        onChange={(e) => setNewPage({ ...newPage, title: e.target.value })}
                        placeholder="e.g. Youth Gathering, Testimonies..."
                        className="w-full p-2.5 rounded-xl border border-slate-300 text-xs bg-white"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Page URL Slug (optional)
                      </label>
                      <input
                        type="text"
                        value={newPage.pageSlug}
                        onChange={(e) => setNewPage({ ...newPage, pageSlug: e.target.value })}
                        placeholder="e.g. youth-gathering"
                        className="w-full p-2.5 rounded-xl border border-slate-300 font-mono text-xs bg-white"
                      />
                      <p className="text-[10px] text-slate-400 mt-1">
                        URL: /page/{newPage.categorySlug}/{newPage.pageSlug || newPage.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'slug'}
                      </p>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Description (optional)
                      </label>
                      <textarea
                        rows={2}
                        value={newPage.desc}
                        onChange={(e) => setNewPage({ ...newPage, desc: e.target.value })}
                        placeholder="Brief description of this section..."
                        className="w-full p-2.5 rounded-xl border border-slate-300 text-xs bg-white"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        External Link URL (optional)
                      </label>
                      <input
                        type="url"
                        value={newPage.externalUrl}
                        onChange={(e) => setNewPage({ ...newPage, externalUrl: e.target.value })}
                        placeholder="https://..."
                        className="w-full p-2.5 rounded-xl border border-slate-300 text-xs bg-white"
                      />
                    </div>

                    {renderRoleSelectionField(
                      newPage.allowedRoleIds,
                      (nextIds) => setNewPage((prev) => ({ ...prev, allowedRoleIds: nextIds })),
                      'Role Access (Who can view this page)'
                    )}

                    {renderUserShareSelectionField(
                      newPage.allowedUserIds,
                      (nextUserIds) => setNewPage((prev) => ({ ...prev, allowedUserIds: nextUserIds })),
                      'Individual Users (Optional Direct Share)'
                    )}

                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setIsAddSubPageModalOpen(false)}
                        className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={loading}
                        className="px-5 py-2 rounded-xl bg-[#0F294A] hover:bg-[#071B3B] text-[#F4B942] font-bold text-xs uppercase tracking-wider transition shadow-sm flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>{loading ? 'Adding Page...' : 'Publish Page to Menu'}</span>
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* QUICK PAGE / CATEGORY ROLE ACCESS MANAGER MODAL */}
            {roleAccessTarget && (
              <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
                <div className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
                  <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/80">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-[#0F294A] flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-5 h-5 text-[#C59B27]" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-[#0F294A] truncate">
                          {roleAccessTarget.type === 'page' || roleAccessTarget.type === 'service'
                            ? `Access & Share: ${roleAccessTarget.pageTitle}`
                            : roleAccessTarget.type === 'services_group'
                            ? 'Services & Portals Access & Share'
                            : `Category Access & Share: ${roleAccessTarget.categoryTitle}`}
                        </h3>
                        <p className="text-[11px] text-slate-400 font-mono truncate">
                          {roleAccessTarget.type === 'page'
                            ? `/page/${roleAccessTarget.categorySlug}/${roleAccessTarget.pageSlug}`
                            : roleAccessTarget.type === 'service'
                            ? roleAccessTarget.subtitle || `/app/${roleAccessTarget.serviceSlug}`
                            : roleAccessTarget.type === 'services_group'
                            ? `/app/* (${roleAccessTarget.pageCount} portals)`
                            : `/category/${roleAccessTarget.categorySlug} (${roleAccessTarget.pageCount} pages)`}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRoleAccessTarget(null)}
                      className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Mode Switcher: By Role vs Individual Users */}
                  <div className="px-5 pt-3 pb-2 border-b border-slate-100 bg-white flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setRoleAccessTab('roles');
                        setRoleAccessSearch('');
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
                        roleAccessTab === 'roles'
                          ? 'bg-[#0F294A] text-[#F4B942] shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>By Role ({roleAccessTarget.selectedRoleIds.length}/{rolesList.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRoleAccessTab('users');
                        setRoleAccessSearch('');
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
                        roleAccessTab === 'users'
                          ? 'bg-indigo-700 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>Individual Users ({(roleAccessTarget.selectedUserIds || []).length})</span>
                    </button>
                  </div>

                  <div className="p-5 overflow-y-auto space-y-3.5 text-xs flex-1">
                    {roleAccessTab === 'roles' ? (
                      <>
                        <p className="text-[11px] text-slate-500">
                          Select which roles can view{' '}
                          {roleAccessTarget.type === 'page'
                            ? 'this page'
                            : roleAccessTarget.type === 'service'
                            ? 'this service / portal'
                            : roleAccessTarget.type === 'services_group'
                            ? 'all Services & Portals'
                            : 'this entire category'}
                          . Changes automatically sync with the <strong>Role</strong> tab.
                        </p>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="relative flex-1 min-w-[180px]">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={roleAccessSearch}
                              onChange={(e) => setRoleAccessSearch(e.target.value)}
                              placeholder="Filter roles (e.g. MEM, EVA, OS)..."
                              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                            />
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px]">
                            <button
                              type="button"
                              onClick={() =>
                                setRoleAccessTarget((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        selectedRoleIds: rolesList.map((r) => r.id),
                                        partialRoleIds: [],
                                      }
                                    : prev
                                )
                              }
                              className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold cursor-pointer transition"
                            >
                              All Roles
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setRoleAccessTarget((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        selectedRoleIds: rolesList
                                          .filter((r) => String(r.id).toUpperCase() === 'ADMIN')
                                          .map((r) => r.id),
                                        partialRoleIds: [],
                                      }
                                    : prev
                                )
                              }
                              className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold cursor-pointer transition"
                            >
                              Admin Only
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setRoleAccessTarget((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        selectedRoleIds: [],
                                        partialRoleIds: [],
                                      }
                                    : prev
                                )
                              }
                              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer transition"
                            >
                              Clear
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {rolesList
                            .filter((r) => {
                              const q = roleAccessSearch.trim().toLowerCase();
                              if (!q) return true;
                              return (
                                String(r.id || '').toLowerCase().includes(q) ||
                                String(r.nameEn || r.name || '').toLowerCase().includes(q)
                              );
                            })
                            .map((role) => {
                              const isChecked = roleAccessTarget.selectedRoleIds.includes(role.id);
                              const isPartial = roleAccessTarget.partialRoleIds?.includes(role.id);
                              const isMaster = Array.isArray(role.allowedCategories)
                                ? role.allowedCategories.includes('*')
                                : true;

                              return (
                                <label
                                  key={role.id}
                                  className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border cursor-pointer transition ${
                                    isChecked
                                      ? 'bg-[#0F294A]/5 border-[#0F294A] text-[#071B3B]'
                                      : isPartial
                                      ? 'bg-amber-50/70 border-amber-300 text-amber-950'
                                      : 'bg-slate-50/70 border-slate-200 text-slate-600 hover:bg-slate-100'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <input
                                      type="checkbox"
                                      checked={isChecked}
                                      ref={(el) => {
                                        if (el) el.indeterminate = !isChecked && Boolean(isPartial);
                                      }}
                                      onChange={(e) => {
                                        const checked = e.target.checked;
                                        setRoleAccessTarget((prev) => {
                                          if (!prev) return prev;
                                          const nextPartial = (prev.partialRoleIds || []).filter(
                                            (id) => id !== role.id
                                          );
                                          const nextSelected = checked
                                            ? Array.from(new Set([...prev.selectedRoleIds, role.id]))
                                            : prev.selectedRoleIds.filter((id) => id !== role.id);
                                          return {
                                            ...prev,
                                            selectedRoleIds: nextSelected,
                                            partialRoleIds: nextPartial,
                                          };
                                        });
                                      }}
                                      className="w-4 h-4 rounded text-[#0F294A] focus:ring-amber-500 cursor-pointer shrink-0"
                                    />
                                    <div className="min-w-0">
                                      <div className="font-bold text-xs truncate">
                                        {role.nameEn || role.name}
                                      </div>
                                      <div className="text-[10px] font-mono text-slate-400">
                                        {role.id}
                                        {isPartial ? ' · Partial access' : isMaster ? ' · Full Access (*)' : ''}
                                      </div>
                                    </div>
                                  </div>
                                  <span
                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                                      isChecked
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : isPartial
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-slate-200 text-slate-500'
                                    }`}
                                  >
                                    {isChecked ? 'Allowed' : isPartial ? 'Partial' : 'Hidden'}
                                  </span>
                                </label>
                              );
                            })}
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="text-[11px] text-slate-500">
                          Share this directly with individual users — even if their role doesn&apos;t include it.
                        </p>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="relative flex-1 min-w-[180px]">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={roleAccessSearch}
                              onChange={(e) => setRoleAccessSearch(e.target.value)}
                              placeholder="Search user by name, email, or role..."
                              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                            />
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px]">
                            <button
                              type="button"
                              onClick={() =>
                                setRoleAccessTarget((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        selectedUserIds: nonAdminUsersList.map((u) => u.id),
                                        partialUserIds: [],
                                      }
                                    : prev
                                )
                              }
                              className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold cursor-pointer transition"
                            >
                              Share All
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setRoleAccessTarget((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        selectedUserIds: [],
                                        partialUserIds: [],
                                      }
                                    : prev
                                )
                              }
                              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer transition"
                            >
                              Clear
                            </button>
                          </div>
                        </div>

                        {nonAdminUsersList.length === 0 ? (
                          <div className="text-center py-8 text-slate-400 text-xs bg-slate-50 rounded-2xl border border-slate-200">
                            No non-admin users registered yet. (Admins always have full access.)
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 gap-2">
                            {nonAdminUsersList
                              .filter((u) => {
                                const q = roleAccessSearch.trim().toLowerCase();
                                if (!q) return true;
                                return (
                                  String(u.displayName || '').toLowerCase().includes(q) ||
                                  String(u.email || '').toLowerCase().includes(q) ||
                                  String(u.role || '').toLowerCase().includes(q)
                                );
                              })
                              .map((u) => {
                                const isDirectChecked = (roleAccessTarget.selectedUserIds || []).includes(u.id);
                                const isPartialUser = (roleAccessTarget.partialUserIds || []).includes(u.id);
                                const userRoleId = String(u.role || 'MEM').trim();
                                const roleGrantsIt = roleAccessTarget.selectedRoleIds.some(
                                  (rid) => rid.toLowerCase() === userRoleId.toLowerCase()
                                );

                                return (
                                  <label
                                    key={u.id}
                                    className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border cursor-pointer transition ${
                                      isDirectChecked
                                        ? 'bg-indigo-50/80 border-indigo-400 text-[#071B3B]'
                                        : isPartialUser
                                        ? 'bg-amber-50/70 border-amber-300 text-amber-950'
                                        : 'bg-slate-50/70 border-slate-200 text-slate-600 hover:bg-slate-100'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <input
                                        type="checkbox"
                                        checked={isDirectChecked}
                                        ref={(el) => {
                                          if (el) el.indeterminate = !isDirectChecked && Boolean(isPartialUser);
                                        }}
                                        onChange={(e) => {
                                          const checked = e.target.checked;
                                          setRoleAccessTarget((prev) => {
                                            if (!prev) return prev;
                                            const nextPartial = (prev.partialUserIds || []).filter(
                                              (id) => id !== u.id
                                            );
                                            const currUsers = prev.selectedUserIds || [];
                                            const nextUsers = checked
                                              ? Array.from(new Set([...currUsers, u.id]))
                                              : currUsers.filter((id) => id !== u.id);
                                            return {
                                              ...prev,
                                              selectedUserIds: nextUsers,
                                              partialUserIds: nextPartial,
                                            };
                                          });
                                        }}
                                        className="w-4 h-4 rounded text-indigo-700 focus:ring-indigo-500 cursor-pointer shrink-0"
                                      />
                                      <div className="min-w-0">
                                        <div className="font-bold text-xs truncate">
                                          {u.displayName || u.email || u.id}
                                        </div>
                                        <div className="text-[10px] text-slate-400 font-mono truncate">
                                          {u.email || u.phone || u.id} · Role: {userRoleId}
                                        </div>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      {roleGrantsIt && (
                                        <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                          Via Role ({userRoleId})
                                        </span>
                                      )}
                                      <span
                                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                          isDirectChecked
                                            ? 'bg-indigo-600 text-white'
                                            : isPartialUser
                                            ? 'bg-amber-100 text-amber-800'
                                            : 'bg-slate-200 text-slate-500'
                                        }`}
                                      >
                                        {isDirectChecked ? 'Direct Share' : isPartialUser ? 'Partial' : 'Not Shared'}
                                      </span>
                                    </div>
                                  </label>
                                );
                              })}
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 px-6 py-4 border-t border-slate-100 bg-slate-50/70 text-xs">
                    <span className="text-[11px] font-semibold text-slate-500">
                      {roleAccessTarget.selectedRoleIds.length} / {rolesList.length} roles · {(roleAccessTarget.selectedUserIds || []).length} direct users
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setRoleAccessTarget(null)}
                        className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-200/70 font-bold cursor-pointer transition"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={roleAccessTarget.saving}
                        onClick={handleSaveRoleAccessModal}
                        className="px-5 py-2 rounded-xl bg-[#0F294A] hover:bg-[#071B3B] text-[#F4B942] font-bold uppercase tracking-wider text-xs shadow-sm transition disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                      >
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>{roleAccessTarget.saving ? 'Saving...' : 'Save & Sync Access'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 3: ARTICLES & PAGE CONTENTS (with RichTextEditor)     */}
        {/* ======================================================== */}
        {activeTab === 'contents' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-slate-700">Filter by Category:</span>
                <select
                  value={contentCategoryFilter}
                  onChange={(e) => setContentCategoryFilter(e.target.value)}
                  className="p-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                >
                  <option value="all">All Categories</option>
                  <option value="home">Home</option>
                  <option value="worship">Worship</option>
                  <option value="bible-truth">Truth</option>
                  <option value="family">Family</option>
                  <option value="grow">Grow</option>
                  <option value="go-come">Go & Come</option>
                  <option value="program">Program</option>
                  <option value="more">More</option>
                </select>
              </div>

              <button
                onClick={() => {
                  setEditingContent(null);
                  setNewContent({
                    categorySlug: 'worship',
                    pageSlug: 'sermons',
                    targetPages: ['sermons'],
                    title: '',
                    desc: '',
                    imageUrl: '',
                    videoUrl: '',
                    audioUrl: '',
                    fileUrl: '',
                    downloadUrl: '',
                    websiteUrl: '',
                  });
                  setAdminShowMedia(false);
                  setIsContentFormOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#173B6B] text-white text-xs font-bold uppercase tracking-wider transition shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Write New Article</span>
              </button>
            </div>

            {/* Notion Document Editor Launcher */}
            {isContentFormOpen && (
              <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm animate-in fade-in duration-200">
                <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-200/80">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-amber-50 border border-amber-200 text-[#9A6B16] flex items-center justify-center font-black text-lg shadow-2xs">
                      📝
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-[#0F294A]">
                        {editingContent ? 'Edit Note / Article in Notion Document Editor' : 'Write New Note / Article (Notion Editor)'}
                      </h3>
                      <p className="text-xs text-slate-500">
                        Select any target page across the portal to open the modern Notion-style document editor with full rich text, calendar tracking, media embeds, and custom emojis.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => { setIsContentFormOpen(false); setEditingContent(null); }}
                    className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {editingContent ? (
                  <div className="p-5 rounded-2xl bg-white border border-amber-200 shadow-xs space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A6B16]">
                          {editingContent.categorySlug} / {editingContent.pageSlug}
                        </span>
                        <h4 className="text-sm font-bold text-slate-900 mt-0.5">
                          {editingContent.title || editingContent.titleEn || 'Selected Article'}
                        </h4>
                      </div>
                      <Link
                        to={`/Home/${editingContent.categorySlug || 'worship'}/${editingContent.pageSlug || 'sermons'}/${editingContent.id}?edit=true`}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#071B3B] text-[#F4B942] text-xs font-bold uppercase tracking-wider transition shadow-sm"
                      >
                        <Pencil className="w-4 h-4" />
                        <span>Open in Notion Document Editor →</span>
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* Page Selector Form */}
                    <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-end">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1 text-xs">
                          1. Select Category *
                        </label>
                        <select
                          value={newContent.categorySlug}
                          onChange={(e) => {
                            const newCat = e.target.value;
                            const targetCatObj = fullPortalStructure.find((c) => c.categorySlug === newCat);
                            const firstSub = targetCatObj?.pages?.[0]?.pageSlug || 'new-updates';
                            setNewContent({ ...newContent, categorySlug: newCat, pageSlug: firstSub });
                          }}
                          className="w-full p-2.5 rounded-xl border border-slate-300 text-xs bg-white font-semibold"
                        >
                          {fullPortalStructure.map((cat) => (
                            <option key={cat.categorySlug} value={cat.categorySlug}>
                              {cat.titleEn}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1 text-xs">
                          2. Select Sub-Page *
                        </label>
                        <select
                          value={newContent.pageSlug}
                          onChange={(e) => setNewContent({ ...newContent, pageSlug: e.target.value })}
                          className="w-full p-2.5 rounded-xl border border-slate-300 text-xs bg-white font-semibold"
                        >
                          {(fullPortalStructure.find((c) => c.categorySlug === newContent.categorySlug)?.pages || []).map((p) => (
                            <option key={p.pageSlug} value={p.pageSlug}>
                              {p.titleEn || p.title} ({p.pageSlug})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <Link
                          to={`/page/${newContent.categorySlug || 'home'}/${newContent.pageSlug || 'new-updates'}?new=true`}
                          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0F294A] hover:bg-[#071B3B] text-[#F4B942] font-bold text-xs uppercase tracking-wider shadow-md transition cursor-pointer"
                        >
                          <Plus className="w-4 h-4 stroke-[3]" />
                          <span>Open Notion Document Editor →</span>
                        </Link>
                      </div>
                    </div>

                    {/* Quick Launch Cards */}
                    <div>
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#C59B27]" />
                        <span>Quick Write by Section:</span>
                      </h4>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                        {[
                          { title: 'New Updates', cat: 'home', page: 'new-updates', icon: '📢' },
                          { title: 'Events', cat: 'home', page: 'events', icon: '🎉' },
                          { title: 'Schedule', cat: 'home', page: 'schedule', icon: '📅' },
                          { title: 'Sermons', cat: 'worship', page: 'sermons', icon: '📖' },
                          { title: 'Songs & Praise', cat: 'worship', page: 'songs', icon: '🎵' },
                          { title: 'Youth & Faith', cat: 'family', page: 'youth', icon: '🌱' },
                        ].map((q) => (
                          <Link
                            key={q.page}
                            to={`/page/${q.cat}/${q.page}?new=true`}
                            className="p-3 bg-white hover:bg-amber-50/50 rounded-2xl border border-slate-200 hover:border-[#C59B27] transition flex flex-col items-center text-center shadow-2xs group"
                          >
                            <span className="text-2xl mb-1 group-hover:scale-110 transition">{q.icon}</span>
                            <span className="text-xs font-bold text-slate-800 group-hover:text-[#0F294A]">{q.title}</span>
                            <span className="text-[10px] text-slate-400 mt-0.5">Write Note →</span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Articles Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredContents.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-3xl border border-slate-200/90 overflow-hidden shadow-xs hover:shadow-lg transition flex flex-col justify-between"
                >
                  <div>
                    {item.imageUrl && (
                      <div className="aspect-video w-full overflow-hidden bg-slate-100">
                        <img
                          src={item.imageUrl}
                          alt={item.title || item.titleEn || 'Article'}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="p-5">
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase text-[#C59B27] mb-1">
                        <span>{item.categorySlug} / {item.pageSlug}</span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 line-clamp-2">
                        {item.title || item.titleEn || item.titleTe}
                      </h4>
                      <p className="text-xs text-slate-500 line-clamp-3 mt-2 leading-relaxed">
                        {item.desc || item.content || item.descEn || item.descTe}
                      </p>
                    </div>
                  </div>

                  <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs">
                    <Link
                      to={`/page/${item.categorySlug}/${item.pageSlug}`}
                      className="inline-flex items-center gap-1 font-bold text-[#C59B27] hover:underline text-[11px]"
                    >
                      <span>View In Page</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>

                    <div className="flex items-center gap-1">
                      <Link
                        to={`/Home/${item.categorySlug || 'worship'}/${item.pageSlug || 'sermons'}/${item.id}?edit=true`}
                        className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition inline-flex items-center"
                        title="Edit in Notion Document Editor"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </Link>
                      <button
                        onClick={() => handleDeleteContentItem(item.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                        title="Delete Article"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 4: PHOTO GALLERY & BANNERS (Dedicated Photo Manager)  */}
        {/* ======================================================== */}
        {activeTab === 'photos' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-sm">
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100 flex-wrap gap-3">
                <div>
                  <h3 className="text-base font-bold text-[#0F294A] flex items-center gap-2 mb-1">
                    <ImageIcon className="w-5 h-5 text-[#C59B27]" />
                    <span>Home Page Photos & Visual Showcase</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Photos added here automatically display in the Visual Gallery section on the Home page.
                  </p>
                </div>
                <Link
                  to="/"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F294A] text-[#F4B942] font-bold text-xs hover:bg-[#071B3B] transition shadow-xs"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit Home Hero Background & Content</span>
                </Link>
              </div>

              <div
                className={`mb-5 p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                  driveConfig.appsScriptUrl
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50/80 border-amber-200 text-amber-950'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Folder className="w-4 h-4 shrink-0" />
                  <span>
                    <strong>Google Drive Storage ({SNI_DRIVE_OWNER_EMAIL} → {SNI_DRIVE_ROOT_FOLDER}):</strong>{' '}
                    {driveConfig.appsScriptUrl
                      ? 'Active — all website uploads automatically save into the SNI folder.'
                      : 'Setup required once to route all uploads into admin11008@gmail.com Drive → SNI folder.'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDriveScriptUrlInput(driveConfig.appsScriptUrl || '');
                    setIsDriveModalOpen(true);
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-[#0F294A] text-[#F4B942] font-bold shrink-0 cursor-pointer hover:bg-[#071B3B] transition"
                >
                  {driveConfig.appsScriptUrl ? 'Manage Drive Folder' : 'Connect Drive Now'}
                </button>
              </div>

              <PhotoGalleryManager
                targetPage="home"
                sectionTitleEn="Home Page Featured Photos"
                sectionTitleTe=""
              />
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 5: ANNOUNCEMENTS & BULLETINS                         */}
        {/* ======================================================== */}
        {activeTab === 'announcements' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Create Announcement Form */}
            <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-sm">
              <h2 className="text-base font-bold text-[#0F294A] mb-1 flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-[#C59B27]" />
                <span>{editingAnnouncementId ? 'Edit Announcement' : 'Post Announcement'}</span>
              </h2>
              <p className="text-xs text-slate-500 mb-5">
                Displays in the "New Updates & Schedule" feed on the Welcome page.
              </p>

              <form onSubmit={handleSaveAnnouncement} className="space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Title *</label>
                  <input
                    type="text"
                    required
                    value={newAnnouncement.title}
                    onChange={(e) => setNewAnnouncement({ ...newAnnouncement, title: e.target.value })}
                    placeholder="Announcement Title"
                    className="w-full p-2.5 rounded-xl border border-slate-300 text-xs"
                  />
                </div>

                {/* Single Unified Rich Description */}
                <RichTextEditor
                  label="Description (Rich Text Editor)"
                  value={newAnnouncement.desc}
                  onChange={(val) => setNewAnnouncement({ ...newAnnouncement, desc: val })}
                  rows={5}
                />

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Image URL</label>
                  <input
                    type="url"
                    value={newAnnouncement.imageUrl}
                    onChange={(e) => setNewAnnouncement({ ...newAnnouncement, imageUrl: e.target.value })}
                    placeholder="https://images.unsplash..."
                    className="w-full p-2.5 rounded-xl border border-slate-300 text-xs"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={newAnnouncement.date}
                    onChange={(e) => setNewAnnouncement({ ...newAnnouncement, date: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-300 text-xs"
                  />
                </div>

                <div className="flex items-center gap-2 pt-2">
                  {editingAnnouncementId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAnnouncementId(null);
                        setNewAnnouncement({
                          title: '',
                          desc: '',
                          imageUrl: '',
                          date: new Date().toISOString().split('T')[0],
                        });
                      }}
                      className="px-4 py-2.5 rounded-xl text-slate-600 hover:bg-slate-100 font-bold"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#071B3B] text-[#F4B942] font-bold uppercase tracking-wider text-xs shadow-md disabled:opacity-50"
                  >
                    {loading ? 'Saving...' : editingAnnouncementId ? 'Update Notice' : 'Publish Notice'}
                  </button>
                </div>
              </form>
            </div>

            {/* Announcements List */}
            <div className="lg:col-span-2 space-y-4">
              <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-sm">
                <h3 className="text-base font-bold text-[#0F294A] mb-4">
                  Active Announcements ({announcements.length})
                </h3>

                <div className="space-y-3">
                  {announcements.map((a) => (
                    <div
                      key={a.id}
                      className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-4"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] font-bold text-[#C59B27] uppercase">
                          {a.date || 'Update'}
                        </span>
                        <h4 className="text-xs sm:text-sm font-bold text-slate-900 mt-0.5">
                          {a.title || a.titleEn || a.titleTe}
                        </h4>
                        <p className="text-xs text-slate-500 line-clamp-2 mt-1">
                          {a.desc || a.descEn || a.descTe}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => {
                            setEditingAnnouncementId(a.id);
                            setNewAnnouncement({
                              title: a.title || a.titleEn || a.titleTe || '',
                              desc: a.desc || a.descEn || a.descTe || '',
                              imageUrl: a.imageUrl || '',
                              date: a.date || new Date().toISOString().split('T')[0],
                            });
                          }}
                          className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition"
                          title="Edit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteAnnouncement(a.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB 6: SNI DEVELOPER STUDIO                          */}
        {/* ==================================================== */}
        {activeTab === 'studio' && (
          <div className="space-y-4">
            {/* Studio Header Toolbar */}
            <div className="bg-white rounded-3xl border border-slate-200/90 p-5 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-[#9A6B16] shadow-2xs">
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-[#0F294A]">SNI Developer Studio</h3>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-mono bg-emerald-100 text-emerald-800 font-bold border border-emerald-200">
                      Live Connected
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Cards, Notices, Arrivals, Users, Site Text & Ecosystem Manager
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => {
                    const iframe = document.getElementById('sni-studio-iframe');
                    if (iframe) iframe.src = iframe.src;
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition cursor-pointer"
                  title="Reload Studio View"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                  <span>Reload</span>
                </button>
                <a
                  href="/studio.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#0F294A] hover:bg-[#071B3B] text-[#F4B942] shadow-sm transition cursor-pointer"
                  title="Open in a separate browser tab"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Fullscreen</span>
                </a>
              </div>
            </div>

            {/* Embedded Studio Frame */}
            <div className="bg-[#060a14] rounded-3xl border border-slate-800 overflow-hidden shadow-2xl">
              <iframe
                id="sni-studio-iframe"
                src="/studio.html"
                title="SNI Developer Studio"
                className="w-full h-[88vh] border-0"
                allow="clipboard-write; fullscreen"
              />
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB 8: ADMIN NOTIFICATION CENTRE                     */}
        {/* ==================================================== */}
        {activeTab === 'notifications' && (
          <AdminNotificationCentre />
        )}

        {/* ==================================================== */}
        {/* TAB 7: MINISTERIAL ROLE MANAGEMENT                   */}
        {/* ==================================================== */}
        {activeTab === 'roles' && (
          <div className="space-y-6">
            {/* Top Toolbar */}
            <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-[#0F294A] flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-[#C59B27]" />
                  <span>Configured Ministerial Roles & Page Permissions</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Manage ministerial roles and configure category/sub-page permissions. Users can be assigned to any of these roles in the Users tab.
                </p>
              </div>

              <button
                onClick={handleOpenAddRole}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#071B3B] text-[#F4B942] text-xs font-bold uppercase tracking-wider transition shadow-sm cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>+ Add Role</span>
              </button>
            </div>

            {/* Custom Roles Grid */}
            <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-sm">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {rolesList.length === 0 ? (
                  <div className="col-span-full py-12 px-4 text-center bg-slate-50/70 rounded-2xl border border-dashed border-slate-300">
                    <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200/80 flex items-center justify-center mx-auto mb-3">
                      <KeyRound className="w-6 h-6 text-[#C59B27]" />
                    </div>
                    <h4 className="text-sm font-bold text-[#0F294A]">No Roles Configured Yet</h4>
                    <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                      All previous roles have been cleared. Click <span className="font-semibold text-[#0F294A]">"+ Add Role"</span> above to create your new ministerial roles.
                    </p>
                  </div>
                ) : (
                  rolesList.map((r) => (
                    <div
                      key={r.id}
                      className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-[#C59B27]/50 transition flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-bold text-[#0F294A] uppercase tracking-wider">
                            {r.nameEn || r.name}
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded font-mono bg-amber-100 text-[#0F294A] font-bold">
                            {r.id}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 line-clamp-2 mb-2">
                          {r.description || 'Custom ministerial role'}
                        </p>
                        <div className="text-[10px] text-slate-500 font-medium mt-1">
                          <span className="font-bold text-slate-700">Access: </span>
                          {r.allowedCategories?.includes('*') ? (
                            <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold font-mono text-[9px]">
                              ALL PAGES & CONTENTS (*)
                            </span>
                          ) : r.allowedCategories && r.allowedCategories.length > 0 ? (
                            <span className="text-slate-600">
                              {Array.from(
                                new Set(
                                  r.allowedCategories.map((x) =>
                                    x.startsWith('service:')
                                      ? `Portal:${x.replace('service:', '')}`
                                      : x.split('/').pop()
                                  )
                                )
                              )
                                .slice(0, 5)
                                .join(', ')}
                              {Array.from(new Set(r.allowedCategories.map((x) => x.split('/').pop()))).length > 5 && (
                                <span className="text-amber-700 font-bold">
                                  {' '}+{Array.from(new Set(r.allowedCategories.map((x) => x.split('/').pop()))).length - 5} more
                                </span>
                              )}
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">No pages assigned</span>
                          )}
                        </div>
                      </div>

                      {/* Role Edit & Remove Actions */}
                      <div className="flex items-center justify-between pt-2.5 mt-3 border-t border-slate-200">
                        <button
                          type="button"
                          onClick={() => handleOpenEditRole(r)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 hover:text-[#0F294A] px-2 py-1 rounded-md hover:bg-slate-200/60 transition cursor-pointer"
                        >
                          <Pencil className="w-3 h-3 text-[#C59B27]" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRole(r)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-500 hover:text-rose-700 px-2 py-1 rounded-md hover:bg-rose-50 transition cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Modal: Add / Edit Ministerial Role */}
            {isAddRoleOpen && (
              <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
                <div className="bg-white rounded-3xl max-w-2xl sm:max-w-3xl w-full max-h-[92vh] flex flex-col shadow-2xl animate-in zoom-in-95 duration-150 overflow-hidden">
                  {/* Modal Top Header */}
                  <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
                    <h3 className="text-base font-bold text-[#0F294A] flex items-center gap-2">
                      <KeyRound className="w-5 h-5 text-[#C59B27]" />
                      <span>{editingRoleId ? 'Edit Ministerial Role' : 'Create New Ministerial Role'}</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddRoleOpen(false);
                        setEditingRoleId(null);
                      }}
                      className="p-1.5 rounded-xl hover:bg-slate-200 text-slate-400 hover:text-slate-700 cursor-pointer transition"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <form onSubmit={handleCreateRole} className="flex flex-col flex-1 overflow-hidden text-xs">
                    {/* Scrollable Form Body */}
                    <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          Role Title *
                        </label>
                        <input
                          type="text"
                          required
                          value={newRole.name}
                          onChange={(e) => setNewRole({ ...newRole, name: e.target.value })}
                          placeholder="e.g. Choir Ministry, Deacon, Sunday School Teacher"
                          className="w-full p-2.5 rounded-xl border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          Role Description
                        </label>
                        <textarea
                          rows={2}
                          value={newRole.description}
                          onChange={(e) => setNewRole({ ...newRole, description: e.target.value })}
                          placeholder="Responsibilities and purpose of this ministerial role..."
                          className="w-full p-2.5 rounded-xl border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                        />
                      </div>

                      {/* 🌟 Granular Permissions: Categories & All Sub-Pages Selection */}
                      <div className="space-y-3 pt-2 border-t border-slate-100">
                        <div>
                          <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                            <label className="block font-bold text-slate-800 text-xs sm:text-sm">
                              Permitted Services, Portals, Categories & Sub-Pages:
                            </label>
                            <span className="text-[11px] text-slate-500">
                              {isMasterAllSelected
                                ? 'Full Access Granted to All Pages & Contents'
                                : `${newRole.allowedCategories?.length || 0} items permitted`}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500">
                            Select individual sub-pages, entire categories, or grant unrestricted Full Access.
                          </p>
                        </div>

                        {/* 👑 Master Option: Full Access (All Categories, Sub-Pages & Contents) */}
                        <div
                          className={`p-3 sm:p-4 rounded-2xl border-2 transition flex items-center justify-between gap-3 cursor-pointer ${
                            isMasterAllSelected
                              ? 'bg-amber-50/90 border-[#C59B27] shadow-xs'
                              : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                          }`}
                          onClick={() => handleToggleMasterAll(!isMasterAllSelected)}
                        >
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={isMasterAllSelected}
                              onChange={(e) => handleToggleMasterAll(e.target.checked)}
                              onClick={(e) => e.stopPropagation()}
                              className="w-4 h-4 rounded text-[#0F294A] focus:ring-amber-500 cursor-pointer"
                            />
                            <div>
                              <div className="font-extrabold text-xs text-[#071B3B] flex items-center gap-2 flex-wrap">
                                <span>Full Access (All Categories, Pages & Contents)</span>
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F4B942] text-[#071B3B] font-bold">
                                  ALL ACCESS (*)
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                Members with this role can view and access every category, sub-page, and published content across the entire website.
                              </p>
                            </div>
                          </div>
                          <Sparkles className={`w-5 h-5 shrink-0 ${isMasterAllSelected ? 'text-[#C59B27]' : 'text-slate-300'}`} />
                        </div>

                        {/* Toolbar: Search Sub-Pages & Quick Action Buttons */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 pb-1">
                          <div className="relative flex-1 min-w-[200px]">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={rolePermSearch}
                              onChange={(e) => setRolePermSearch(e.target.value)}
                              placeholder="Search portals, sub-pages or categories (e.g. worship, game, sermons)..."
                              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50/80 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                            />
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0 text-[11px]">
                            <button
                              type="button"
                              onClick={handleSelectAllPages}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition cursor-pointer"
                            >
                              Select All
                            </button>
                            <button
                              type="button"
                              onClick={handleClearAllPages}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition cursor-pointer"
                            >
                              Clear All
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExpandAllCats(true)}
                              className="px-2 py-1 rounded-lg hover:bg-slate-100 text-slate-500 font-semibold transition cursor-pointer"
                            >
                              Expand All
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExpandAllCats(false)}
                              className="px-2 py-1 rounded-lg hover:bg-slate-100 text-slate-500 font-semibold transition cursor-pointer"
                            >
                              Collapse All
                            </button>
                          </div>
                        </div>

                        {/* Services, Portals & Categories Accordion with All Checkboxes */}
                        <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                          {filteredEcosystemApps.length > 0 && (
                            <div className="border border-indigo-200/80 rounded-2xl overflow-hidden bg-white shadow-2xs transition-all">
                              <div className="p-3 bg-indigo-50/70 hover:bg-indigo-100/60 flex items-center justify-between gap-3 select-none">
                                <div className="flex items-center gap-2.5 flex-1 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={areAllServicesSelected}
                                    onChange={(e) => handleToggleAllServices(e.target.checked)}
                                    className="w-4 h-4 rounded text-indigo-700 focus:ring-indigo-500 cursor-pointer"
                                  />
                                  <div
                                    className="flex items-center gap-2 flex-1 cursor-pointer truncate"
                                    onClick={() => toggleExpandCategory('services_portals')}
                                  >
                                    <div className="w-6 h-6 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                                      <LayoutGrid className="w-3.5 h-3.5" />
                                    </div>
                                    <span className="font-extrabold text-xs text-slate-800 truncate">
                                      Services & Portals
                                    </span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  <span
                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                      areAllServicesSelected
                                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                        : selectedServicesCount > 0
                                        ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                        : 'bg-slate-200 text-slate-600'
                                    }`}
                                  >
                                    {areAllServicesSelected
                                      ? `All (${ECOSYSTEM_APPS.length})`
                                      : `${selectedServicesCount} / ${ECOSYSTEM_APPS.length}`}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => toggleExpandCategory('services_portals')}
                                    className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200/50 transition cursor-pointer"
                                  >
                                    <ChevronDown
                                      className={`w-4 h-4 transition-transform ${
                                        roleExpandedCats['services_portals'] !== false ? 'rotate-180' : ''
                                      }`}
                                    />
                                  </button>
                                </div>
                              </div>

                              {roleExpandedCats['services_portals'] !== false && (
                                <div className="p-3 bg-white border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                                  {filteredEcosystemApps.map((app) => {
                                    const IconComp = app.icon;
                                    const isSChecked = isServiceSelected(app.slug);
                                    return (
                                      <label
                                        key={app.slug}
                                        className={`flex items-start gap-2 p-2 rounded-xl border text-xs cursor-pointer transition ${
                                          isSChecked
                                            ? 'bg-indigo-50/80 border-indigo-400/60 text-[#071B3B] font-bold shadow-2xs'
                                            : 'bg-slate-50/60 border-slate-200/80 text-slate-700 hover:bg-slate-100'
                                        }`}
                                      >
                                        <input
                                          type="checkbox"
                                          checked={isSChecked}
                                          onChange={(e) => handleToggleService(app.slug, e.target.checked)}
                                          className="mt-0.5 rounded text-indigo-700 focus:ring-indigo-500 cursor-pointer"
                                        />
                                        <div className="min-w-0 flex-1 flex items-center gap-2">
                                          <span className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${app.color}`}>
                                            <IconComp className={app.fullBleed ? 'w-5 h-5' : 'w-3 h-3'} />
                                          </span>
                                          <div className="min-w-0 flex-1">
                                            <div className="truncate font-semibold">{app.name}</div>
                                            <div className="text-[9px] text-slate-400 font-mono truncate">
                                              /app/{app.slug}
                                            </div>
                                          </div>
                                        </div>
                                      </label>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}

                          {filteredPortalStructure.map((cat) => {
                            const isFullySelected = isCategoryFullySelected(cat);
                            const selectedCount = getCategorySelectedCount(cat);
                            const totalCount = cat.pages ? cat.pages.length : 0;
                            const isExpanded = roleExpandedCats[cat.categorySlug] !== false;

                            return (
                              <div
                                key={cat.categorySlug}
                                className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-2xs transition-all"
                              >
                                {/* Category Header Bar */}
                                <div className="p-3 bg-slate-50/90 hover:bg-slate-100 flex items-center justify-between gap-3 select-none">
                                  <div className="flex items-center gap-2.5 flex-1 min-w-0">
                                    <input
                                      type="checkbox"
                                      checked={isFullySelected}
                                      onChange={(e) => handleToggleCategory(cat, e.target.checked)}
                                      className="w-4 h-4 rounded text-[#0F294A] focus:ring-amber-500 cursor-pointer"
                                    />
                                    <div
                                      className="flex items-center gap-2 flex-1 cursor-pointer truncate"
                                      onClick={() => toggleExpandCategory(cat.categorySlug)}
                                    >
                                      <div className="w-6 h-6 rounded-lg bg-[#0F294A] text-[#F4B942] flex items-center justify-center shrink-0">
                                        <PortalIcon name={cat.iconName} className="w-3.5 h-3.5" />
                                      </div>
                                      <span className="font-extrabold text-xs text-slate-800 truncate">
                                        {cat.titleEn}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    <span
                                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                        isFullySelected
                                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                          : selectedCount > 0
                                          ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                          : 'bg-slate-200 text-slate-600'
                                      }`}
                                    >
                                      {isFullySelected ? `All (${totalCount})` : `${selectedCount} / ${totalCount}`}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => toggleExpandCategory(cat.categorySlug)}
                                      className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200/50 transition cursor-pointer"
                                    >
                                      <ChevronDown
                                        className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                                      />
                                    </button>
                                  </div>
                                </div>

                                {/* Sub-Pages Grid */}
                                {isExpanded && cat.pages && cat.pages.length > 0 && (
                                  <div className="p-3 bg-white border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                                    {cat.pages.map((p) => {
                                      const isPChecked = isPageSelected(cat, p);
                                      return (
                                        <label
                                          key={p.pageSlug}
                                          className={`flex items-start gap-2 p-2 rounded-xl border text-xs cursor-pointer transition ${
                                            isPChecked
                                              ? 'bg-amber-50/80 border-[#C59B27]/50 text-[#071B3B] font-bold shadow-2xs'
                                              : 'bg-slate-50/60 border-slate-200/80 text-slate-700 hover:bg-slate-100'
                                          }`}
                                        >
                                          <input
                                            type="checkbox"
                                            checked={isPChecked}
                                            onChange={(e) => handleTogglePage(cat, p, e.target.checked)}
                                            className="mt-0.5 rounded text-[#0F294A] focus:ring-amber-500 cursor-pointer"
                                          />
                                          <div className="min-w-0 flex-1">
                                            <div className="truncate font-semibold flex items-center gap-1.5">
                                              <PortalIcon name={p.iconName} className="w-3 h-3 text-slate-400 shrink-0" />
                                              <span className="truncate">{p.titleEn}</span>
                                            </div>
                                            <div className="text-[9px] text-slate-400 font-mono truncate">
                                              {p.pageSlug}
                                            </div>
                                          </div>
                                        </label>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Fixed Action Footer */}
                    <div className="flex items-center justify-end gap-3 p-4 border-t border-slate-100 bg-slate-50/80">
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddRoleOpen(false);
                          setEditingRoleId(null);
                        }}
                        className="px-5 py-2.5 rounded-xl text-slate-600 hover:bg-slate-200 font-bold text-xs transition cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-6 py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#071B3B] text-[#F4B942] font-bold uppercase tracking-wider text-xs transition shadow-md cursor-pointer"
                      >
                        {editingRoleId ? 'Update Role' : 'Save Role'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* MODAL: SNI GOOGLE DRIVE STORAGE (admin11008@gmail.com -> SNI Folder) */}
      {isDriveModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/80">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-[#0F294A] flex items-center justify-center shrink-0">
                  <Folder className="w-5 h-5 text-[#C59B27]" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[#0F294A] truncate">
                    Google Drive Storage ({SNI_DRIVE_ROOT_FOLDER} Folder)
                  </h3>
                  <p className="text-[11px] text-slate-400 font-mono truncate">
                    Owner: {SNI_DRIVE_OWNER_EMAIL} · Target Folder: /{SNI_DRIVE_ROOT_FOLDER}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsDriveModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-4 text-xs flex-1">
              <div
                className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 flex-wrap ${
                  driveConfig.appsScriptUrl
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50 border-amber-200 text-amber-950'
                }`}
              >
                <div>
                  <div className="font-bold">
                    {driveConfig.appsScriptUrl
                      ? `Connected to ${SNI_DRIVE_OWNER_EMAIL} Drive`
                      : `One-time Web App Link Needed (${SNI_DRIVE_OWNER_EMAIL})`}
                  </div>
                  <div className="text-[11px] opacity-80 mt-0.5">
                    Every photo, video, audio, cover, and document uploaded on SNI saves automatically into the &ldquo;{SNI_DRIVE_ROOT_FOLDER}&rdquo; folder.
                  </div>
                </div>
                {driveConfig.folderId && (
                  <a
                    href={`https://drive.google.com/drive/folders/${driveConfig.folderId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white text-[#0F294A] border border-slate-200 font-bold hover:bg-slate-50 transition"
                  >
                    <span>Open SNI Folder</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              <form onSubmit={handleSaveAndTestDrive} className="space-y-2.5">
                <label className="block font-bold text-slate-700">
                  Google Apps Script Web App URL (Deployed by {SNI_DRIVE_OWNER_EMAIL})
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={driveScriptUrlInput}
                    onChange={(e) => setDriveScriptUrlInput(e.target.value)}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className="flex-1 p-2.5 rounded-xl border border-slate-300 font-mono text-xs bg-white"
                  />
                  <button
                    type="submit"
                    disabled={driveTesting}
                    className="px-4 py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#071B3B] text-[#F4B942] font-bold uppercase tracking-wider text-xs shadow-sm transition cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {driveTesting ? 'Testing...' : 'Save & Verify Folder'}
                  </button>
                </div>
              </form>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold text-slate-800">
                    Quick Setup Steps ({SNI_DRIVE_OWNER_EMAIL}):
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(SNI_DRIVE_APPS_SCRIPT_CODE);
                        setDriveCopied(true);
                        setTimeout(() => setDriveCopied(false), 2500);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:border-[#0F294A] font-bold text-[#0F294A] cursor-pointer transition"
                    >
                      {driveCopied ? 'Copied Code!' : 'Copy Script Code'}
                    </button>
                    <a
                      href="https://script.google.com/home/projects/create"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-[#0F294A] font-bold transition"
                    >
                      <span>Open Apps Script</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
                <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-600 leading-relaxed">
                  <li>Sign in with <strong>{SNI_DRIVE_OWNER_EMAIL}</strong> and open Google Apps Script.</li>
                  <li>Paste the copied script code (creates/uses the <strong>{SNI_DRIVE_ROOT_FOLDER}</strong> folder automatically).</li>
                  <li>Click <strong>Deploy → New deployment → Web app</strong>.</li>
                  <li>Set <strong>Execute as: Me ({SNI_DRIVE_OWNER_EMAIL})</strong> and <strong>Who has access: Anyone</strong>, then authorize &amp; paste the Web App URL above.</li>
                </ol>
              </div>

              {recentDriveUploads.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-bold text-slate-700">
                    Recent Drive Uploads ({recentDriveUploads.length})
                  </h4>
                  <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-2xl">
                    {recentDriveUploads.map((item) => (
                      <div key={item.id} className="px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-800 truncate">{item.fileName}</div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {SNI_DRIVE_ROOT_FOLDER}/{item.subFolder || 'Uploads'} · {item.mimeType || 'file'}
                          </div>
                        </div>
                        {item.webViewLink && (
                          <a
                            href={item.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-indigo-700 font-bold hover:underline shrink-0"
                          >
                            <span>View</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end px-6 py-3.5 border-t border-slate-100 bg-slate-50/70">
              <button
                type="button"
                onClick={() => setIsDriveModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs cursor-pointer transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      <PendingApprovalsModal
        open={showPendingPopup}
        onClose={() => setShowPendingPopup(false)}
        pendingUsers={pendingUsersList}
        rolesList={rolesList}
        updatingUserId={updatingUserId}
        loading={loading}
        onApprove={handleApproveUser}
        onVerifyContact={handleManualVerifyContact}
        onReject={handleRejectUser}
        onDelete={handleDeleteUser}
        onApproveAll={handleApproveAllPending}
        onViewAllPending={() => {
          setUserStatusFilter('pending');
          handleTabChange('users');
          setShowPendingPopup(false);
        }}
      />
    </div>
  );
}
