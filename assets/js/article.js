import {
    db,
    doc,
    getDoc,
    updateDoc,
    increment
} from '/assets/js/firebase-config.js';

const params = new URLSearchParams(window.location.search);
const id = params.get('id');
const container = document.getElementById('articleCard');

async function loadArticle() {
    if (!id) {
        container.innerHTML = '<h1>Article introuvable</h1><p>Aucun identifiant fourni.</p>';
        return;
    }

    const snap = await getDoc(doc(db, 'articles', id));
    if (!snap.exists()) {
        container.innerHTML = '<h1>Article introuvable</h1><p>Cet article n’existe pas ou a été supprimé.</p>';
        return;
    }

    const a = snap.data();

    container.innerHTML = `
        <div class="article-tags">
            <span class="tag">Java</span>
            <span class="tag">${a.category || 'Update'}</span>
        </div>
        <h1>${a.title || ''}</h1>
        <div class="article-meta-row">
            <div class="article-author">
                <div class="author-avatar">${(a.author || 'L')[0].toUpperCase()}</div>
                <div>
                    <strong>${a.author || 'Lumalia'}</strong>
                    <span>Auteur</span>
                </div>
            </div>
            <div class="article-date">${a.date || ''}</div>
            <div class="article-views">${a.views || 0} vues</div>
        </div>
        <div class="article-cover">
            <img src="${a.image || '/assets/img/GalactiqueUpdateMJ.png'}" alt="${a.title || ''}">
        </div>
        <div class="article-content">
            ${a.content || `<p>${a.excerpt || ''}</p>`}
        </div>
    `;

    // Incrémente les vues
    try {
        await updateDoc(doc(db, 'articles', id), { views: increment(1) });
    } catch {}
}

loadArticle();
