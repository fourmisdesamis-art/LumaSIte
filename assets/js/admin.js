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
import { logAction } from '/assets/js/logger.js';
import {
    initAdminStore,
    adminCache,
    hasPermission,
    isHighAdmin,
    getCreatableServers,
    getMissingPermissionForCurrentPage,
    loadAllGrades,
    canAssignGrade,
    canManageGrade,
    canCreateGrade,
    canReorderGrades,
    canViewLogs,
    normalize
} from '/assets/js/admin-store.js';

const deniedEl = document.getElementById('accessDenied');
const appEl = document.getElementById('adminApp');
const path = window.location.pathname;

const IMGBB_API_KEY = "24caa6941630a33005bf7375722ad310";

document.getElementById('backBtn')?.addEventListener('click', () => window.history.back());

async function uploadToImgBB(file) {
    const formData = new FormData();
    formData.append('image', file);
    const res = await fetch(`https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`, {
        method: 'POST',
        body: formData
    });
    const json = await res.json();
    if (!json.success) throw new Error('Upload ImgBB échoué');
    return json.data.url;
}

function showDenied(missingPerm) {
    if (appEl) appEl.style.display = 'none';
    if (!deniedEl) return;
    deniedEl.style.display = 'flex';

    const title = deniedEl.querySelector('h1');
    const para = deniedEl.querySelector('p');
    const code = deniedEl.querySelector('code');

    if (missingPerm === 'view admin panel') {
        if (title) title.textContent = 'Vous n’avez pas la permission « view admin panel ».';
        if (para) para.textContent = 'Demandez à un administrateur de vous accorder l’accès au panneau d’administration.';
        if (code) code.textContent = 'Permission requise : view admin panel';
    } else {
        if (title) title.textContent = `Vous n’avez pas la permission « ${missingPerm} ».`;
        if (para) para.textContent = 'Cette page nécessite une permission spécifique que votre compte ne possède pas.';
        if (code) code.textContent = `Permission requise : ${missingPerm}`;
    }
}

function filterSidebar() {
    const links = document.querySelectorAll('.sidebar-link');
    links.forEach((link) => {
        const href = link.getAttribute('href') || '';
        let allowed = true;
        if (href.includes('/admin/grade')) {
            allowed = isHighAdmin() || hasPermission('manage grades') || getCreatableServers().length > 0;
        } else if (href.includes('/admin/members')) {
            allowed = isHighAdmin() || hasPermission('manage members') || hasPermission('manage grades');
        } else if (href.includes('/admin/articles')) {
            allowed = isHighAdmin() || hasPermission('create article') || hasPermission('manage articles');
        } else if (href.includes('/admin/reserve')) {
            allowed = isHighAdmin() || hasPermission('manage grades');
        } else if (href.includes('/admin/logs')) {
            allowed = canViewLogs();
        }
        link.style.display = allowed ? 'flex' : 'none';
    });
}

