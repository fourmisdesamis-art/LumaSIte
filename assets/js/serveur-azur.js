import { db, doc, getDoc, collection, getDocs } from '/assets/js/firebase-config.js';

async function loadServerAzur() {
    const aboutTitle = document.getElementById('azurAboutTitle');
    const aboutDesc = document.getElementById('azurAboutDesc');
    const linksEl = document.getElementById('azurLinks');
    const statsEl = document.getElementById('azurStats');
    const mediaEl = document.getElementById('azurMedia');

    // Valeurs par défaut si le document Firestore n'existe pas encore
    let data = {
        name: 'Azur',
        aboutTitle: 'À propos du serveur',
        description:
            'Bienvenue sur Azur, le serveur principal de Lumalia. Construis ton territoire, rejoins une communauté active et participe aux événements du serveur.',
        links: [
            { label: 'Discord', url: 'https://discord.gg/' }
        ],
        stats: [
            { value: '1', label: 'Serveur actif' }
        ],
        media: []
    };

    try {
        const snap = await getDoc(doc(db, 'servers', 'azur'));
        if (snap.exists()) {
            data = { ...data, ...snap.data() };
        }
    } catch (err) {
        console.warn('Serveur Azur non chargé depuis Firestore:', err);
    }

    if (aboutTitle) aboutTitle.textContent = data.aboutTitle || 'À propos du serveur';
    if (aboutDesc) aboutDesc.textContent = data.description || '';

    // Liens
    if (linksEl) {
        if (!data.links || !data.links.length) {
            linksEl.innerHTML = '<p class="azur-empty">Aucun lien pour le moment.</p>';
        } else {
            linksEl.innerHTML = data.links
                .map(
                    (l) => `
                <a class="azur-link-btn" href="${l.url}" target="_blank" rel="noopener">
                    ${l.label}
                </a>
            `
                )
                .join('');
        }
    }

    // Statistiques
    if (statsEl) {
        if (!data.stats || !data.stats.length) {
            statsEl.innerHTML = '<p class="azur-empty">Aucune statistique disponible.</p>';
        } else {
            statsEl.innerHTML = data.stats
                .map(
                    (s) => `
                <div class="azur-stat-card">
                    <span class="azur-stat-value">${s.value}</span>
                    <span class="azur-stat-label">${s.label}</span>
                </div>
            `
                )
                .join('');
        }
    }

    // Médias
    if (mediaEl) {
        if (!data.media || !data.media.length) {
            mediaEl.innerHTML = '<p class="azur-empty">Aucun média pour le moment.</p>';
        } else {
            mediaEl.innerHTML = data.media
                .map((m) => {
                    if (m.type === 'youtube') {
                        return `
                            <div class="azur-media-card">
                                <iframe src="${m.url}" title="${m.title || 'Vidéo'}" allowfullscreen></iframe>
                            </div>
                        `;
                    }
                    if (m.type === 'image') {
                        return `
                            <div class="azur-media-card">
                                <img src="${m.url}" alt="${m.title || 'Média'}">
                            </div>
                        `;
                    }
                    return `
                        <div class="azur-media-card" style="padding:16px;">
                            <a href="${m.url}" target="_blank" rel="noopener">${m.title || m.url}</a>
                        </div>
                    `;
                })
                .join('');
        }
    }
}

loadServerAzur();
