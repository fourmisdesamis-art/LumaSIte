import {
    auth,
    db,
    onAuthStateChanged,
    doc,
    getDoc,
    setDoc,
    updateDoc,
    deleteDoc,
    collection,
    getDocs,
    arrayUnion
} from '/assets/js/firebase-config.js';
import { extractHeadFromSkin } from '/assets/js/skin-utils.js';

const deniedEl = document.getElementById('accessDenied');
const appEl = document.getElementById('adminApp');

const path = window.location.pathname;
const isReservePage = path.includes('/admin/reserve');
const isGradePage = path.includes('/admin/grade');
const isMembersPage = path.includes('/admin/members');

// 👉 Mets ton email admin ici en secours si le champ admin:true ne passe pas
const ADMIN_EMAILS = [
    'ton-email@exemple.com'
];

document.getElementById('backBtn')?.addEventListener('click', () => {
    window.history.back();
});

// Récupère le profil Firestore en essayant plusieurs clés
async function getProfileDoc(user) {
    const pseudo = (user.displayName || user.email.split('@')[0]).trim().toLowerCase();

    // 1) Par pseudo en minuscule
    let snap = await getDoc(doc(db, 'profiles', pseudo));
    if (snap.exists()) return { id: snap.id, data: snap.data() };

    // 2) Par pseudo avec majuscule initiale
    const capitalized = pseudo.charAt(0).toUpperCase() + pseudo.slice(1);
    snap = await getDoc(doc(db, 'profiles', capitalized));
    if (snap.exists()) return { id: snap.id, data: snap.data() };

    // 3) Par UID
    snap = await getDoc(doc(db, 'profiles', user.uid));
    if (snap.exists()) return { id: snap.id, data: snap.data() };

    // 4) Par email (parcours de tous les profils)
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

onAuthStateChanged(auth, async (user) => {
    if (!user) {
        window.location.href = '/login/';
        return;
    }

    const profile = await getProfileDoc(user);
    const userData = profile?.data || {};
    const pseudo = userData.pseudo || user.displayName || user.email.split('@')[0];

    const configSnap = await getDoc(doc(db, 'config', 'admin'));
    const config = configSnap.exists() ? configSnap.data() : { viewAdminPanel: false };

    const isAdmin =
        !!userData.admin ||
        ADMIN_EMAILS.includes((user.email || '').toLowerCase());

    const canView = isAdmin || !!config.viewAdminPanel;

    console.log('Admin check:', {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        profileId: profile?.id,
        userDataAdmin: userData.admin,
        isAdmin,
        viewAdminPanel: config.viewAdminPanel,
        canView
    });

    if (!canView) {
        if (appEl) appEl.style.display = 'none';
        if (deniedEl) deniedEl.style.display = 'flex';
        return;
    }

    if (appEl) appEl.style.display = 'flex';
    if (deniedEl) deniedEl.style.display = 'none';

    const setText = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    };
    setText('sidebarPseudo', pseudo);
    setText('sidebarEmail', user.email);
    setText('topbarPseudo', pseudo);

    const avatarEls = [
        document.getElementById('sidebarAvatar'),
        document.getElementById('topbarAvatar')
    ];
    avatarEls.forEach((el) => { if (el) el.textContent = pseudo.charAt(0).toUpperCase(); });

    if (userData.activeSkin) {
        const headUrl = await extractHeadFromSkin(userData.activeSkin);
        avatarEls.forEach((el) => {
            if (el) el.innerHTML = `<img src="${headUrl}" alt="Avatar">`;
        });
    }

    const globalSearch = document.getElementById('globalSearch');
    if (globalSearch) {
        globalSearch.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && globalSearch.value.trim()) {
                window.location.href = `/admin/members/?q=${encodeURIComponent(globalSearch.value.trim())}`;
            }
        });
        window.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                globalSearch.focus();
            }
        });
    }

    if (isReservePage) {
        initReserved(config, isAdmin);
    }

    if (isGradePage) {
        await loadGrades();
        initCreateGrade();
    }

    if (isMembersPage) {
        const params = new URLSearchParams(window.location.search);
        const initialQ = params.get('q') || '';
        const input = document.getElementById('memberSearchInput');
        if (input) input.value = initialQ;
        await loadMembers(initialQ);
        initMemberSearch();
    }
});

function initReserved(config, isAdmin) {
    const toggle = document.getElementById('toggleViewAdmin');
    const stateEl = document.getElementById('viewAdminState');
    const msg = document.getElementById('reservedMsg');

    let current = !!config.viewAdminPanel;

    const updateUI = () => {
        toggle.setAttribute('aria-pressed', current ? 'true' : 'false');
        stateEl.textContent = current ? 'Oui' : 'Non';
    };

    updateUI();

    toggle.addEventListener('click', async () => {
        if (!isAdmin) {
            msg.textContent = 'Seul un administrateur principal peut modifier cette permission.';
            msg.style.color = '#dc2626';
            return;
        }

        current = !current;
        try {
            await setDoc(doc(db, 'config', 'admin'), { viewAdminPanel: current }, { merge: true });
            updateUI();
            msg.textContent = 'Permission mise à jour.';
            msg.style.color = '#16a34a';
        } catch (err) {
            console.error(err);
            msg.textContent = 'Erreur lors de la mise à jour.';
            msg.style.color = '#dc2626';
        }
    });
}