onAuthStateChanged(auth, async (user) => {
    if (!user) {
        window.location.href = '/login/';
        return;
    }

    await initAdminStore(user);

    const missing = getMissingPermissionForCurrentPage();
    if (missing) {
        showDenied(missing);
        return;
    }

    if (appEl) appEl.style.display = 'flex';
    if (deniedEl) deniedEl.style.display = 'none';

    filterSidebar();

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
    } else if (path.includes('/admin/logs')) {
        await initLogsPage();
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
        if (!hasPermission('manage grades') && !isHighAdmin()) {
            if (msg) {
                msg.textContent = 'Permission insuffisante.';
                msg.style.color = '#dc2626';
            }
            return;
        }
        current = !current;
        try {
            await setDoc(doc(db, 'config', 'admin'), { viewAdminPanel: current }, { merge: true });
            adminCache.config.viewAdminPanel = current;
            if (current) adminCache.permissions.add('view admin panel');
            else adminCache.permissions.delete('view admin panel');

            await logAction(
                'admin.reserved.toggle',
                current ? 'Permission view admin panel activée pour tous' : 'Permission view admin panel désactivée pour tous'
            );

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

async function moveGrade(id, direction) {
    if (!canReorderGrades()) return;

    const grades = await loadAllGrades();
    const idx = grades.findIndex((g) => g.id === id);
    if (idx === -1) return;

    const current = grades[idx];
    if (!canManageGrade(current)) return;

    const category = normalize(current.category);
    const sameCategory = grades.filter((g) => normalize(g.category) === category);
    const posInCat = sameCategory.findIndex((g) => g.id === id);

    if (direction === 'top') {
        const first = sameCategory[0];
        const newOrder = first ? (typeof first.order === 'number' ? first.order - 1 : -1) : 0;
        await updateDoc(doc(db, 'grades', id), { order: newOrder });
    } else if (direction === 'bottom') {
        const last = sameCategory[sameCategory.length - 1];
        const newOrder = last ? (typeof last.order === 'number' ? last.order + 1 : 999) : 999;
        await updateDoc(doc(db, 'grades', id), { order: newOrder });
    } else if (direction === 'up' && posInCat > 0) {
        const prev = sameCategory[posInCat - 1];
        const ordA = typeof current.order === 'number' ? current.order : posInCat;
        const ordB = typeof prev.order === 'number' ? prev.order : posInCat - 1;
        await updateDoc(doc(db, 'grades', id), { order: ordB });
        await updateDoc(doc(db, 'grades', prev.id), { order: ordA });
    } else if (direction === 'down' && posInCat < sameCategory.length - 1) {
        const next = sameCategory[posInCat + 1];
        const ordA = typeof current.order === 'number' ? current.order : posInCat;
        const ordB = typeof next.order === 'number' ? next.order : posInCat + 1;
        await updateDoc(doc(db, 'grades', id), { order: ordB });
        await updateDoc(doc(db, 'grades', next.id), { order: ordA });
    }

    await logAction('grade.reorder', `Grade ${current.name} déplacé (${direction})`);
    await loadGrades();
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

    const ha = grades.filter((g) => normalize(g.category) === 'haute administration');
    const staff = grades.filter((g) => normalize(g.category) !== 'haute administration');

    const renderGroup = (title, items) => {
        if (!items.length) return;
        const head = document.createElement('h4');
        head.style.cssText = 'font-size:0.8rem;font-weight:800;color:#64748b;text-transform:uppercase;letter-spacing:0.8px;margin:14px 0 8px;';
        head.textContent = title;
        listEl.appendChild(head);

        items.forEach((g) => {
            const manageable = canManageGrade(g);
            const reorderable = canReorderGrades() && manageable;
            const row = document.createElement('div');
            row.className = 'grade-row';
            const perms = (g.permissions || []).join(', ') || 'Aucune permission';
            row.innerHTML = `
                <div class="grade-meta">
                    <span class="grade-pill" style="color:${g.color || '#1d4ed8'};background:${(g.color || '#1d4ed8')}1a">${g.name}</span>
                    <span class="grade-sub">${g.category || 'Staff'} · Serveur : ${g.server || 'aucun'} · Ordre : ${typeof g.order === 'number' ? g.order : '—'} · Permissions : ${perms}</span>
                </div>
                <div class="grade-actions">
                    ${
                        reorderable
                            ? `
                        <button class="grade-move" data-id="${g.id}" data-dir="top" title="Tout en haut">↑↑</button>
                        <button class="grade-move" data-id="${g.id}" data-dir="up" title="Monter">↑</button>
                        <button class="grade-move" data-id="${g.id}" data-dir="down" title="Descendre">↓</button>
                        <button class="grade-move" data-id="${g.id}" data-dir="bottom" title="Tout en bas">↓↓</button>`
                            : ''
                    }
                    ${
                        manageable
                            ? `
                        <button class="grade-edit" data-id="${g.id}" type="button">Modifier</button>
                        <button class="grade-delete" data-id="${g.id}" type="button">Supprimer</button>`
                            : ''
                    }
                </div>
            `;
            listEl.appendChild(row);
        });
    };

    renderGroup('Haute Administration', ha);
    renderGroup('Staffs Serveurs', staff);

    listEl.querySelectorAll('.grade-move').forEach((btn) => {
        btn.addEventListener('click', () => moveGrade(btn.dataset.id, btn.dataset.dir));
    });

    listEl.querySelectorAll('.grade-edit').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const snapDoc = await getDoc(doc(db, 'grades', btn.dataset.id));
            if (!snapDoc.exists()) return;
            const g = { id: btn.dataset.id, ...snapDoc.data() };

            if (!canManageGrade(g)) return;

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
            const snapDoc = await getDoc(doc(db, 'grades', btn.dataset.id));
            if (!snapDoc.exists()) return;
            const g = { id: btn.dataset.id, ...snapDoc.data() };

            if (!canManageGrade(g)) return;

            await deleteDoc(doc(db, 'grades', btn.dataset.id));
            await logAction('grade.delete', `Grade supprimé : ${g.name} (${g.category || 'Staff'})`);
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
    const serverInput = document.getElementById('gradeServerInput');
    if (!btn) return;

    if (!isHighAdmin()) {
        if (categoryInput) {
            Array.from(categoryInput.options).forEach((opt) => {
                if (normalize(opt.value) === 'haute administration') opt.disabled = true;
            });
            categoryInput.value = 'Staffs Serveurs';
        }
        const servers = getCreatableServers();
        if (serverInput && servers.length) {
            Array.from(serverInput.options).forEach((opt) => {
                if (!servers.includes(normalize(opt.value))) opt.disabled = true;
            });
            serverInput.value = servers[0];
        }
    }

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
        const server = category === 'Staffs Serveurs' ? (serverInput?.value || 'azur') : null;
        const permissions = Array.from(
            document.querySelectorAll('#gradePermissionsBox input[type="checkbox"]:checked')
        ).map((cb) => cb.value);
        const msg = document.getElementById('gradeMsg');

        if (!name) {
            msg.textContent = 'Entre un nom de grade.';
            msg.style.color = '#dc2626';
            return;
        }

        if (editId) {
            const snapDoc = await getDoc(doc(db, 'grades', editId));
            if (snapDoc.exists()) {
                const existing = { id: editId, ...snapDoc.data() };
                if (!canManageGrade(existing)) {
                    msg.textContent = 'Vous ne pouvez pas modifier ce grade.';
                    msg.style.color = '#dc2626';
                    return;
                }
            }
        } else {
            if (!canCreateGrade(category, server)) {
                msg.textContent = 'Vous ne pouvez pas créer ce grade.';
                msg.style.color = '#dc2626';
                return;
            }
        }

        try {
            const id = editId || name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
            const existing = await getDoc(doc(db, 'grades', id));
            const existingOrder = existing.exists() && typeof existing.data().order === 'number'
                ? existing.data().order
                : null;

            let order = existingOrder;
            if (order === null) {
                const grades = await loadAllGrades();
                const sameCat = grades.filter((g) => normalize(g.category) === normalize(category));
                const maxOrd = sameCat.reduce((m, g) => Math.max(m, typeof g.order === 'number' ? g.order : 0), -1);
                order = maxOrd + 1;
            }

            const dataToSave = {
                name,
                color,
                category,
                server,
                permissions,
                order,
                createdAt: new Date().toISOString()
            };
            if (server) {
                dataToSave.permissions = Array.from(new Set([...permissions, `grade create ${server.toLowerCase()}`]));
            }

            await setDoc(doc(db, 'grades', id), dataToSave, { merge: true });
            await logAction(
                editId ? 'grade.update' : 'grade.create',
                `${editId ? 'Grade modifié' : 'Grade créé'} : ${name} (${category}${server ? ' · ' + server : ''})`
            );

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

        const assignable = allGrades.filter((g) => canAssignGrade(g));
        const removable = (m.grades || []).filter((gName) => {
            const target = allGrades.find((g) => normalize(g.name) === normalize(gName));
            if (!target) return false;
            return canManageGrade(target);
        });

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
                        .map((g) => {
                            const canRemove = removable.includes(g);
                            return `
                        <span class="member-grade-tag">
                            ${g}
                            ${canRemove ? `<button class="member-grade-remove" data-member="${m.id}" data-grade="${g}" type="button">×</button>` : ''}
                        </span>`;
                        })
                        .join('')}
                </div>
                <button class="member-menu-btn" type="button">⋮</button>
            </div>
            <div class="member-menu">
                <div class="member-menu-title">Ajouter un grade</div>
                ${
                    assignable.length
                        ? assignable
                              .map((g) => `<button class="member-menu-item" data-grade="${g.name}">${g.name}</button>`)
                              .join('')
                        : '<div class="member-menu-item" style="color:#94a3b8;cursor:default;">Aucun grade attribuable</div>'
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
                    await logAction('member.grade.remove', `Grade ${btn.dataset.grade} retiré à ${btn.dataset.member}`);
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
                    await logAction('member.grade.add', `Grade ${item.dataset.grade} ajouté à ${m.pseudo}`);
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

// ===== ARTICLES =====
async function initArticlesPage() {
    if (!isHighAdmin() && !hasPermission('create article') && !hasPermission('manage articles')) return;

    const imageFileInput = document.getElementById('articleImageFile');
    const imageUrlInput = document.getElementById('articleImage');

    imageFileInput?.addEventListener('change', async () => {
        const file = imageFileInput.files[0];
        if (!file) return;
        const msg = document.getElementById('articleMsg');
        try {
            if (msg) {
                msg.textContent = 'Upload de l’image en cours...';
                msg.style.color = '#64748b';
            }
            const url = await uploadToImgBB(file);
            if (imageUrlInput) imageUrlInput.value = url;
            if (msg) {
                msg.textContent = 'Image uploadée !';
                msg.style.color = '#16a34a';
            }
        } catch (err) {
            console.error(err);
            if (msg) {
                msg.textContent = 'Erreur upload image.';
                msg.style.color = '#dc2626';
            }
        }
    });

    await loadArticlesList();

    const publishBtn = document.getElementById('publishArticleBtn');
    publishBtn?.addEventListener('click', async () => {
        const editId = document.getElementById('editArticleId')?.value || '';
        const title = document.getElementById('articleTitle').value.trim();
        const category = document.getElementById('articleCategory').value;
        const excerpt = document.getElementById('articleExcerpt').value.trim();
        const image = document.getElementById('articleImage')?.value.trim() || '/assets/img/GalactiqueUpdateMJ.png';
        const fullCode = document.getElementById('articleFullCode').value.trim();
        const msg = document.getElementById('articleMsg');

        if (!title || !excerpt || !fullCode) {
            msg.textContent = 'Titre, résumé et contenu obligatoires.';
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
                image,
                content: fullCode,
                author: adminCache.profile.pseudo || 'Lumalia',
                authorId: adminCache.profileId || '',
                readTime: '3 min',
                views: 0,
                comments: 0,
                date: new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }),
                createdAt: new Date().toISOString()
            }, { merge: true });

            await logAction(
                editId ? 'article.update' : 'article.create',
                `${editId ? 'Article modifié' : 'Article publié'} : ${title}`
            );

            msg.textContent = editId ? 'Article modifié !' : 'Article publié !';
            msg.style.color = '#16a34a';

            document.getElementById('editArticleId').value = '';
            document.getElementById('articleTitle').value = '';
            document.getElementById('articleExcerpt').value = '';
            document.getElementById('articleImage').value = '';
            document.getElementById('articleFullCode').value = '';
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
            document.getElementById('articleImage').value = a.image || '';
            document.getElementById('articleFullCode').value = a.content || '';
        });
    });

    listEl.querySelectorAll('[data-del]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            if (!confirm('Supprimer cet article ?')) return;
            await deleteDoc(doc(db, 'articles', btn.dataset.del));
            await logAction('article.delete', `Article supprimé : ${btn.dataset.del}`);
            await loadArticlesList();
        });
    });
}

