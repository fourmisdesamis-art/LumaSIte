import {
    auth,
    db,
    onAuthStateChanged,
    doc,
    getDoc,
    updateDoc,
    deleteDoc,
    deleteUser
} from '/assets/js/firebase-config.js';

let currentUser = null;
let profileDocId = null;

const path = window.location.pathname;
const isProfilePage = path.includes('/settings/profile');
const isSkinsPage = path.includes('/settings/skins');
const isSanctionsPage = path.includes('/settings/sanctions');
const isReferralPage = path.includes('/settings/sponsorships');
const isPrivacyZonePage = path.includes('/settings/privacy-zone');

const IMGBB_API_KEY = "24caa6941630a33005bf7375722ad310";

async function uploadSkinToImgBB(file) {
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

// ===== APERÇU 3D D'UN SKIN (Cube Minecraft tournant) =====
function createSkinViewer3D(container, skinUrl) {
    container.innerHTML = '';
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 160;
    container.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = skinUrl;

    let angleY = 0.6;
    let dragging = false;
    let lastX = 0;
    let autoRotate = true;

    img.onload = () => {
        function draw() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            // Récupère la tête (8x8) du skin 64x64
            const headCanvas = document.createElement('canvas');
            headCanvas.width = 8;
            headCanvas.height = 8;
            const hctx = headCanvas.getContext('2d');
            // Face avant tête : x=8, y=8, 8x8
            hctx.drawImage(img, 8, 8, 8, 8, 0, 0, 8, 8);
            // Overlay tête : x=40, y=8, 8x8
            try {
                hctx.drawImage(img, 40, 8, 8, 8, 0, 0, 8, 8);
            } catch {}

            const size = 84;
            const cx = canvas.width / 2;
            const cy = canvas.height / 2;

            // Simulation cube 3D simple : face avant + côtés avec effet de perspective
            const cos = Math.cos(angleY);
            const sin = Math.sin(angleY);

            // Face avant
            const frontWidth = Math.abs(cos) * size;
            const sideWidth = Math.abs(sin) * size;

            ctx.save();
            ctx.translate(cx, cy);

            // Côté gauche ou droit
            if (sin > 0) {
                ctx.save();
                ctx.transform(1, 0, -0.5 * sin, 1, -frontWidth / 2, 0);
                ctx.globalAlpha = 0.75;
                ctx.fillStyle = '#8b5e43';
                ctx.fillRect(-sideWidth, -size / 2, sideWidth, size);
                ctx.restore();
            } else {
                ctx.save();
                ctx.transform(1, 0, 0.5 * sin, 1, frontWidth / 2, 0);
                ctx.globalAlpha = 0.75;
                ctx.fillStyle = '#8b5e43';
                ctx.fillRect(0, -size / 2, sideWidth, size);
                ctx.restore();
            }

            // Face avant (tête)
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(headCanvas, -frontWidth / 2, -size / 2, frontWidth, size);

            ctx.restore();

            if (autoRotate && !dragging) {
                angleY += 0.015;
            }
            requestAnimationFrame(draw);
        }
        draw();
    };

    // Drag pour tourner
    container.addEventListener('mousedown', (e) => {
        dragging = true;
        lastX = e.clientX;
    });
    window.addEventListener('mouseup', () => { dragging = false; });
    window.addEventListener('mousemove', (e) => {
        if (!dragging) return;
        const dx = e.clientX - lastX;
        lastX = e.clientX;
        angleY += dx * 0.02;
    });
}

