import { auth, signOut, onAuthStateChanged } from './firebase-config.js';

// Récupère le pseudo depuis l'URL : /profile/Anilyse -> "Anilyse"
function getPseudoFromUrl() {
    const parts = window.location.pathname.split('/').filter(Boolean);
    // Si l'URL est /profile/Anilyse -> parts = ["profile", "Anilyse"]
    const last = parts[parts.length - 1] || 'Joueur';
    return decodeURIComponent(last);
}

const nameEl = document.getElementById('profileName');
const emailEl = document.getElementById('profileEmail');
const avatarEl = document.getElementById('avatar');

const urlPseudo = getPseudoFromUrl();
if (nameEl) nameEl.textContent = urlPseudo;
if (avatarEl) avatarEl.textContent = urlPseudo.charAt(0).toUpperCase();

// Récupère les infos Firebase si connecté
onAuthStateChanged(auth, (user) => {
    if (user) {
        const pseudo = user.displayName || urlPseudo;
        if (nameEl) nameEl.textContent = pseudo;
        if (emailEl) emailEl.textContent = user.email;
        if (avatarEl) avatarEl.textContent = pseudo.charAt(0).toUpperCase();
    }
});

// Bouton déconnexion
const logoutBtn = document.getElementById('logoutBtn');
if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
        await signOut(auth);
        window.location.href = '/login';
    });
}