// ===== LOGS =====
async function initLogsPage() {
    if (!canViewLogs()) return;

    const listEl = document.getElementById('logsList');
    const filterInput = document.getElementById('logsFilter');
    const refreshBtn = document.getElementById('logsRefreshBtn');

    let allLogs = [];

    async function loadLogs() {
        if (!listEl) return;
        listEl.innerHTML = '<p class="admin-empty">Chargement...</p>';

        const snap = await getDocs(collection(db, 'logs'));
        allLogs = [];
        snap.forEach((d) => allLogs.push({ id: d.id, ...d.data() }));
        allLogs.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
        renderLogs();
    }

    function renderLogs() {
        if (!listEl) return;
        const q = (filterInput?.value || '').toLowerCase().trim();
        const filtered = allLogs.filter((l) => {
            if (!q) return true;
            return (
                (l.pseudo || '').toLowerCase().includes(q) ||
                (l.action || '').toLowerCase().includes(q) ||
                (l.details || '').toLowerCase().includes(q)
            );
        });

        if (!filtered.length) {
            listEl.innerHTML = '<p class="admin-empty">Aucun log trouvé.</p>';
            return;
        }

        listEl.innerHTML = '';
        filtered.forEach((l) => {
            const row = document.createElement('div');
            row.className = 'log-row';
            row.innerHTML = `
                <div class="log-main">
                    <strong>${l.pseudo || l.profileId || 'Inconnu'}</strong>
                    <span class="log-action">${l.action || ''}</span>
                    <span class="log-details">${l.details || ''}</span>
                </div>
                <div class="log-meta">
                    <span class="log-date">${l.createdAt ? new Date(l.createdAt).toLocaleString('fr-FR') : ''}</span>
                    <span class="log-grades">${(l.grades || []).join(', ')}</span>
                </div>
            `;
            listEl.appendChild(row);
        });
    }

    filterInput?.addEventListener('input', renderLogs);
    refreshBtn?.addEventListener('click', loadLogs);

    await loadLogs();
}
