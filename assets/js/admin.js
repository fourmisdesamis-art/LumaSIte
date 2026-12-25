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
import {
    initAdminStore,
    adminCache,
    hasPermission,
    hasAnyAdminAccess,
    canAccessCurrentAdminPage,
    loadAllGrades
} from '/assets/js/admin-store.js';

const deniedEl = document.getElementById('accessDenied');
const appEl = document.getElementById('adminApp');
const path = window.location.pathname;

document.getElementById('backBtn')?.addEventListener('click', () => window.history.back());

// Préchargement instantané des autres pages admin
['/admin/', '/admin/reserve/', '/admin/grade/', '/admin/members/', '/admin/articles/'].forEach((href) => {
    if (!path.startsWith(href)) {
        const link = document.createElement('link');
        link.rel = 'prefetch';
        link.href = href;
        document.head.appendChild(link);
    }
});

onAuthStateChanged(auth, async (user) => {
    if (!user) {
        window.location.href = '/login/';
        return;
    }

    await initAdminStore(user);

    if (!hasAnyAdminAccess() || !canAccessCurrentAdminPage()) {
        if (appEl) appEl.style.display = 'none';
        if (deniedEl) deniedEl.style.display = 'flex';
        return;
    }

    if (appEl) appEl.style.display = 'flex';
    if (deniedEl) deniedEl.style.display = 'none';

    const pseudo = adminCache.profile.pseudo || user.displayName || user.email.split('@')[0];
    document.getElementById('sidebarPseudo').textContent = pseudo;
    document.getElementById('sidebarEmail').textContent = user.email;
    document.getElementById('topbarPseudo').textContent = pseudo;

    const avatarEls = [
        document.getElementById('sidebarAvatar'),
        document.getElementById('topbarAvatar')
    ];
    avatarEls.forEach((el) => { if (el) el.textContent = pseudo.charAt(0).toUpperCase(); });

    if (adminCache.profile.activeSkin) {
        const headUrl = await extractHeadFromSkin(adminCache.profile.activeSkin);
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

    if (path.includes('/admin/reserve')) initReserved();
    else if (path.includes('/admin/grade')) {
        initColorPalette();
        await loadGrades();
        initCreateGrade();
    } else if (path.includes('/admin/members')) {
        const params = new URLSearchParams(window.location.search);
        const initialQ = params.get('q') || '';
        const input = document.getElementById('memberSearchInput');
        if (input) input.value = initialQ;
        await loadMembers(initialQ);
        initMemberSearch();
    } else if (path.includes('/admin/articles')) {
        await initArticlesPage();
    }
});

// ===== RÉSERVÉ =====
function initReserved() {
    const toggle = document.getElementById('toggleViewAdmin');
    const stateEl = document.getElementById('viewAdminState');
    const msg = document.getElementById('reservedMsg');
    if (!toggle) return;

    let current = !!adminCache.config.viewAdminPanel;

    const updateUI = () => {
        toggle.setAttribute('aria-pressed', current ? 'true' : 'false');
        if (stateEl) stateEl.textContent = current ? 'Oui' : 'Non';
    };
    updateUI();

    toggle.addEventListener('click', async () => {
        current = !current;
        try {
            await setDoc(doc(db, 'config', 'admin'), { viewAdminPanel: current }, { merge: true });
            adminCache.config.viewAdminPanel = current;
            if (current) adminCache.permissions.add('view admin panel');
            else adminCache.permissions.delete('view admin panel');

            updateUI();
            if (msg) {
                msg.textContent = current
                    ? 'Permission activée pour tous les membres.'
                    : 'Permission désactivée pour tous les membres.';
                msg.style.color = '#16a34a';
            }
        } catch (err) {
            console.error(err);
            if (msg) {
                msg.textContent = 'Erreur lors de la mise à jour.';
                msg.style.color = '#dc2626';
            }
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

    const grades = await loadAllGrades();

    if (!grades.length) {
        listEl.innerHTML = '<p class="admin-empty">Aucun grade créé pour le moment.</p>';
        return;
    }

    listEl.innerHTML = '';
    grades.forEach((g) => {
        const row = document.createElement('div');
        row.className = 'grade-row';
        const perms = (g.permissions || []).join(', ') || 'Aucune permission';
        row.innerHTML = `
            <div class="grade-meta">
                <span class="grade-pill" style="color:${g.color || '#1d4ed8'};background:${(g.color || '#1d4ed8')}1a">${g.name}</span>
                <span class="grade-sub">${g.category || 'Staff'} · Serveur : ${g.server || 'aucun'} · Permissions : ${perms}</span>
            </div>
            <div class="grade-actions">
                <button class="grade-edit" data-id="${g.id}" type="button">Modifier</button>
                <button class="grade-delete" data-id="${g.id}" type="button">Supprimer</button>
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
            document.getElementById('gradeCategoryInput').value = g.category || 'Staffs Serveurs';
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
            toggleServerField();
        });
    });

    listEl.querySelectorAll('.grade-delete').forEach((btn) => {
        btn.addEventListener('click', async () => {
            await deleteDoc(doc(db, 'grades', btn.dataset.id));
            await loadGrades();
        });
    });
}

function toggleServerField() {
    const category = document.getElementById('gradeCategoryInput')?.value;
    const serverField = document.getElementById('serverField');
    if (serverField) {
        serverField.style.display = category === 'Staffs Serveurs' ? 'flex' : 'none';
    }
}

function initCreateGrade() {
    const btn = document.getElementById('createGradeBtn');
    const cancelBtn = document.getElementById('cancelEditGradeBtn');
    const categoryInput = document.getElementById('gradeCategoryInput');
    if (!btn) return;

    categoryInput?.addEventListener('change', toggleServerField);
    toggleServerField();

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
        const category = categoryInput?.value || 'Staffs Serveurs';
        const server = category === 'Staffs Serveurs'
            ? (document.getElementById('gradeServerInput')?.value || 'azur')
            : null;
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
            const dataToSave = {
                name,
                color,
                category,
                server,
                permissions,
                createdAt: new Date().toISOString()
            };
            if (server) {
                dataToSave.permissions = Array.from(new Set([...permissions, `grade create ${server.toLowerCase()}`]));
            }

            await setDoc(doc(db, 'grades', id), dataToSave, { merge: true });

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
    allGrades = await loadAllGrades();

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

// ===== ARTICLES (création, édition, suppression, un seul bloc HTML/CSS/JS) =====
async function initArticlesPage() {
    const canManage = hasPermission('create article') || hasPermission('manage articles');
    if (!canManage) return;

    const modeSimpleBtn = document.getElementById('modeSimpleBtn');
    const modeCodeBtn = document.getElementById('modeCodeBtn');
    const simpleFields = document.getElementById('simpleFields');
    const codeFields = document.getElementById('codeFields');

    modeSimpleBtn?.addEventListener('click', () => {
        modeSimpleBtn.classList.add('active');
        modeCodeBtn.classList.remove('active');
        simpleFields.style.display = 'flex';
        codeFields.style.display = 'none';
    });

    modeCodeBtn?.addEventListener('click', () => {
        modeCodeBtn.classList.add('active');
        modeSimpleBtn.classList.remove('active');
        codeFields.style.display = 'flex';
        simpleFields.style.display = 'none';
    });

    // Charge la liste des articles existants avec Modifier / Supprimer
    await loadArticlesList();

    const publishBtn = document.getElementById('publishArticleBtn');
    publishBtn?.addEventListener('click', async () => {
        const editId = document.getElementById('editArticleId')?.value || '';
        const title = document.getElementById('articleTitle').value.trim();
        const category = document.getElementById('articleCategory').value;
        const excerpt = document.getElementById('articleExcerpt').value.trim();
        const msg = document.getElementById('articleMsg');

        const isSimple = modeSimpleBtn?.classList.contains('active');

        let content = '';
        let image = '';

        if (isSimple) {
            const text = document.getElementById('simpleText').value.trim();
            image = document.getElementById('simpleImage').value.trim();
            content = `<p>${text.replace(/\n/g, '</p><p>')}</p>`;
        } else {
            const html = document.getElementById('codeHtml').value;
            const css = document.getElementById('codeCss').value;
            const js = document.getElementById('codeJs').value;

            // Un seul bloc complet avec style + html + script
            content = `
<div class="article-custom-block">
<style>
${css}
</style>
${html}
<script>
${js}
<\/script>
</div>
`;
        }

        if (!title || !excerpt) {
            msg.textContent = 'Titre et résumé obligatoires.';
            msg.style.color = '#dc2626';
            return;
        }

        try {
            const id = editId || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
            await setDoc(doc(db, 'articles', id), {
                id,
                title,
                category,
                excerpt,
                content,
                image: image || '/assets/img/GalactiqueUpdateMJ.png',
                author: adminCache.profile.pseudo || 'Lumalia',
                authorId: adminCache.profileId || '',
                readTime: '3 min',
                views: 0,
                comments: 0,
                date: new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }),
                createdAt: new Date().toISOString()
            }, { merge: true });

            msg.textContent = editId ? 'Article modifié !' : 'Article publié !';
            msg.style.color = '#16a34a';

            document.getElementById('editArticleId').value = '';
            document.getElementById('articleTitle').value = '';
            document.getElementById('articleExcerpt').value = '';
            await loadArticlesList();
        } catch (err) {
            console.error(err);
            msg.textContent = 'Erreur lors de la publication.';
            msg.style.color = '#dc2626';
        }
    });
}

async function loadArticlesList() {
    const listEl = document.getElementById('articlesList');
    if (!listEl) return;

    const snap = await getDocs(collection(db, 'articles'));
    if (snap.empty) {
        listEl.innerHTML = '<p class="admin-empty">Aucun article publié.</p>';
        return;
    }

    listEl.innerHTML = '';
    snap.forEach((d) => {
        const a = d.data();
        const row = document.createElement('div');
        row.className = 'grade-row';
        row.innerHTML = `
            <div class="grade-meta">
                <strong>${a.title || d.id}</strong>
                <span class="grade-sub">${a.category || ''} · ${a.date || ''} · par ${a.author || ''}</span>
            </div>
            <div class="grade-actions">
                <a class="grade-edit" href="/actualites/article/?id=${encodeURIComponent(a.id || d.id)}" target="_blank">Voir</a>
                <button class="grade-edit" data-edit="${d.id}" type="button">Modifier</button>
                <button class="grade-delete" data-del="${d.id}" type="button">Supprimer</button>
            </div>
        `;
        listEl.appendChild(row);
    });

    listEl.querySelectorAll('[data-edit]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const snapDoc = await getDoc(doc(db, 'articles', btn.dataset.edit));
            if (!snapDoc.exists()) return;
            const a = snapDoc.data();

            document.getElementById('editArticleId').value = btn.dataset.edit;
            document.getElementById('articleTitle').value = a.title || '';
            document.getElementById('articleCategory').value = a.category || 'Mise à jour';
            document.getElementById('articleExcerpt').value = a.excerpt || '';

            // Si le contenu contient un bloc custom, on repasse en mode HTML/CSS/JS
            if ((a.content || '').includes('article-custom-block')) {
                document.getElementById('modeCodeBtn')?.click();
                const matchHtml = a.content.match(/<style>[\s\S]*?<\/style>([\s\S]*)<script>/);
                if (matchHtml) document.getElementById('codeHtml').value = matchHtml[1].trim();
            } else {
                document.getElementById('modeSimpleBtn')?.click();
                document.getElementById('simpleText').value = (a.content || '').replace(/<\/?p>/g, '\n').trim();
                document.getElementById('simpleImage').value = a.image || '';
            }
        });
    });

    listEl.querySelectorAll('[data-del]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            if (!confirm('Supprimer cet article ?')) return;
            await deleteDoc(doc(db, 'articles', btn.dataset.del));
            await loadArticlesList();
        });
    });
}
