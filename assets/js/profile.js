import {
    auth,
    db,
    signOut,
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

// Navbar / auth
const navUser = document.getElementById('navUser');
const logoutBtn = document.getElementById('logoutBtn');
const loginNavBtn = document.getElementById('loginNavBtn');

onAuthStateChanged(auth, (user) => {
    if (user) {
        if (navUser) {
            navUser.textContent = user.displayName || user.email;
            navUser.style.display = 'inline-flex';
        }
        if (loginNavBtn) loginNavBtn.style.display = 'none';
        if (logoutBtn) logoutBtn.style.display = 'inline-flex';
    } else {
        if (navUser) navUser.style.display = 'none';
        if (loginNavBtn) loginNavBtn.style.display = 'inline-flex';
        if (logoutBtn) logoutBtn.style.display = 'none';
    }
});

if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
        await signOut(auth);
        window.location.href = '/login';
    });
}

// ===== MODE RECHERCHE (/profile/)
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

// ===== MODE PROFIL (/profile/?user=Anilyse)
if (pseudoFromQuery && profileView) {
    profileView.style.display = 'block';
    if (searchView) searchView.style.display = 'none';

    const nameEl = document.getElementById('profileName');
    const emailEl = document.getElementById('profileEmail');
    const avatarEl = document.getElementById('avatar');
    const statusEl = document.getElementById('profileStatus');

    nameEl.textContent = pseudoFromQuery;
    avatarEl.textContent = pseudoFromQuery.charAt(0).toUpperCase();

    async function loadProfile() {
        try {
            const snap = await getDoc(doc(db, 'profiles', pseudoFromQuery.toLowerCase()));
            if (snap.exists()) {
                const data = snap.data();
                nameEl.textContent = data.pseudo;
                avatarEl.textContent = data.pseudo.charAt(0).toUpperCase();

                if (auth.currentUser && auth.currentUser.email === data.email) {
                    emailEl.textContent = data.email;
                } else {
                    emailEl.textContent = 'Membre Lumalia';
                }
                statusEl.textContent = 'Profil trouvé';
            } else {
                statusEl.textContent = 'Profil introuvable';
                emailEl.textContent = 'Aucun compte associé à ce pseudo.';
            }
        } catch (err) {
            console.error(err);
            statusEl.textContent = 'Erreur de chargement';
        }
    }

    loadProfile();
}
