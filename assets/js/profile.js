import {
    auth,
    db,
    doc,
    getDoc,
    collection,
    getDocs
} from '/assets/js/firebase-config.js';
import { extractHeadFromSkin } from '/assets/js/skin-utils.js';

function initProfilePage() {
    const params = new URLSearchParams(window.location.search);
    const pseudoFromQuery = params.get('user');

    const searchView = document.getElementById('searchView');
    const profileView = document.getElementById('profileView');

    function formatDateFr(isoOrDate) {
        if (!isoOrDate) return '—';
        const d = new Date(isoOrDate);
        if (isNaN(d)) return '—';
        return d.toLocaleDateString('fr-FR', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });
    }

    // ===== MODE RECHERCHE (/profile/) =====
    if (!pseudoFromQuery && searchView) {
        searchView.style.display = 'block';
        if (profileView) profileView.style.display = 'none';

        const form = document.getElementById('searchForm');
        const input = document.getElementById('searchInput');
        const resultBox = document.getElementById('searchResults');

        if (form) {
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                const term = input.value.trim().toLowerCase();
                if (!term) return;

                resultBox.innerHTML = '<p class="search-empty">Recherche...</p>';

                try {
                    let found = [];
                    const snap = await getDoc(doc(db, 'profiles', term));
                    if (snap.exists()) {
                        const data = snap.data();
                        if (!data.private && !data.disabled) found.push(data);
                    }

                    if (!found.length) {
                        const allSnap = await getDocs(collection(db, 'profiles'));
                        allSnap.forEach((d) => {
                            const data = d.data();
                            if (
                                data.pseudo &&
                                data.pseudo.toLowerCase().includes(term) &&
                                !data.private &&
                                !data.disabled
                            ) {
                                found.push(data);
                            }
                        });
                    }

                    await renderResults(found);
                } catch (err) {
                    console.error(err);
                    resultBox.innerHTML = '<p class="search-empty">Erreur lors de la recherche.</p>';
                }
            });
        }

        async function renderResults(list) {
            if (!list.length) {
                resultBox.innerHTML = '<p class="search-empty">Aucun profil trouvé.</p>';
                return;
            }
            resultBox.innerHTML = '';
            for (const p of list) {
                let avatarHtml = p.pseudo.charAt(0).toUpperCase();
                if (p.activeSkin) {
                    const headUrl = await extractHeadFromSkin(p.activeSkin);
                    avatarHtml = `<img src="${headUrl}" alt="${p.pseudo}" style="width:100%;height:100%;object-fit:cover;image-rendering:pixelated;">`;
                }
                const a = document.createElement('a');
                a.className = 'result-item';
                a.href = `/profile/?user=${encodeURIComponent(p.pseudo)}`;
                a.innerHTML = `
                    <div class="result-avatar">${avatarHtml}</div>
                    <div class="result-info">
                        <strong>${p.pseudo}</strong>
                        <span>Voir le profil</span>
                    </div>
                `;
                resultBox.appendChild(a);
            }
        }
        return;
    }

    // ===== MODE PROFIL (/profile/?user=Anilyse) =====
    if (pseudoFromQuery && profileView) {
        profileView.style.display = 'block';
        if (searchView) searchView.style.display = 'none';

        const nameEl = document.getElementById('profileName');
        const memberSinceEl = document.getElementById('memberSince');
        const bioEl = document.getElementById('profileBio');
        const emailEl = document.getElementById('profileEmail');
        const uidEl = document.getElementById('profileUid');
        const totalPlaytimeEl = document.getElementById('totalPlaytime');
        const azurPlaytimeEl = document.getElementById('azurPlaytime');
        const azurLastSeenEl = document.getElementById('azurLastSeen');
        const avatarBox = document.querySelector('.steve-avatar');

        if (nameEl) nameEl.textContent = pseudoFromQuery;

        (async function loadProfile() {
            try {
                const target = pseudoFromQuery.trim().toLowerCase();
                let data = null;

                let snap = await getDoc(doc(db, 'profiles', target));
                if (snap.exists()) data = snap.data();

                if (!data) {
                    snap = await getDoc(doc(db, 'profiles', pseudoFromQuery.trim()));
                    if (snap.exists()) data = snap.data();
                }

                if (!data) {
                    const allSnap = await getDocs(collection(db, 'profiles'));
                    allSnap.forEach((d) => {
                        const docData = d.data();
                        if (
                            (docData.pseudo && docData.pseudo.toLowerCase() === target) ||
                            (docData.email && docData.email.toLowerCase() === target)
                        ) {
                            data = docData;
                        }
                    });
                }

                if (!data) {
                    if (nameEl) nameEl.textContent = pseudoFromQuery;
                    if (memberSinceEl) memberSinceEl.textContent = '—';
                    if (bioEl) {
                        bioEl.textContent = 'Profil introuvable';
                        bioEl.style.fontStyle = 'italic';
                        bioEl.style.color = '#64648c';
                    }
                    return;
                }

                const isOwner =
                    auth.currentUser &&
                    (auth.currentUser.email === data.email ||
                        auth.currentUser.displayName?.toLowerCase() === (data.pseudo || '').toLowerCase());

                if ((data.private || data.disabled) && !isOwner) {
                    if (nameEl) nameEl.textContent = data.disabled ? 'Compte désactivé' : 'Profil privé';
                    if (memberSinceEl) memberSinceEl.textContent = '—';
                    if (bioEl) {
                        bioEl.textContent = data.disabled
                            ? 'Ce compte est temporairement désactivé.'
                            : 'Ce profil est privé.';
                        bioEl.style.fontStyle = 'italic';
                        bioEl.style.color = '#64648c';
                    }
                    return;
                }

                if (nameEl) nameEl.textContent = data.pseudo || pseudoFromQuery;
                if (memberSinceEl) memberSinceEl.textContent = formatDateFr(data.createdAt);

                if (bioEl) {
                    if (data.description && data.description.trim() !== '') {
                        bioEl.textContent = data.description;
                        bioEl.style.fontStyle = 'normal';
                        bioEl.style.color = '#1e1b2e';
                    } else {
                        bioEl.textContent = 'Aucune description';
                        bioEl.style.fontStyle = 'italic';
                        bioEl.style.color = '#64648c';
                    }
                }

                if (avatarBox && data.activeSkin) {
                    const headUrl = await extractHeadFromSkin(data.activeSkin);
                    avatarBox.innerHTML = `<img src="${headUrl}" alt="Tête de ${data.pseudo}" style="width:100%;height:100%;object-fit:cover;image-rendering:pixelated;">`;
                }

                if (isOwner) {
                    if (emailEl) emailEl.textContent = data.email || '—';
                    if (uidEl) uidEl.textContent = auth.currentUser?.uid || '—';
                } else {
                    if (emailEl) emailEl.textContent = 'Privé';
                    if (uidEl) uidEl.textContent = 'Privé';
                }

                const azur = data.servers?.azur || {};
                if (azurPlaytimeEl) azurPlaytimeEl.textContent = azur.playtime || '0h';
                if (azurLastSeenEl) azurLastSeenEl.textContent = azur.lastSeen || 'Jamais';
                if (totalPlaytimeEl) totalPlaytimeEl.textContent = azur.playtime || '0h';
            } catch (err) {
                console.error('Erreur chargement profil:', err);
                if (bioEl) {
                    bioEl.textContent = 'Erreur de chargement';
                    bioEl.style.fontStyle = 'italic';
                }
            }
        })();
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initProfilePage);
} else {
    initProfilePage();
}
