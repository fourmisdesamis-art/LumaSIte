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
    getDocs
} from '/assets/js/firebase-config.js';

import { arrayUnion, arrayRemove } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { extractHeadFromSkin } from '/assets/js/skin-utils.js';

const deniedEl = document.getElementById('accessDenied');
const appEl = document.getElementById('adminApp');

const path = window.location.pathname;
const isReservePage = path.includes('/admin/reserve');
const isGradePage = path.includes('/admin/grade');
const isMembersPage = path.includes('/admin/members');

const ADMIN_EMAILS = ['ton-email@exemple.com'];

document.getElementById('backBtn')?.addEventListener('click', () => window.history.back());

async function getProfileDoc(user) {
    const pseudo = (user.displayName || user.email.split('@')[0]).trim().toLowerCase();
    let snap = await getDoc(doc(db, 'profiles', pseudo));
    if (snap.exists()) return { id: snap.id, data: snap.data() };

    const capitalized = pseudo.charAt(0).toUpperCase() + pseudo.slice(1);
    snap = await getDoc(doc(db, 'profiles', capitalized));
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

    const isAdmin = !!userData.admin || ADMIN_EMAILS.includes((user.email || '').toLowerCase());
    const canView = isAdmin || !!config.viewAdminPanel;

    if (!canView) {
        if (appEl) appEl.style.display = 'none';
        if (deniedEl) deniedEl.style.display = 'flex';
        return;
    }

    if (appEl) appEl.style.display = 'flex';
    if (deniedEl) deniedEl.style.display = 'none';

    document.getElementById('sidebarPseudo').textContent = pseudo;
    document.getElementById('sidebarEmail').textContent = user.email;
    document.getElementById('topbarPseudo').textContent = pseudo;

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

    if (isReservePage) initReserved(config, isAdmin);
    if (isGradePage) {
        initColorPalette();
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

// ===== RÉSERVÉ =====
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
        // Autorise le clic dès qu'on est dans le panel (ou admin), pour pouvoir désactiver aussi
        const nextValue = !current;

        try {
            await setDoc(doc(db, 'config', 'admin'), { viewAdminPanel: nextValue }, { merge: true });
            current = nextValue;
            updateUI();
            msg.textContent = current
                ? 'Permission activée pour tous les membres.'
                : 'Permission désactivée pour tous les membres.';
            msg.style.color = '#16a34a';
        } catch (err) {
            console.error(err);
            msg.textContent = 'Erreur lors de la mise à jour (vérifie les règles Firestore).';
            msg.style.color = '#dc2626';
        }
    });
}

// ===== GRADES =====
function initColorPalette() {
    const palette = document.getElementById('colorPalette');
    const colorInput = document.getElementById('gradeColorInput');
    if (!palette || !colorInput) return;

    palette.querySelectorAll('.color-dot').forEach((dot) => {
        dot.addEventListener('click', () => {
            palette.querySelectorAll('.color-dot').forEach((d) => d.classList.remove('selected'));
            dot.classList.add('selected');
            colorInput.value = dot.dataset.color;
        });
    });
    palette.querySelector('.color-dot')?.classList.add('selected');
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
        const perms = (g.permissions || []).join(', ') || 'Aucune permission';
        row.innerHTML = `
            <div class="grade-meta">
                <span class="grade-pill" style="color:${g.color || '#1d4ed8'};background:${(g.color || '#1d4ed8')}1a">${g.name}</span>
                <span class="grade-sub">Serveur : ${g.server || 'aucun'} · Permissions : ${perms}</span>
            </div>
            <div class="grade-actions">
                <button class="grade-edit" data-id="${d.id}" type="button">Modifier</button>
                <button class="grade-delete" data-id="${d.id}" type="button">Supprimer</button>
            </div>
        `;
        listEl.appendChild(row);
    });

    listEl.querySelectorAll('.grade-edit').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const snapDoc = await getDoc(doc(db, 'grades', btn.dataset.id));
            if (!snapDoc.exists()) return;
            const g = snapDoc.data();

            document.getElementById('editGradeId').value = btn.dataset.id;
            document.getElementById('gradeNameInput').value = g.name || '';
            document.getElementById('gradeColorInput').value = g.color || '#2563eb';
            document.getElementById('gradeServerInput').value = g.server || 'azur';

            document.querySelectorAll('#gradePermissionsBox input[type="checkbox"]').forEach((cb) => {
                cb.checked = (g.permissions || []).includes(cb.value);
            });

            document.querySelectorAll('#colorPalette .color-dot').forEach((dot) => {
                dot.classList.toggle('selected', dot.dataset.color === (g.color || '#2563eb'));
            });

            document.getElementById('gradeFormTitle').textContent = 'Modifier le grade';
            document.getElementById('createGradeBtn').textContent = 'Enregistrer';
            document.getElementById('cancelEditGradeBtn').style.display = 'inline-flex';
        });
    });

    listEl.querySelectorAll('.grade-delete').forEach((btn) => {
        btn.addEventListener('click', async () => {
            await deleteDoc(doc(db, 'grades', btn.dataset.id));
            await loadGrades();
        });
    });
}

