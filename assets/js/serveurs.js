import { db, doc, getDoc, collection, getDocs } from '/assets/js/firebase-config.js';

const SERVERS = [
    {
        id: 'azur',
        name: 'Azur',
        sub: 'Lumalia',
        edition: 'JAVA',
        description: 'Serveur principal de Lumalia · 1.16.5 Forge',
        online: true
    }
];

async function renderServers() {
    const grid = document.getElementById('serverGrid');
    if (!grid) return;

    // Compte total des joueurs depuis les profils
    let totalPlayers = 0;
    try {
        const snap = await getDocs(collection(db, 'profiles'));
        totalPlayers = snap.size;
    } catch {}

    const heroPlayers = document.getElementById('heroPlayers');
    if (heroPlayers) heroPlayers.textContent = totalPlayers;

    grid.innerHTML = SERVERS.map((s) => `
        <div class="server-card">
            <div class="server-banner">
                <div class="server-banner-overlay"></div>
                <span class="server-java-badge">${s.edition}</span>
                <div class="server-banner-logo">
                    <div class="server-banner-title">${s.name}</div>
                    <div class="server-banner-sub">${s.sub}</div>
                </div>
            </div>
            <div class="server-card-body">
                <div class="server-top-row">
                    <a href="/serveurs/azur/" class="server-name">${s.name}</a>
                    <span class="server-chevron">›</span>
                </div>
                <div class="server-info-row">
                    <span class="server-info-left">
                        ${totalPlayers} joueurs
                    </span>
                    <span class="server-status-pill">
                        <span class="server-status-dot"></span>
                        ${s.online ? 'En ligne' : 'Hors ligne'}
                    </span>
                </div>
            </div>
        </div>
    `).join('');
}

renderServers();