async function loadGrades() {
    const listEl = document.getElementById('gradesList');
    if (!listEl) return;

    const snap = await getDocs(collection(db, 'grades'));
    if (snap.empty) {
        listEl.innerHTML = '<p class="admin-empty">Aucun grade créé pour le moment.</p>';
        return;
    }

    listEl.innerHTML = '';
    snap.forEach((d) => {
        const g = d.data();
        const row = document.createElement('div');
        row.className = 'grade-row';
        row.innerHTML = `
            <span class="grade-pill" style="color:${g.color || '#1d4ed8'}">${g.name}</span>
            <button class="grade-delete" data-id="${d.id}" type="button">Supprimer</button>
        `;
        listEl.appendChild(row);
    });

    listEl.querySelectorAll('.grade-delete').forEach((btn) => {
        btn.addEventListener('click', async () => {
            try {
                await deleteDoc(doc(db, 'grades', btn.dataset.id));
                await loadGrades();
            } catch (err) {
                console.error(err);
            }
        });
    });
}

function initCreateGrade() {
    const btn = document.getElementById('createGradeBtn');
    if (!btn) return;

    btn.addEventListener('click', async () => {
        const nameInput = document.getElementById('gradeNameInput');
        const colorInput = document.getElementById('gradeColorInput');
        const msg = document.getElementById('gradeMsg');

        const name = nameInput.value.trim();
        const color = colorInput.value.trim() || '#2563eb';

        if (!name) {
            msg.textContent = 'Entre un nom de grade.';
            msg.style.color = '#dc2626';
            return;
        }

        try {
            const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
            await setDoc(doc(db, 'grades', id), { name, color, createdAt: new Date().toISOString() });
            nameInput.value = '';
            msg.textContent = 'Grade créé.';
            msg.style.color = '#16a34a';
            await loadGrades();
        } catch (err) {
            console.error(err);
            msg.textContent = 'Erreur lors de la création.';
            msg.style.color = '#dc2626';
        }
    });
}

let allGrades = [];

async function loadMembers(filter = '') {
    const listEl = document.getElementById('membersList');
    if (!listEl) return;

    listEl.innerHTML = '<p class="admin-empty">Chargement...</p>';

    const gradesSnap = await getDocs(collection(db, 'grades'));
    allGrades = [];
    gradesSnap.forEach((d) => allGrades.push({ id: d.id, ...d.data() }));

    const snap = await getDocs(collection(db, 'profiles'));
    const members = [];
    snap.forEach((d) => {
        const data = d.data();
        const pseudo = data.pseudo || d.id;
        if (
            !filter ||
            pseudo.toLowerCase().includes(filter.toLowerCase()) ||
            (data.email || '').toLowerCase().includes(filter.toLowerCase())
        ) {
            members.push({ id: d.id, ...data, pseudo });
        }
    });

    if (!members.length) {
        listEl.innerHTML = '<p class="admin-empty">Aucun membre trouvé.</p>';
        return;
    }

    listEl.innerHTML = '';

    for (const m of members) {
        let avatarHtml = m.pseudo.charAt(0).toUpperCase();
        if (m.activeSkin) {
            const headUrl = await extractHeadFromSkin(m.activeSkin);
            avatarHtml = `<img src="${headUrl}" alt="${m.pseudo}">`;
        }

        const row = document.createElement('div');
        row.className = 'member-row';
        row.innerHTML = `
            <div class="member-left">
                <div class="member-avatar">${avatarHtml}</div>
                <div class="member-info">
                    <strong>${m.pseudo}</strong>
                    <span>${m.email || ''}</span>
                </div>
            </div>
            <div class="member-right">
                <div class="member-grades">
                    ${(m.grades || []).map((g) => `<span class="member-grade-tag">${g}</span>`).join('')}
                </div>
                <button class="member-menu-btn" type="button">⋮</button>
            </div>
            <div class="member-menu">
                <div class="member-menu-title">Ajouter un grade</div>
                ${
                    allGrades.length
                        ? allGrades
                              .map((g) => `<button class="member-menu-item" data-grade="${g.name}">${g.name}</button>`)
                              .join('')
                        : '<div class="member-menu-item" style="color:#94a3b8;cursor:default;">Aucun grade créé</div>'
                }
            </div>
        `;

        listEl.appendChild(row);

        const menuBtn = row.querySelector('.member-menu-btn');
        const menu = row.querySelector('.member-menu');

        menuBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            document.querySelectorAll('.member-menu.open').forEach((mm) => {
                if (mm !== menu) mm.classList.remove('open');
            });
            menu.classList.toggle('open');
        });

        menu.querySelectorAll('.member-menu-item[data-grade]').forEach((item) => {
            item.addEventListener('click', async () => {
                const gradeName = item.dataset.grade;
                try {
                    await updateDoc(doc(db, 'profiles', m.id), {
                        grades: arrayUnion(gradeName)
                    });
                    menu.classList.remove('open');
                    await loadMembers(filter);
                } catch (err) {
                    console.error(err);
                }
            });
        });
    }
}

document.addEventListener('click', () => {
    document.querySelectorAll('.member-menu.open').forEach((mm) => mm.classList.remove('open'));
});

function initMemberSearch() {
    const input = document.getElementById('memberSearchInput');
    const btn = document.getElementById('memberSearchBtn');
    if (!input || !btn) return;

    btn.addEventListener('click', () => loadMembers(input.value.trim()));
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') loadMembers(input.value.trim());
    });
}
