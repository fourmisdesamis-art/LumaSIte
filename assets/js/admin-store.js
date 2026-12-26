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

export function normalize(str) {
    return String(str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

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

    list.sort((a, b) => {
        const catA = normalize(a.category) === 'haute administration' ? 0 : 1;
        const catB = normalize(b.category) === 'haute administration' ? 0 : 1;
        if (catA !== catB) return catA - catB;
        const ordA = typeof a.order === 'number' ? a.order : 999;
        const ordB = typeof b.order === 'number' ? b.order : 999;
        return ordA - ordB;
    });

    adminCache.grades = list;
    return list;
}

export async function computeUserPermissions(profileData) {
    const perms = new Set();
    if (!profileData) return perms;

    let rawGrades = profileData.grades || [];
    if (typeof rawGrades === 'string') rawGrades = [rawGrades];
    const userGradeNames = rawGrades.map(normalize);

    const grades = adminCache.grades.length ? adminCache.grades : await loadAllGrades();

    for (const g of grades) {
        const gName = normalize(g.name);
        const gId = normalize(g.id);
        const match = userGradeNames.includes(gName) || userGradeNames.includes(gId);
        if (!match) continue;

        if (normalize(g.category) === 'haute administration') {
            perms.add('*');
        }

        (g.permissions || []).forEach((p) => perms.add(normalize(p)));
        if (g.server) perms.add(`grade create ${normalize(g.server)}`);
    }

    (profileData.permissions || []).forEach((p) => perms.add(normalize(p)));
    if (profileData.admin === true) perms.add('*');
    if (adminCache.config.viewAdminPanel) perms.add('view admin panel');
    (adminCache.config.permissions || []).forEach((p) => perms.add(normalize(p)));

    return perms;
}

export function hasPermission(perm) {
    if (adminCache.permissions.has('*')) return true;
    return adminCache.permissions.has(normalize(perm));
}

export function isHighAdmin() {
    return adminCache.permissions.has('*');
}

export function getCreatableServers() {
    const servers = new Set();
    adminCache.permissions.forEach((p) => {
        if (p.startsWith('grade create ')) {
            servers.add(p.replace('grade create ', '').trim());
        }
    });
    return Array.from(servers);
}

export function hasAnyAdminAccess() {
    return (
        adminCache.config.viewAdminPanel ||
        adminCache.permissions.has('*') ||
        adminCache.permissions.has('view admin panel') ||
        adminCache.profile?.admin === true
    );
}

export function getUserTopOrder() {
    let top = 999;
    const rawGrades = adminCache.profile?.grades || [];
    const names = (Array.isArray(rawGrades) ? rawGrades : [rawGrades]).map(normalize);

    for (const g of adminCache.grades) {
        if (names.includes(normalize(g.name)) || names.includes(normalize(g.id))) {
            const ord = typeof g.order === 'number' ? g.order : 999;
            if (ord < top) top = ord;
        }
    }
    return top;
}

export function canManageGrade(targetGrade) {
    if (!targetGrade) return false;
    if (isHighAdmin()) return true;

    const targetCat = normalize(targetGrade.category);
    const userTop = getUserTopOrder();
    const targetOrd = typeof targetGrade.order === 'number' ? targetGrade.order : 999;

    if (targetCat === 'haute administration') return false;
    if (targetOrd <= userTop) return false;

    const myGrades = (adminCache.profile?.grades || []).map(normalize);
    if (myGrades.includes(normalize(targetGrade.name)) || myGrades.includes(normalize(targetGrade.id))) {
        return false;
    }

    if (hasPermission('manage grades')) return true;
    if (targetGrade.server && hasPermission(`grade create ${normalize(targetGrade.server)}`)) return true;

    return false;
}

export function canCreateGrade(category, server) {
    if (isHighAdmin()) return true;

    if (normalize(category) === 'haute administration') return false;

    if (hasPermission('manage grades')) return true;
    if (server && hasPermission(`grade create ${normalize(server)}`)) return true;

    return false;
}

export function canAssignGrade(targetGrade) {
    if (!targetGrade) return false;
    if (isHighAdmin()) return true;

    const targetCat = normalize(targetGrade.category);
    if (targetCat === 'haute administration') return false;

    const userTop = getUserTopOrder();
    const targetOrd = typeof targetGrade.order === 'number' ? targetGrade.order : 999;

    if (targetOrd <= userTop) return false;

    if (hasPermission('manage members') || hasPermission('manage grades')) return true;

    return false;
}

export function canReorderGrades() {
    return isHighAdmin();
}

export function canViewLogs() {
    return isHighAdmin() || hasPermission('view logs');
}

export function getMissingPermissionForCurrentPage() {
    const p = window.location.pathname;

    if (!hasAnyAdminAccess()) return 'view admin panel';

    if (p.includes('/admin/grade')) {
        if (
            isHighAdmin() ||
            hasPermission('manage grades') ||
            getCreatableServers().length > 0
        ) {
            return null;
        }
        return 'manage grades';
    }
    if (p.includes('/admin/members')) {
        if (isHighAdmin() || hasPermission('manage members') || hasPermission('manage grades')) return null;
        return 'manage members';
    }
    if (p.includes('/admin/articles')) {
        if (isHighAdmin() || hasPermission('create article') || hasPermission('manage articles')) return null;
        return 'create article';
    }
    if (p.includes('/admin/reserve')) {
        if (isHighAdmin() || hasPermission('manage grades')) return null;
        return 'manage grades';
    }
    if (p.includes('/admin/logs')) {
        if (isHighAdmin() || hasPermission('view logs')) return null;
        return 'view logs';
    }
    return null;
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

    return adminCache;
}
