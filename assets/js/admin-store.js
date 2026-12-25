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

// Charge les grades triés : Haute Administration d'abord, puis Staffs Serveurs, puis par order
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

// Retourne l'order le plus petit (donc le plus haut) parmi les grades du joueur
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

export function canAssignGrade(targetGrade) {
    if (hasPermission('*')) return true;
    const myTop = getUserTopOrder();
    const targetOrd = typeof targetGrade.order === 'number' ? targetGrade.order : 999;
    // On ne peut attribuer qu'un grade strictement plus bas (order plus grand)
    return targetOrd > myTop;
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

// Renvoie la permission manquante pour la page courante, ou null si OK
export function getMissingPermissionForCurrentPage() {
    const p = window.location.pathname;

    if (!hasAnyAdminAccess()) return 'view admin panel';

    if (p.includes('/admin/grade')) {
        if (hasPermission('manage grades') || hasPermission('grade create azur') || hasPermission('*')) return null;
        return 'manage grades';
    }
    if (p.includes('/admin/members')) {
        if (hasPermission('manage members') || hasPermission('manage grades') || hasPermission('*')) return null;
        return 'manage members';
    }
    if (p.includes('/admin/articles')) {
        if (hasPermission('create article') || hasPermission('manage articles') || hasPermission('*')) return null;
        return 'create article';
    }
    if (p.includes('/admin/reserve')) {
        if (hasPermission('*') || hasPermission('manage grades')) return null;
        return 'manage grades';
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
