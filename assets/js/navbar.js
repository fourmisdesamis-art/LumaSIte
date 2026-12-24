import { auth, signOut, onAuthStateChanged } from './firebase-config.js';

(function injectNavbar() {
    const placeholder = document.getElementById('navbar-placeholder');
    if (!placeholder) return;

    // Détecte si on est dans un sous-dossier (/profile/, /login/, etc.)
    const depth = window.location.pathname.split('/').filter(Boolean).length;
    const isSubPage = window.location.pathname.includes('/profile');
    const prefix = isSubPage ? '../' : '';
    const activePage = window.location.pathname.includes('/profile') ? 'profile' : 'home';

    placeholder.innerHTML = `
    <header class="navbar">
        <div class="navbar-inner">
            <a href="/" class="logo">
                <img src="${prefix}assets/img/logoluma.png" alt="Logo Lumalia" class="logo-img">
                <span>Lumalia</span>
            </a>

            <nav class="nav-links">
                <a href="/" class="nav-link ${activePage === 'home' ? 'active' : ''}">Accueil</a>
                <a href="#" class="nav-link">Serveurs <span class="caret">▾</span></a>
                <a href="#" class="nav-link">Actualités</a>
                <a href="#" class="nav-link">Communauté</a>
                <a href="#" class="nav-link">Forum</a>
            </nav>

            <div class="nav-actions">
                <button class="pill-btn lang-btn" id="langBtn" type="button">FR</button>
                <button class="pill-btn icon-only" id="themeBtn" type="button" title="Thème">
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
                    </svg>
                </button>

                <a href="/login" class="pill-btn" id="loginNavBtn">Connexion</a>

                <a href="/profile" class="pill-btn user-pill" id="navUser" style="display:none;">
                    <span class="user-dot"></span>
                    <span id="navUserName">Joueur</span>
                </a>

                <button class="pill-btn btn-violet" id="logoutBtn" type="button" style="display:none;">Déconnexion</button>
            </div>
        </div>
    </header>`;

    // Bouton langue
    const langBtn = document.getElementById('langBtn');
    if (langBtn) {
        langBtn.addEventListener('click', () => {
            langBtn.textContent = langBtn.textContent === 'FR' ? 'EN' : 'FR';
        });
    }

    // Bouton thème
    const themeBtn = document.getElementById('themeBtn');
    if (themeBtn) {
        themeBtn.addEventListener('click', () => {
            document.body.classList.toggle('dark-preview');
        });
    }

    // État de connexion
    const loginNavBtn = document.getElementById('loginNavBtn');
    const navUser = document.getElementById('navUser');
    const navUserName = document.getElementById('navUserName');
    const logoutBtn = document.getElementById('logoutBtn');

    onAuthStateChanged(auth, (user) => {
        if (user) {
            const pseudo = user.displayName || user.email.split('@')[0];
            if (navUserName) navUserName.textContent = pseudo;
            if (navUser) {
                navUser.style.display = 'inline-flex';
                navUser.href = `/profile/?user=${encodeURIComponent(pseudo)}`;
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
})();
