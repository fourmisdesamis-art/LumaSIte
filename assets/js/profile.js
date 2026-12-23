import {
    auth,
    db,
    signOut,
    onAuthStateChanged,
    doc,
    getDoc,
    collection,
    query,
    where,
    getDocs
} from './firebase-config.js';

// Détecte le mode : recherche ou profil
function getUrlSegments() {
    return window.location.pathname.split('/').filter(Boolean);
}

const segments = getUrlSegments();
// Si /profile/Anilyse -> segments = ["profile", "Anilyse"]
const pseudoFromUrl = segments.length >= 2 ? decodeURIComponent(segments[1]) : null;

const searchView = document.getElementById('searchView');
const profileView = document.getElementById('profileView');

// ===== NAVBAR / AUTH =====
const navUser = document.getElementById('navUser');
const logoutBtn = document.getElementById('logoutBtn');

onAuthStateChanged(auth, (user) => {
    if (user && navUser) {
        navUser.textContent = user.displayName || user.email;
    }
});

if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
        await signOut(auth);
        window.location.href = '/login';
    });
}

// ===== MODE RECHERCHE (/profile) =====
if (!pseudoFromUrl && searchView) {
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
            // Recherche exacte par pseudo (doc id)
            const snap = await getDoc(doc(db, 'profiles', term));
            if (snap.exists()) {
                renderResults([snap.data()]);
                return;
            }

            // Sinon recherche partielle sur tous les profils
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
            <a class="result-item" href="/profile/${encodeURIComponent(p.pseudo)}">
                <div class="result-avatar">${p.pseudo.charAt(0).toUpperCase()}</div>
                <div class="result-info">
                    <strong>${p.pseudo}</strong>
                    <span>Voir le profil</span>
                </div>
            </a>
        `).join('');
    }
}

// ===== MODE PROFIL (/profile/Anilyse) =====
if (pseudoFromUrl && profileView) {
    profileView.style.display = 'block';
    if (searchView) searchView.style.display = 'none';

    const nameEl = document.getElementById('profileName');
    const emailEl = document.getElementById('profileEmail');
    const avatarEl = document.getElementById('avatar');
    const statusEl = document.getElementById('profileStatus');

    nameEl.textContent = pseudoFromUrl;
    avatarEl.textContent = pseudoFromUrl.charAt(0).toUpperCase();

    async function loadProfile() {
        try {
            const snap = await getDoc(doc(db, 'profiles', pseudoFromUrl.toLowerCase()));
            if (snap.exists()) {
                const data = snap.data();
                nameEl.textContent = data.pseudo;
                avatarEl.textContent = data.pseudo.charAt(0).toUpperCase();
                if (emailEl && auth.currentUser && auth.currentUser.email === data.email) {
                    emailEl.textContent = data.email;
                } else if (emailEl) {
                    emailEl.textContent = 'Membre Lumalia';
                }
                if (statusEl) statusEl.textContent = 'Profil trouvé';
            } else {
                if (statusEl) statusEl.textContent = 'Profil introuvable';
                if (emailEl) emailEl.textContent = 'Aucun compte associé à ce pseudo.';
            }
        } catch (err) {
            console.error(err);
            if (statusEl) statusEl.textContent = 'Erreur de chargement';
        }
    }

    loadProfile();
}
