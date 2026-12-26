const SERVERS = [
    {
        id: 'azur',
        name: 'Azur',
        sub: 'Lumalia',
        edition: 'JAVA',
        online: true,
        players: 0
    }
];

function renderServers() {
    const grid = document.getElementById('serverGrid');
    if (!grid) return;

    grid.innerHTML = SERVERS.map((s) => `
        <div class="server-card">
            <div class="server-banner">
                <span class="server-edition">${s.edition}</span>
                <div class="server-banner-content">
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
                        ${s.players} joueur${s.players > 1 ? 's' : ''} en ligne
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
