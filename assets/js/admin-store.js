import {
    db,
    doc,
    getDoc,
    collection,
    getDocs
} from '/assets/js/firebase-config.js';

export const adminCache = {
    user: null,
    profile: null,
    profileId: null,
    config: { viewAdminPanel: false, permissions: [] },
    grades: [],
    permissions: new Set(),
    loaded: false
};

export async function getProfileByIdOrEmail(user) {
    const pseudo = (user.displayName || user.email.split('@')[0]).trim().toLowerCase();

    let snap = await getDoc(doc(db, 'profiles', pseudo));
    if (snap.exists()) return { id: snap.id, data: snap.data() };

    const cap = pseudo.charAt(0).toUpperCase() + pseudo.slice(1);
    snap = await getDoc(doc(db, 'profiles', cap));
    if (snap.exists()) return { id: snap.id, data: snap.data() };

    snap = await getDoc(doc(db, 'profiles', user.uid));
    if (snap.exists()) return { id: snap.id, data: snap.data() };

    const all = await getDocs(collection(db, 'profiles'));
    let found = null;
    all.forEach((d) => {
        const data = d.data();
        if (data.email && data.email.toLowerCase() === user.email.toLowerCase()) {
            found = { id: d.id, data };
        }
    });
    return found;
}

export async function loadAllGrades() {
    const snap = await getDocs(collection(db, 'grades'));
    const list = [];
    snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
    adminCache.grades = list;
    return list;
}

export function normalize(str) {
    return String(str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

export async function computeUserPermissions(profileData) {
    const perms = new Set();
    if (!profileData) return perms;

    // 1) Grades du joueur (array ou string)
    let rawGrades = profileData.grades || [];
    if (typeof rawGrades === 'string') rawGrades = [rawGrades];
    const userGradeNames = rawGrades.map(normalize);

    // 2) Charge les grades Firestore
    const grades = adminCache.grades.length ? adminCache.grades : await loadAllGrades();

    for (const g of grades) {
        const gName = normalize(g.name);
        const gId = normalize(g.id);
        if (!userGradeNames.includes(gName) && !userGradeNames.includes(gId)) continue;

        if (normalize(g.category) === 'haute administration') {
            perms.add('*');
        }

        (g.permissions || []).forEach((p) => perms.add(normalize(p)));

        if (g.server) {
            perms.add(`grade create ${normalize(g.server)}`);
        }
    }

    // 3) Permissions directes sur le profil (secours)
    (profileData.permissions || []).forEach((p) => perms.add(normalize(p)));

    // 4) admin:true
    if (profileData.admin === true) perms.add('*');

    // 5) Permission globale viewAdminPanel
    if (adminCache.config.viewAdminPanel) perms.add('view admin panel');

    // 6) Permissions globales stockées dans config/admin.permissions
    (adminCache.config.permissions || []).forEach((p) => perms.add(normalize(p)));

    return perms;
}

export function hasPermission(perm) {
    if (adminCache.permissions.has('*')) return true;
    return adminCache.permissions.has(normalize(perm));
}

export function hasAnyAdminAccess() {
    return (
        adminCache.config.viewAdminPanel ||
        adminCache.permissions.has('*') ||
        adminCache.permissions.has('view admin panel') ||
        adminCache.profile?.admin === true
    );
}

export function canAccessCurrentAdminPage() {
    const p = window.location.pathname;
    if (!hasAnyAdminAccess()) return false;

    if (p.includes('/admin/grade')) {
        return (
            hasPermission('manage grades') ||
            hasPermission('grade create azur') ||
            hasPermission('*')
        );
    }
    if (p.includes('/admin/members')) {
        return (
            hasPermission('manage members') ||
            hasPermission('manage grades') ||
            hasPermission('*')
        );
    }
    if (p.includes('/admin/articles')) {
        return (
            hasPermission('create article') ||
            hasPermission('manage articles') ||
            hasPermission('*')
        );
    }
    if (p.includes('/admin/reserve')) {
        return hasPermission('*') || hasPermission('manage grades');
    }
    return true;
}

export async function initAdminStore(user) {
    adminCache.user = user;
    const profile = await getProfileByIdOrEmail(user);
    adminCache.profile = profile?.data || {};
    adminCache.profileId = profile?.id || (user.displayName || user.email.split('@')[0]).toLowerCase();

    const configSnap = await getDoc(doc(db, 'config', 'admin'));
    adminCache.config = configSnap.exists()
        ? { viewAdminPanel: false, permissions: [], ...configSnap.data() }
        : { viewAdminPanel: false, permissions: [] };

    await loadAllGrades();
    adminCache.permissions = await computeUserPermissions(adminCache.profile);
    adminCache.loaded = true;

    console.log('Profil :', adminCache.profile);
    console.log('Grades Firestore :', adminCache.grades);
    console.log('Permissions calculées :', Array.from(adminCache.permissions));

    return adminCache;
}
