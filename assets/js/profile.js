import {
    auth,
    db,
    onAuthStateChanged,
    doc,
    getDoc,
    collection,
    getDocs
} from './firebase-config.js';

const params = new URLSearchParams(window.location.search);
const pseudoFromQuery = params.get('user');

const searchView = document.getElementById('searchView');
const profileView = document.getElementById('profileView');

// Formatage date FR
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
                if (data.pseudo && data.pseudo.toLowerCase().includes(term)) {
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
        resultBox.innerHTML = list.map((p) => `
            <a class="result-item" href="/profile/?user=${encodeURIComponent(p.pseudo)}">
                <div class="result-avatar">${p.pseudo.charAt(0).toUpperCase()}</div>
                <div class="result-info">
                    <strong>${p.pseudo}</strong>
                    <span>Voir le profil</span>
                </div>
            </a>
        `).join('');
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

    nameEl.textContent = pseudoFromQuery;

    async function loadProfile() {
        try {
            const snap = await getDoc(doc(db, 'profiles', pseudoFromQuery.toLowerCase()));

            if (snap.exists()) {
                const data = snap.data();

                nameEl.textContent = data.pseudo || pseudoFromQuery;

                // Date d'inscription réelle
                const joined = data.createdAt || null;
                memberSinceEl.textContent = formatDateFr(joined);

                // Description (ou "Aucune description")
                if (data.description && data.description.trim() !== '') {
                    bioEl.textContent = data.description;
                    bioEl.style.fontStyle = 'normal';
                    bioEl.style.color = '#1e1b2e';
                } else {
                    bioEl.textContent = 'Aucune description';
                    bioEl.style.fontStyle = 'italic';
                    bioEl.style.color = '#64648c';
                }

                // E-mail visible seulement par le propriétaire
                if (auth.currentUser && auth.currentUser.email === data.email) {
                    emailEl.textContent = data.email;
                    uidEl.textContent = auth.currentUser.uid;
                } else {
                    emailEl.textContent = 'Privé';
                    uidEl.textContent = 'Privé';
                }

                // Stats serveur Azur (fallback si pas encore de données)
                const azur = data.servers?.azur || {};
                azurPlaytimeEl.textContent = azur.playtime || '0h';
                azurLastSeenEl.textContent = azur.lastSeen || 'Jamais';
                totalPlaytimeEl.textContent = azur.playtime || '0h';

            } else {
                nameEl.textContent = pseudoFromQuery;
                memberSinceEl.textContent = '—';
                bioEl.textContent = 'Profil introuvable';
                bioEl.style.fontStyle = 'italic';
            }
        } catch (err) {
            console.error(err);
            bioEl.textContent = 'Erreur de chargement';
        }
    }

    loadProfile();
}