function initCreateGrade() {
    const btn = document.getElementById('createGradeBtn');
    const cancelBtn = document.getElementById('cancelEditGradeBtn');
    if (!btn) return;

    cancelBtn?.addEventListener('click', () => {
        document.getElementById('editGradeId').value = '';
        document.getElementById('gradeNameInput').value = '';
        document.getElementById('gradeFormTitle').textContent = 'Créer un grade';
        btn.textContent = 'Créer';
        cancelBtn.style.display = 'none';
    });

    btn.addEventListener('click', async () => {
        const editId = document.getElementById('editGradeId').value;
        const name = document.getElementById('gradeNameInput').value.trim();
        const color = document.getElementById('gradeColorInput').value || '#2563eb';
        const server = document.getElementById('gradeServerInput').value;
        const permissions = Array.from(
            document.querySelectorAll('#gradePermissionsBox input[type="checkbox"]:checked')
        ).map((cb) => cb.value);
        const msg = document.getElementById('gradeMsg');

        if (!name) {
            msg.textContent = 'Entre un nom de grade.';
            msg.style.color = '#dc2626';
            return;
        }

        try {
            const id = editId || name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
            await setDoc(doc(db, 'grades', id), {
                name,
                color,
                server,
                permissions,
                createdAt: new Date().toISOString()
            }, { merge: true });

            msg.textContent = editId ? 'Grade modifié.' : 'Grade créé.';
            msg.style.color = '#16a34a';

            document.getElementById('editGradeId').value = '';
            document.getElementById('gradeNameInput').value = '';
            document.getElementById('gradeFormTitle').textContent = 'Créer un grade';
            btn.textContent = 'Créer';
            cancelBtn.style.display = 'none';

            await loadGrades();
        } catch (err) {
            console.error(err);
            msg.textContent = 'Erreur lors de l’enregistrement.';
            msg.style.color = '#dc2626';
        }
    });
}

// ===== MEMBRES =====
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
                    ${(m.grades || [])
                        .map(
                            (g) => `
                        <span class="member-grade-tag">
                            ${g}
                            <button class="member-grade-remove" data-member="${m.id}" data-grade="${g}" type="button">×</button>
                        </span>`
                        )
                        .join('')}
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

        row.querySelectorAll('.member-grade-remove').forEach((btn) => {
            btn.addEventListener('click', async () => {
                try {
                    await updateDoc(doc(db, 'profiles', btn.dataset.member), {
                        grades: arrayRemove(btn.dataset.grade)
                    });
                    await loadMembers(filter);
                } catch (err) {
                    console.error(err);
                }
            });
        });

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
                try {
                    await updateDoc(doc(db, 'profiles', m.id), {
                        grades: arrayUnion(item.dataset.grade)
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
