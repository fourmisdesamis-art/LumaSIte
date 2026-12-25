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

function executeScripts(scope) {
    const scripts = scope.querySelectorAll('script');
    scripts.forEach((oldScript) => {
        const newScript = document.createElement('script');
        Array.from(oldScript.attributes).forEach((attr) => {
            newScript.setAttribute(attr.name, attr.value);
        });
        if (oldScript.src) {
            newScript.src = oldScript.src;
        } else {
            newScript.textContent = oldScript.textContent;
        }
        oldScript.parentNode.replaceChild(newScript, oldScript);
    });
}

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
        <div class="article-content">
            ${a.content || `<p>${a.excerpt || ''}</p>`}
        </div>
    `;

    const contentBox = container.querySelector('.article-content');
    if (contentBox) executeScripts(contentBox);

    try {
        await updateDoc(doc(db, 'articles', id), { views: increment(1) });
    } catch {}
}

loadArticle();
