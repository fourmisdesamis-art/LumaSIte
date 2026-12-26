import {
    db,
    doc,
    getDoc,
    updateDoc,
    increment
} from '/assets/js/firebase-config.js';
import { extractHeadFromSkin } from '/assets/js/skin-utils.js';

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
    const cover = a.image || '/assets/img/GalactiqueUpdateMJ.png';

    let authorAvatarHtml = (a.author || 'L')[0].toUpperCase();
    try {
        const authorId = (a.authorId || (a.author || '').toLowerCase()).trim().toLowerCase();
        if (authorId) {
            const authorSnap = await getDoc(doc(db, 'profiles', authorId));
            if (authorSnap.exists()) {
                const authorData = authorSnap.data();
                if (authorData.activeSkin) {
                    const headUrl = await extractHeadFromSkin(authorData.activeSkin);
                    authorAvatarHtml = `<img src="${headUrl}" alt="${a.author || ''}" style="width:100%;height:100%;object-fit:cover;image-rendering:pixelated;">`;
                }
            }
        }
    } catch (e) {
        console.warn('Avatar auteur non chargé:', e);
    }

    container.innerHTML = `
        <div class="article-banner" style="background-image:url('${cover}');"></div>
        <div class="article-tags">
            <span class="tag">Java</span>
            <span class="tag">${a.category || 'Update'}</span>
        </div>
        <h1>${a.title || ''}</h1>
        <div class="article-meta-row">
            <div class="article-author">
                <div class="author-avatar">${authorAvatarHtml}</div>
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

    document.body.style.backgroundImage = `linear-gradient(rgba(248,249,255,0.85), rgba(248,249,255,0.92)), url('${cover}')`;
    document.body.style.backgroundSize = 'cover';
    document.body.style.backgroundPosition = 'center';
    document.body.style.backgroundAttachment = 'fixed';

    const contentBox = container.querySelector('.article-content');
    if (contentBox) executeScripts(contentBox);

    try {
        await updateDoc(doc(db, 'articles', id), { views: increment(1) });
    } catch {}
}

loadArticle();
