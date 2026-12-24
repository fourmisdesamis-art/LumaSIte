import {
    auth,
    db,
    onAuthStateChanged,
    doc,
    getDoc,
    collection,
    getDocs
} from '/assets/js/firebase-config.js';

const params = new URLSearchParams(window.location.search);
const pseudoFromQuery = params.get('user');

const searchView = document.getElementById('searchView');
const profileView = document.getElementById('profileView');

// Formatage de date en français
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

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const term = input.value.trim().toLowerCase();
        if (!term) return;

        resultBox.innerHTML = '<p class="search-empty">Recherche...</p>';

        try {
            const snap = await getDoc(doc(db, 'profiles', term));
            if (snap.exists()) {
                renderResults([snap.data()]);
                return;
            }

            const allSnap = await getDocs(collection(db, 'profiles'));
            const results = [];
            allSnap.forEach((d) => {
                const data = d.data();
                if (
                    data.pseudo &&
                    data.pseudo.toLowerCase().includes(term) &&
                    !data.private
                ) {
                    results.push(data);
                }
            });
            renderResults(results);
        } catch (err) {
            console.error(err);
            resultBox.innerHTML = '<p class="search-empty">Erreur lors de la recherche.</p>';
        }
    });

    function renderResults(list) {
        if (!list.length) {
            resultBox.innerHTML = '<p class="search-empty">Aucun profil trouvé.</p>';
            return;
        }
        resultBox.innerHTML = list
            .map((p) => {
                const avatar = p.activeSkin
                    ? `<img src="${p.activeSkin}" alt="${p.pseudo}" style="width:100%;height:100%;object-fit:cover;image-rendering:pixelated;">`
                    : p.pseudo.charAt(0).toUpperCase();
                return `
                    <a class="result-item" href="/profile/?user=${encodeURIComponent(p.pseudo)}">
                        <div class="result-avatar">${avatar}</div>
                        <div class="result-info">
                            <strong>${p.pseudo}</strong>
                            <span>Voir le profil</span>
                        </div>
                    </a>
                `;
            })
            .join('');
    }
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

    nameEl.textContent = pseudoFromQuery;

    async function loadProfile() {
        try {
            const snap = await getDoc(doc(db, 'profiles', pseudoFromQuery.toLowerCase()));

            if (!snap.exists()) {
                nameEl.textContent = pseudoFromQuery;
                memberSinceEl.textContent = '—';
                bioEl.textContent = 'Profil introuvable';
                bioEl.style.fontStyle = 'italic';
                return;
            }

            const data = snap.data();
            const isOwner =
                auth.currentUser &&
                (auth.currentUser.email === data.email ||
                    auth.currentUser.displayName?.toLowerCase() === (data.pseudo || '').toLowerCase());

            // Profil privé ou désactivé
            if ((data.private || data.disabled) && !isOwner) {
                nameEl.textContent = data.disabled ? 'Compte désactivé' : 'Profil privé';
                memberSinceEl.textContent = '—';
                bioEl.textContent = data.disabled
                    ? 'Ce compte est temporairement désactivé.'
                    : 'Ce profil est privé.';
                bioEl.style.fontStyle = 'italic';
                bioEl.style.color = '#64648c';
                if (avatarBox) {
                    avatarBox.innerHTML = '<svg viewBox="0 0 8 8" shape-rendering="crispEdges"><rect width="8" height="8" fill="#b5886b"/><rect x="0" y="0" width="8" height="2" fill="#2d2d2d"/><rect x="1" y="2" width="2" height="1" fill="#f5f5f5"/><rect x="5" y="2" width="2" height="1" fill="#f5f5f5"/><rect x="1" y="2" width="1" height="1" fill="#3b4ea3"/><rect x="5" y="2" width="1" height="1" fill="#3b4ea3"/><rect x="3" y="3" width="2" height="2" fill="#8b5e43"/><rect x="2" y="5" width="4" height="1" fill="#6b442e"/><rect x="2" y="6" width="4" height="2" fill="#3b4ea3"/></svg>';
                }
                return;
            }

            nameEl.textContent = data.pseudo || pseudoFromQuery;
            memberSinceEl.textContent = formatDateFr(data.createdAt);

            // Description
            if (data.description && data.description.trim() !== '') {
                bioEl.textContent = data.description;
                bioEl.style.fontStyle = 'normal';
                bioEl.style.color = '#1e1b2e';
            } else {
                bioEl.textContent = 'Aucune description';
                bioEl.style.fontStyle = 'italic';
                bioEl.style.color = '#64648c';
            }

            // Avatar : skin importé si présent, sinon Steve par défaut (déjà dans le HTML)
            if (avatarBox && data.activeSkin) {
                avatarBox.innerHTML = `<img src="${data.activeSkin}" alt="Skin de ${data.pseudo}" style="width:100%;height:100%;object-fit:cover;image-rendering:pixelated;">`;
            }

            // Email / UID visibles seulement par le propriétaire
            if (isOwner) {
                emailEl.textContent = data.email || '—';
                uidEl.textContent = auth.currentUser?.uid || '—';
            } else {
                emailEl.textContent = 'Privé';
                uidEl.textContent = 'Privé';
            }

            // Stats serveur Azur
            const azur = data.servers?.azur || {};
            azurPlaytimeEl.textContent = azur.playtime || '0h';
            azurLastSeenEl.textContent = azur.lastSeen || 'Jamais';
            totalPlaytimeEl.textContent = azur.playtime || '0h';
        } catch (err) {
            console.error(err);
            bioEl.textContent = 'Erreur de chargement';
            bioEl.style.fontStyle = 'italic';
        }
    }

    loadProfile();
}
