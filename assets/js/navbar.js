import { auth, signOut, onAuthStateChanged } from '/assets/js/firebase-config.js';
import { extractHeadFromSkin } from '/assets/js/skin-utils.js';
import { initAdminStore, hasAnyAdminAccess, adminCache } from '/assets/js/admin-store.js';

(function injectNavbar() {
    const placeholder = document.getElementById('navbar-placeholder');
    if (!placeholder) return;

    const path = window.location.pathname;
    const isProfile = path.includes('/profile');
    const isActualites = path.includes('/actualites');
    const isServeurs = path.includes('/serveurs');
    const activePage = isProfile
        ? 'profile'
        : isActualites
        ? 'actualites'
        : isServeurs
        ? 'serveurs'
        : 'home';

    placeholder.innerHTML = `
    <header class="navbar">
        <div class="navbar-inner">
            <a href="/" class="logo">
                <img src="/assets/img/logoluma.png" alt="Logo Lumalia" class="logo-img">
                <span>Lumalia</span>
            </a>

            <nav class="nav-links">
                <a href="/" class="nav-link ${activePage === 'home' ? 'active' : ''}">Accueil</a>

                <div class="nav-servers-wrapper" id="serversWrapper">
                    <a href="/serveurs/" class="nav-link ${activePage === 'serveurs' ? 'active' : ''}" id="serversTrigger">
                        Serveurs
                    </a>

                    <div class="servers-dropdown" id="serversDropdown">
                        <a href="/serveurs/" class="dropdown-item">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>
                            Tous les serveurs
                        </a>
                        <div class="dropdown-divider"></div>
                        <a href="/serveurs/azur/" class="dropdown-item">
                            <span class="server-dot"></span>
                            Azur
                        </a>
                    </div>
                </div>

                <a href="/actualites/" class="nav-link ${activePage === 'actualites' ? 'active' : ''}">Actualités</a>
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

                <div class="account-menu-wrapper" id="accountWrapper" style="display:none;">
                    <button class="pill-btn account-trigger" id="accountTrigger" type="button">
                        <span class="steve-mini">
                            <svg viewBox="0 0 8 8" width="18" height="18" shape-rendering="crispEdges">
                                <rect width="8" height="8" fill="#b5886b"/>
                                <rect x="0" y="0" width="8" height="2" fill="#2d2d2d"/>
                                <rect x="1" y="2" width="2" height="1" fill="#f5f5f5"/>
                                <rect x="5" y="2" width="2" height="1" fill="#f5f5f5"/>
                                <rect x="1" y="2" width="1" height="1" fill="#3b4ea3"/>
                                <rect x="5" y="2" width="1" height="1" fill="#3b4ea3"/>
                                <rect x="3" y="3" width="2" height="2" fill="#8b5e43"/>
                                <rect x="2" y="5" width="4" height="1" fill="#6b442e"/>
                                <rect x="2" y="6" width="4" height="2" fill="#3b4ea3"/>
                            </svg>
                        </span>
                        <span id="navUserName">Joueur</span>
                    </button>

                    <div class="account-dropdown" id="accountDropdown">
                        <a href="/profile" class="dropdown-item" id="dropdownProfile">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                            Profil
                        </a>
                        <a href="/settings/profile/" class="dropdown-item" id="dropdownSettings">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                            Paramètres
                        </a>
                        <a href="/admin/" class="dropdown-item" id="dropdownAdmin" style="display:none;">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                            Administration
                        </a>
                        <div class="dropdown-divider"></div>
                        <button class="dropdown-item danger" id="logoutBtn" type="button">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                            Déconnexion
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </header>`;

    const langBtn = document.getElementById('langBtn');
    if (langBtn) langBtn.addEventListener('click', () => {
        langBtn.textContent = langBtn.textContent === 'FR' ? 'EN' : 'FR';
    });

    const themeBtn = document.getElementById('themeBtn');
    if (themeBtn) themeBtn.addEventListener('click', () => {
        document.body.classList.toggle('dark-preview');
    });

    // Menu déroulant Serveurs (au survol)
    const serversWrapper = document.getElementById('serversWrapper');
    const serversDropdown = document.getElementById('serversDropdown');

    if (serversWrapper && serversDropdown) {
        let closeTimeout;
        serversWrapper.addEventListener('mouseenter', () => {
            clearTimeout(closeTimeout);
            serversDropdown.classList.add('open');
        });
        serversWrapper.addEventListener('mouseleave', () => {
            closeTimeout = setTimeout(() => {
                serversDropdown.classList.remove('open');
            }, 120);
        });
    }

    const loginNavBtn = document.getElementById('loginNavBtn');
    const accountWrapper = document.getElementById('accountWrapper');
    const accountTrigger = document.getElementById('accountTrigger');
    const accountDropdown = document.getElementById('accountDropdown');
    const navUserName = document.getElementById('navUserName');
    const logoutBtn = document.getElementById('logoutBtn');
    const dropdownProfile = document.getElementById('dropdownProfile');
    const dropdownAdmin = document.getElementById('dropdownAdmin');

    if (accountTrigger) {
        accountTrigger.addEventListener('click', (e) => {
            e.stopPropagation();
            accountDropdown.classList.toggle('open');
        });
    }

    document.addEventListener('click', (e) => {
        if (accountDropdown && !accountWrapper.contains(e.target)) {
            accountDropdown.classList.remove('open');
        }
    });

    onAuthStateChanged(auth, async (user) => {
        if (user) {
            const pseudo = user.displayName || user.email.split('@')[0];
            if (navUserName) navUserName.textContent = pseudo;
            if (dropdownProfile) {
                dropdownProfile.href = `/profile/?user=${encodeURIComponent(pseudo)}`;
            }

            try {
                await initAdminStore(user);
                const miniBox = document.querySelector('.steve-mini');
                if (miniBox && adminCache.profile?.activeSkin) {
                    const headUrl = await extractHeadFromSkin(adminCache.profile.activeSkin);
                    miniBox.innerHTML = `<img src="${headUrl}" alt="Tête" style="width:100%;height:100%;object-fit:cover;image-rendering:pixelated;display:block;">`;
                }

                if (dropdownAdmin) {
                    dropdownAdmin.style.display = hasAnyAdminAccess() ? 'flex' : 'none';
                }
            } catch (e) {
                console.warn('Erreur navbar admin check:', e);
            }

            if (accountWrapper) accountWrapper.style.display = 'block';
            if (loginNavBtn) loginNavBtn.style.display = 'none';
        } else {
            if (accountWrapper) accountWrapper.style.display = 'none';
            if (loginNavBtn) loginNavBtn.style.display = 'inline-flex';
        }
    });

    if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            await signOut(auth);
            window.location.href = '/login';
        });
    }
})();
