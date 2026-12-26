import {
    auth,
    db,
    onAuthStateChanged,
    doc,
    getDoc,
    setDoc,
    updateDoc,
    deleteDoc,
    deleteUser
} from '/assets/js/firebase-config.js';
import { createSkinViewer3D, extractHeadFromSkin } from '/assets/js/skin-utils.js';
import { logAction } from '/assets/js/logger.js';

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

async function ensureProfileDoc() {
    const ref = doc(db, 'profiles', profileDocId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
        const pseudo = currentUser.displayName || currentUser.email.split('@')[0];
        await setDoc(ref, {
            pseudo: pseudo,
            email: currentUser.email,
            description: '',
            createdAt: new Date().toISOString(),
            lastLoginAt: new Date().toISOString(),
            private: false,
            disabled: false,
            skins: [],
            activeSkin: null,
            referralCode: profileDocId,
            referralCount: 0,
            referralRewards: 0,
            referralUsers: []
        });
    }
}

async function saveProfileData(dataToSave) {
    await ensureProfileDoc();
    await updateDoc(doc(db, 'profiles', profileDocId), dataToSave);
}

onAuthStateChanged(auth, async (user) => {
    if (!user) {
        window.location.href = '/login/';
        return;
    }

    currentUser = user;
    const pseudo = user.displayName || user.email.split('@')[0];
    profileDocId = pseudo.toLowerCase();

    await ensureProfileDoc();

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
                try {
                    await saveProfileData({ description: desc });
                    await logAction('profile.description', `Description mise à jour (${desc.length} car.)`);
                    msg.textContent = 'Description enregistrée.';
                    msg.style.color = '#16a34a';
                } catch (err) {
                    console.error(err);
                    msg.textContent = 'Erreur lors de l’enregistrement.';
                    msg.style.color = '#dc2626';
                }
            });
        }

        const savePrivacyBtn = document.getElementById('savePrivacyBtn');
        if (savePrivacyBtn) {
            savePrivacyBtn.addEventListener('click', async () => {
                const isPrivate = privateToggle.checked;
                const msg = document.getElementById('privacySaveMsg');
                try {
                    await saveProfileData({ private: isPrivate });
                    await logAction('profile.privacy', isPrivate ? 'Profil rendu privé' : 'Profil rendu public');
                    msg.textContent = 'Confidentialité enregistrée.';
                    msg.style.color = '#16a34a';
                } catch (err) {
                    console.error(err);
                    msg.textContent = 'Erreur lors de l’enregistrement.';
                    msg.style.color = '#dc2626';
                }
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
                    try {
                        await saveProfileData({ activeSkin: currentActiveSkin });
                        await logAction('skin.select', `Skin actif sélectionné : ${currentActiveSkin}`);
                        renderSkins();
                    } catch (err) {
                        console.error(err);
                        skinSaveMsg.textContent = 'Erreur lors de la sélection.';
                        skinSaveMsg.style.color = '#dc2626';
                    }
                });
            });

            skinsGrid.querySelectorAll('.skin-btn.delete').forEach((btn) => {
                btn.addEventListener('click', async () => {
                    const removed = currentSkins.find((s) => s.id === btn.dataset.id);
                    currentSkins = currentSkins.filter((s) => s.id !== btn.dataset.id);
                    if (currentActiveSkin === removed?.url) currentActiveSkin = null;

                    try {
                        await saveProfileData({
                            skins: currentSkins,
                            activeSkin: currentActiveSkin
                        });
                        await logAction('skin.delete', `Skin supprimé : ${removed?.url || 'inconnu'}`);
                        renderSkins();
                    } catch (err) {
                        console.error(err);
                        skinSaveMsg.textContent = 'Erreur lors de la suppression.';
                        skinSaveMsg.style.color = '#dc2626';
                    }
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
                skinSaveMsg.textContent = 'Upload en cours...';
                skinSaveMsg.style.color = '#64648c';

                const url = await uploadSkinToImgBB(file);
                currentSkins[pendingSlot] = { id: Date.now().toString(), url };
                if (!currentActiveSkin) currentActiveSkin = url;

                await saveProfileData({
                    skins: currentSkins,
                    activeSkin: currentActiveSkin
                });
                await logAction('skin.upload', `Nouveau skin importé (slot ${pendingSlot + 1})`);

                renderSkins();
                skinSaveMsg.textContent = 'Skin importé.';
                skinSaveMsg.style.color = '#16a34a';
            } catch (err) {
                console.error('Erreur upload skin:', err);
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
                let avatarHtml = u.pseudo.charAt(0).toUpperCase();
                try {
                    const snapUser = await getDoc(doc(db, 'profiles', u.pseudo.toLowerCase()));
                    if (snapUser.exists()) {
                        const userData = snapUser.data();
                        if (userData.activeSkin) {
                            const headUrl = await extractHeadFromSkin(userData.activeSkin);
                            avatarHtml = `<img src="${headUrl}" alt="${u.pseudo}">`;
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

        let isDisabled = !!data.disabled;
        const deletionScheduledAt = data.deletionScheduledAt || null;

        if (disableBtn) {
            disableBtn.textContent = isDisabled ? 'Réactiver mon compte' : 'Désactiver mon compte';
            disableBtn.addEventListener('click', async () => {
                isDisabled = !isDisabled;
                try {
                    await saveProfileData({ disabled: isDisabled });
                    await logAction('account.toggle', isDisabled ? 'Compte désactivé' : 'Compte réactivé');
                    disableMsg.textContent = isDisabled ? 'Compte désactivé.' : 'Compte réactivé.';
                    disableMsg.style.color = isDisabled ? '#dc2626' : '#16a34a';
                    disableBtn.textContent = isDisabled ? 'Réactiver mon compte' : 'Désactiver mon compte';
                } catch (err) {
                    console.error(err);
                    disableMsg.textContent = 'Erreur lors de la modification.';
                    disableMsg.style.color = '#dc2626';
                }
            });
        }

        if (deletionScheduledAt) {
            scheduleMsg.textContent = `Suppression programmée le ${new Date(deletionScheduledAt).toLocaleDateString('fr-FR')}.`;
            scheduleMsg.style.color = '#dc2626';
            cancelDeleteBtn.style.display = 'inline-flex';
            scheduleDeleteBtn.style.display = 'none';
        }

        if (scheduleDeleteBtn) {
            scheduleDeleteBtn.addEventListener('click', async () => {
                const deleteAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
                try {
                    await saveProfileData({ deletionScheduledAt: deleteAt });
                    await logAction('account.schedule_delete', `Suppression programmée le ${new Date(deleteAt).toLocaleDateString('fr-FR')}`);
                    scheduleMsg.textContent = `Suppression programmée le ${new Date(deleteAt).toLocaleDateString('fr-FR')}.`;
                    scheduleMsg.style.color = '#dc2626';
                    scheduleDeleteBtn.style.display = 'none';
                    cancelDeleteBtn.style.display = 'inline-flex';
                } catch (err) {
                    console.error(err);
                    scheduleMsg.textContent = 'Erreur lors de la programmation.';
                    scheduleMsg.style.color = '#dc2626';
                }
            });
        }

        if (cancelDeleteBtn) {
            cancelDeleteBtn.addEventListener('click', async () => {
                try {
                    await saveProfileData({ deletionScheduledAt: null });
                    await logAction('account.cancel_delete', 'Suppression de compte annulée');
                    scheduleMsg.textContent = 'Suppression annulée.';
                    scheduleMsg.style.color = '#16a34a';
                    cancelDeleteBtn.style.display = 'none';
                    scheduleDeleteBtn.style.display = 'inline-flex';
                } catch (err) {
                    console.error(err);
                    scheduleMsg.textContent = 'Erreur lors de l’annulation.';
                    scheduleMsg.style.color = '#dc2626';
                }
            });
        }

        if (deleteNowBtn) {
            deleteNowBtn.addEventListener('click', async () => {
                const confirmed = confirm('Supprimer définitivement ton compte ? Cette action est irréversible.');
                if (!confirmed) return;
                try {
                    await logAction('account.delete_now', 'Suppression immédiate du compte');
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
