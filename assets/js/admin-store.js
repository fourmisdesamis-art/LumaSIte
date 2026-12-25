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
    config: { viewAdminPanel: false },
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

// Calcule toutes les permissions à partir des grades du profil + admin:true
export async function computeUserPermissions(profileData) {
    const perms = new Set();
    if (!profileData) return perms;

    const userGradeNames = (profileData.grades || []).map((g) => String(g).toLowerCase());
    const grades = adminCache.grades.length ? adminCache.grades : await loadAllGrades();

    for (const g of grades) {
        const gName = String(g.name || '').toLowerCase();
        if (!userGradeNames.includes(gName)) continue;

        // Catégorie Haute Administration => toutes les permissions
        if ((g.category || '').toLowerCase() === 'haute administration') {
            perms.add('*');
        }

        (g.permissions || []).forEach((p) => perms.add(String(p).toLowerCase()));

        // Permission automatique liée au serveur (ex: grade create azur)
        if (g.server) {
            perms.add(`grade create ${String(g.server).toLowerCase()}`);
        }
    }

    if (profileData.admin) perms.add('*');

    // viewAdminPanel global donne accès à view admin panel
    if (adminCache.config.viewAdminPanel) {
        perms.add('view admin panel');
    }

    return perms;
}

export function hasPermission(perm) {
    if (adminCache.permissions.has('*')) return true;
    return adminCache.permissions.has(String(perm).toLowerCase());
}

export function hasAnyAdminAccess() {
    return (
        adminCache.config.viewAdminPanel ||
        adminCache.permissions.has('*') ||
        adminCache.permissions.has('view admin panel')
    );
}

// Vérifie si l'utilisateur peut voir la page admin actuelle, sinon bloque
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
    adminCache.config = configSnap.exists() ? configSnap.data() : { viewAdminPanel: false };

    await loadAllGrades();
    adminCache.permissions = await computeUserPermissions(adminCache.profile);
    adminCache.loaded = true;

    return adminCache;
}
