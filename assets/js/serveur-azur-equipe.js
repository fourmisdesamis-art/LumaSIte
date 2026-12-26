import { db, collection, getDocs } from '/assets/js/firebase-config.js';
import { extractHeadFromSkin } from '/assets/js/skin-utils.js';

const normalize = (s) =>
    String(s || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();

async function loadTeam() {
    const box = document.getElementById('teamBox');
    if (!box) return;

    try {
        const gradesSnap = await getDocs(collection(db, 'grades'));
        const grades = [];
        gradesSnap.forEach((d) => grades.push({ id: d.id, ...d.data() }));

        // Grades Staffs Serveurs liés à Azur
        const azurGrades = grades
            .filter(
                (g) =>
                    normalize(g.category) === 'staffs serveurs' &&
                    normalize(g.server) === 'azur'
            )
            .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

        if (!azurGrades.length) {
            box.innerHTML = '<p class="azur-empty">Aucun grade Staffs Serveurs Azur configuré.</p>';
            return;
        }

        const profilesSnap = await getDocs(collection(db, 'profiles'));
        const profiles = [];
        profilesSnap.forEach((d) => profiles.push({ id: d.id, ...d.data() }));

        let html = '';

        for (const g of azurGrades) {
            const members = profiles.filter((p) => {
                const userGrades = Array.isArray(p.grades) ? p.grades : (p.grades ? [p.grades] : []);
                return userGrades.some((ug) => normalize(ug) === normalize(g.name) || normalize(ug) === normalize(g.id));
            });

            if (!members.length) continue;

            html += `<div style="margin-bottom:22px;">
                <h3 style="font-size:1rem;font-weight:800;color:${g.color || '#1d4ed8'};margin-bottom:10px;">${g.name}</h3>
                <div style="display:flex;flex-wrap:wrap;gap:12px;">`;

            for (const m of members) {
                let avatarHtml = (m.pseudo || m.id).charAt(0).toUpperCase();
                if (m.activeSkin) {
                    const headUrl = await extractHeadFromSkin(m.activeSkin);
                    avatarHtml = `<img src="${headUrl}" alt="${m.pseudo}" style="width:100%;height:100%;object-fit:cover;image-rendering:pixelated;">`;
                }

                html += `
                    <a href="/profile/?user=${encodeURIComponent(m.pseudo || m.id)}" style="display:flex;align-items:center;gap:10px;background:#f8fbff;border:1px solid #dbe3f0;border-radius:12px;padding:8px 12px;text-decoration:none;color:#0f172a;">
                        <span style="width:36px;height:36px;border-radius:9px;overflow:hidden;background:#bfdbfe;display:flex;align-items:center;justify-content:center;font-weight:800;color:#1d4ed8;">
                            ${avatarHtml}
                        </span>
                        <strong style="font-size:0.86rem;">${m.pseudo || m.id}</strong>
                    </a>
                `;
            }

            html += `</div></div>`;
        }

        box.innerHTML = html || '<p class="azur-empty">Aucun membre trouvé pour l’équipe Azur.</p>';
    } catch (err) {
        console.error(err);
        box.innerHTML = '<p class="azur-empty">Erreur lors du chargement de l’équipe.</p>';
    }
}

loadTeam();
