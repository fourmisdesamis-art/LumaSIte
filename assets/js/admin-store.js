import {
    db,
    doc,
    getDoc,
    collection,
    getDocs
} from '/assets/js/firebase-config.js';

// Cache local pour éviter de recharger à chaque navigation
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

// Calcule toutes les permissions d'un profil à partir de ses grades
export async function computeUserPermissions(profileData) {
    const perms = new Set();

    if (!profileData) return perms;

    const userGradeNames = profileData.grades || [];
    const grades = adminCache.grades.length ? adminCache.grades : await loadAllGrades();

    for (const g of grades) {
        if (userGradeNames.includes(g.name)) {
            // Si grade Haute Administration → toutes les permissions
            if (g.category === 'Haute Administration') {
                perms.add('*');
            }
            (g.permissions || []).forEach((p) => perms.add(p));
            // Permission spéciale création de grades pour un serveur
            if (g.server) {
                perms.add(`grade create ${g.server.toLowerCase()}`);
            }
        }
    }

    if (profileData.admin) perms.add('*');
    return perms;
}

export function hasPermission(perm) {
    if (adminCache.permissions.has('*')) return true;
    return adminCache.permissions.has(perm);
}

export function hasAnyAdminAccess() {
    return (
        adminCache.config.viewAdminPanel ||
        adminCache.permissions.has('*') ||
        adminCache.permissions.has('view admin panel')
    );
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