onAuthStateChanged(auth, async (user) => {
    if (!user) {
        window.location.href = '/login/';
        return;
    }
    currentUser = user;
    const pseudo = user.displayName || user.email.split('@')[0];
    profileDocId = pseudo.toLowerCase();

    const snap = await getDoc(doc(db, 'profiles', profileDocId));
    const data = snap.exists() ? snap.data() : {};

    // ===== PROFIL =====
    if (isProfilePage) {
        const descInput = document.getElementById('descInput');
        const descCount = document.getElementById('descCount');
        if (descInput) {
            descInput.value = data.description || '';
            descCount.textContent = descInput.value.length;
            descInput.addEventListener('input', () => {
                descCount.textContent = descInput.value.length;
            });
        }
        const privateToggle = document.getElementById('privateToggle');
        if (privateToggle) privateToggle.checked = !!data.private;

        const saveProfileBtn = document.getElementById('saveProfileBtn');
        if (saveProfileBtn) {
            saveProfileBtn.addEventListener('click', async () => {
                const desc = descInput.value.trim().slice(0, 150);
                const msg = document.getElementById('profileSaveMsg');
                await updateDoc(doc(db, 'profiles', profileDocId), { description: desc });
                msg.textContent = 'Description enregistrée.';
                msg.style.color = '#16a34a';
            });
        }

        const savePrivacyBtn = document.getElementById('savePrivacyBtn');
        if (savePrivacyBtn) {
            savePrivacyBtn.addEventListener('click', async () => {
                const isPrivate = privateToggle.checked;
                const msg = document.getElementById('privacySaveMsg');
                await updateDoc(doc(db, 'profiles', profileDocId), { private: isPrivate });
                msg.textContent = 'Confidentialité enregistrée.';
                msg.style.color = '#16a34a';
            });
        }
    }

    // ===== SKINS =====
    if (isSkinsPage) {
        const skinsGrid = document.getElementById('skinsGrid');
        const skinFileInput = document.getElementById('skinFileInput');
        const skinSaveMsg = document.getElementById('skinSaveMsg');
        let currentSkins = data.skins || [];
        let currentActiveSkin = data.activeSkin || null;
        let pendingSlot = null;

        function renderSkins() {
            skinsGrid.innerHTML = '';
            for (let i = 0; i < 3; i++) {
                const skin = currentSkins[i];
                const card = document.createElement('div');
                card.className = 'skin-card' + (skin && skin.url === currentActiveSkin ? ' active-skin' : '');

                if (skin) {
                    card.innerHTML = `
                        ${skin.url === currentActiveSkin ? '<span class="skin-active-badge">Actif</span>' : ''}
                        <div class="skin-preview"><img src="${skin.url}" alt="Skin"></div>
                        <div class="skin-actions">
                            <button class="skin-btn choose" data-url="${skin.url}" type="button">Choisir</button>
                            <button class="skin-btn delete" data-id="${skin.id}" type="button">Suppr.</button>
                        </div>
                        <div class="skin-viewer-3d" data-url="${skin.url}"></div>
                    `;
                } else {
                    card.innerHTML = `
                        <div class="skin-preview skin-empty" data-slot="${i}">+ Importer<br>skin ${i + 1}</div>
                    `;
                }
                skinsGrid.appendChild(card);
            }

            // Crée les visionneuses 3D
            skinsGrid.querySelectorAll('.skin-viewer-3d').forEach((viewer) => {
                createSkinViewer3D(viewer, viewer.dataset.url);
            });

            skinsGrid.querySelectorAll('.skin-empty').forEach((el) => {
                el.addEventListener('click', () => {
                    pendingSlot = Number(el.dataset.slot);
                    skinFileInput.click();
                });
            });

            skinsGrid.querySelectorAll('.skin-btn.choose').forEach((btn) => {
                btn.addEventListener('click', async () => {
                    currentActiveSkin = btn.dataset.url;
                    await updateDoc(doc(db, 'profiles', profileDocId), { activeSkin: currentActiveSkin });
                    renderSkins();
                });
            });

            skinsGrid.querySelectorAll('.skin-btn.delete').forEach((btn) => {
                btn.addEventListener('click', async () => {
                    const removed = currentSkins.find((s) => s.id === btn.dataset.id);
                    currentSkins = currentSkins.filter((s) => s.id !== btn.dataset.id);
                    if (currentActiveSkin === removed?.url) currentActiveSkin = null;
                    await updateDoc(doc(db, 'profiles', profileDocId), {
                        skins: currentSkins,
                        activeSkin: currentActiveSkin
                    });
                    renderSkins();
                });
            });
        }

        skinFileInput.addEventListener('change', async (e) => {
            const file = e.target.files[0];
            skinFileInput.value = '';
            if (!file || pendingSlot === null) return;
            if (file.type !== 'image/png') {
                skinSaveMsg.textContent = 'Le skin doit être un PNG.';
                skinSaveMsg.style.color = '#dc2626';
                return;
            }
            try {
                const url = await uploadSkinToImgBB(file);
                currentSkins[pendingSlot] = { id: Date.now().toString(), url };
                if (!currentActiveSkin) currentActiveSkin = url;
                await updateDoc(doc(db, 'profiles', profileDocId), {
                    skins: currentSkins,
                    activeSkin: currentActiveSkin
                });
                renderSkins();
                skinSaveMsg.textContent = 'Skin importé.';
                skinSaveMsg.style.color = '#16a34a';
            } catch (err) {
                console.error(err);
                skinSaveMsg.textContent = 'Erreur upload.';
                skinSaveMsg.style.color = '#dc2626';
            }
        });

        renderSkins();
    }

    // ===== SANCTIONS =====
    if (isSanctionsPage) {
        document.getElementById('sanctionWarns').textContent = data.sanctions?.warns || 0;
        document.getElementById('sanctionBans').textContent = data.sanctions?.bans || 0;
        document.getElementById('sanctionStatus').textContent =
            (data.sanctions?.bans || 0) > 0 ? 'Banni' : 'Aucune sanction';
    }

    // ===== PARRAINAGE =====
    if (isReferralPage) {
        const refCode = data.referralCode || profileDocId;
        document.getElementById('referralLink').value = `${window.location.origin}/login/?ref=${encodeURIComponent(refCode)}`;
        document.getElementById('referralCount').textContent = data.referralCount || 0;
        document.getElementById('referralRewards').textContent = data.referralRewards || 0;

        document.getElementById('copyReferralBtn').addEventListener('click', async () => {
            const input = document.getElementById('referralLink');
            await navigator.clipboard.writeText(input.value);
            document.getElementById('copyReferralBtn').textContent = 'Copié !';
            setTimeout(() => {
                document.getElementById('copyReferralBtn').textContent = 'Copier';
            }, 1800);
        });

        // Affiche la liste des filleuls avec leur skin
        const listEl = document.getElementById('referralList');
        const users = data.referralUsers || [];

        async function renderReferralUsers() {
            if (!listEl) return;
            if (!users.length) {
                listEl.innerHTML = '<p class="search-empty">Aucun filleul pour le moment.</p>';
                return;
            }
            listEl.innerHTML = '';
            for (const u of users) {
                // Va chercher le skin actif du filleul
                let avatarHtml = u.pseudo.charAt(0).toUpperCase();
                try {
                    const snapUser = await getDoc(doc(db, 'profiles', u.pseudo.toLowerCase()));
                    if (snapUser.exists()) {
                        const userData = snapUser.data();
                        if (userData.activeSkin) {
                            avatarHtml = `<img src="${userData.activeSkin}" alt="${u.pseudo}">`;
                        }
                    }
                } catch {}

                const a = document.createElement('a');
                a.className = 'referral-item';
                a.href = `/profile/?user=${encodeURIComponent(u.pseudo)}`;
                a.innerHTML = `
                    <div class="referral-avatar">${avatarHtml}</div>
                    <div class="referral-info">
                        <strong>${u.pseudo}</strong>
                        <span>Inscrit le ${new Date(u.joinedAt).toLocaleDateString('fr-FR')}</span>
                    </div>
                `;
                listEl.appendChild(a);
            }
        }

        renderReferralUsers();
    }

    // ===== ZONE DANGEREUSE =====
    if (isPrivacyZonePage) {
        const disableBtn = document.getElementById('toggleDisableBtn');
        const disableMsg = document.getElementById('disableMsg');
        const scheduleDeleteBtn = document.getElementById('scheduleDeleteBtn');
        const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
        const scheduleMsg = document.getElementById('scheduleMsg');
        const deleteNowBtn = document.getElementById('deleteNowBtn');
        const deleteNowMsg = document.getElementById('deleteNowMsg');

        const isDisabled = !!data.disabled;
        const deletionScheduledAt = data.deletionScheduledAt || null;

        // État initial désactivation
        if (disableBtn) {
            disableBtn.textContent = isDisabled ? 'Réactiver mon compte' : 'Désactiver mon compte';
            disableBtn.addEventListener('click', async () => {
                const newState = !isDisabled;
                await updateDoc(doc(db, 'profiles', profileDocId), { disabled: newState });
                disableMsg.textContent = newState ? 'Compte désactivé.' : 'Compte réactivé.';
                disableMsg.style.color = newState ? '#dc2626' : '#16a34a';
                disableBtn.textContent = newState ? 'Réactiver mon compte' : 'Désactiver mon compte';
            });
        }

        // État initial suppression programmée
        if (deletionScheduledAt) {
            scheduleMsg.textContent = `Suppression programmée le ${new Date(deletionScheduledAt).toLocaleDateString('fr-FR')}.`;
            scheduleMsg.style.color = '#dc2626';
            cancelDeleteBtn.style.display = 'inline-flex';
            scheduleDeleteBtn.style.display = 'none';
        }

        if (scheduleDeleteBtn) {
            scheduleDeleteBtn.addEventListener('click', async () => {
                const deleteAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
                await updateDoc(doc(db, 'profiles', profileDocId), { deletionScheduledAt: deleteAt });
                scheduleMsg.textContent = `Suppression programmée le ${new Date(deleteAt).toLocaleDateString('fr-FR')}.`;
                scheduleMsg.style.color = '#dc2626';
                scheduleDeleteBtn.style.display = 'none';
                cancelDeleteBtn.style.display = 'inline-flex';
            });
        }

        if (cancelDeleteBtn) {
            cancelDeleteBtn.addEventListener('click', async () => {
                await updateDoc(doc(db, 'profiles', profileDocId), { deletionScheduledAt: null });
                scheduleMsg.textContent = 'Suppression annulée.';
                scheduleMsg.style.color = '#16a34a';
                cancelDeleteBtn.style.display = 'none';
                scheduleDeleteBtn.style.display = 'inline-flex';
            });
        }

        if (deleteNowBtn) {
            deleteNowBtn.addEventListener('click', async () => {
                const confirmed = confirm('Supprimer définitivement ton compte ? Cette action est irréversible.');
                if (!confirmed) return;
                try {
                    await deleteDoc(doc(db, 'profiles', profileDocId));
                    await deleteUser(currentUser);
                    window.location.href = '/';
                } catch (err) {
                    console.error(err);
                    deleteNowMsg.textContent = 'Erreur lors de la suppression.';
                    deleteNowMsg.style.color = '#dc2626';
                }
            });
        }
    }
});
