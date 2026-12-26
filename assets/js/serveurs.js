import { db, collection, getDocs } from '/assets/js/firebase-config.js';

const SERVERS = [
    {
        id: 'azur',
        name: 'Azur',
        sub: 'Lumalia',
        edition: 'JAVA',
        online: true,
        description:
            'Le serveur principal de Lumalia : construis ta base, rejoins une équipe et participe aux événements communautaires.',
        version: '1.16.5 Forge',
        ip: 'play.lumalia.fr',
        mode: 'Survie / Factions'
    }
];

async function renderServers() {
    const showcase = document.getElementById('serverShowcase');
    const totalPlayersEl = document.getElementById('totalPlayers');

    if (!showcase) return;

    let totalPlayers = 0;
    try {
        const snap = await getDocs(collection(db, 'profiles'));
        totalPlayers = snap.size;
    } catch {}

    if (totalPlayersEl) totalPlayersEl.textContent = totalPlayers;

    showcase.innerHTML = SERVERS.map((s) => `
        <article class="server-item">
            <div class="server-visual">
                <span class="server-edition">${s.edition}</span>
                <div class="server-visual-content">
                    <div class="server-visual-title">${s.name}</div>
                    <div class="server-visual-sub">${s.sub}</div>
                </div>
                <span class="server-status">
                    <span class="server-status-dot"></span>
                    ${s.online ? 'En ligne' : 'Hors ligne'}
                </span>
            </div>

            <div class="server-body">
                <h3>${s.name} · Serveur ${s.mode}</h3>
                <p class="server-desc">${s.description}</p>

                <div class="server-facts">
                    <div class="fact-box">
                        <span class="fact-label">Version</span>
                        <span class="fact-value">${s.version}</span>
                    </div>
                    <div class="fact-box">
                        <span class="fact-label">Joueurs inscrits</span>
                        <span class="fact-value">${totalPlayers}</span>
                    </div>
                    <div class="fact-box">
                        <span class="fact-label">Statut</span>
                        <span class="fact-value">${s.online ? 'En ligne' : 'Hors ligne'}</span>
                    </div>
                </div>

                <div class="server-join-row">
                    <span class="join-ip">${s.ip}</span>
                    <a href="/login/" class="join-btn">Rejoindre le serveur</a>
                </div>
            </div>
        </article>
    `).join('');
}

renderServers();
