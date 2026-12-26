import { db, collection, getDocs } from '/assets/js/firebase-config.js';

const PER_PAGE = 6;
const state = { search: '', category: 'all', page: 1, articles: [] };

const grid = document.getElementById('newsGrid');
const meta = document.getElementById('newsMeta');
const pagination = document.getElementById('newsPagination');
const searchInput = document.getElementById('newsSearch');
const categoryPills = document.querySelectorAll('.cat-pill');

async function loadArticles() {
    const snap = await getDocs(collection(db, 'articles'));
    state.articles = [];
    snap.forEach((d) => state.articles.push({ id: d.id, ...d.data() }));
    state.articles.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    render();
}

function getFiltered() {
    return state.articles.filter((a) => {
        const matchCat = state.category === 'all' || a.category === state.category;
        const matchSearch =
            !state.search ||
            (a.title || '').toLowerCase().includes(state.search.toLowerCase()) ||
            (a.excerpt || '').toLowerCase().includes(state.search.toLowerCase());
        return matchCat && matchSearch;
    });
}

function render() {
    const filtered = getFiltered();
    const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
    if (state.page > totalPages) state.page = totalPages;

    const start = (state.page - 1) * PER_PAGE;
    const pageItems = filtered.slice(start, start + PER_PAGE);

    if (meta) {
        meta.textContent = filtered.length
            ? `${filtered.length} article${filtered.length > 1 ? 's' : ''} · page ${state.page} sur ${totalPages}`
            : '0 article';
    }

    if (!pageItems.length) {
        grid.innerHTML = `
            <div class="empty-news">
                <h2>Aucun article pour le moment</h2>
                <p>Les premières actualités de Lumalia arriveront bientôt.</p>
            </div>
        `;
    } else {
        grid.innerHTML = pageItems
            .map(
                (a) => `
            <a class="news-card" href="/actualites/article/?id=${encodeURIComponent(a.id)}">
                <div class="news-thumb" style="background-image:url('${a.image || '/assets/img/GalactiqueUpdateMJ.png'}');background-size:cover;background-position:center;">
                    <div class="thumb-top">
                        <span class="thumb-cat">${a.category || ''}</span>
                        <span class="thumb-time">${a.readTime || '3 min'}</span>
                    </div>
                </div>
                <div class="news-body">
                    <h2 class="news-title">${a.title || ''}</h2>
                    <div class="news-stats">
                        <span>${a.views || 0} vues</span>
                        <span>${a.comments || 0} commentaires</span>
                    </div>
                    <div class="news-divider"></div>
                    <div class="news-info-row">
                        <span>${a.date || ''}</span>
                        <span>Par ${a.author || 'Lumalia'}</span>
                    </div>
                    <p class="news-excerpt">${a.excerpt || ''}</p>
                    <span class="news-read">Lire la suite →</span>
                </div>
            </a>
        `
            )
            .join('');
    }

    if (pagination) {
        pagination.innerHTML = '';
        if (totalPages > 1) {
            for (let i = 1; i <= totalPages; i++) {
                const btn = document.createElement('button');
                btn.className = 'page-btn' + (i === state.page ? ' active' : '');
                btn.textContent = i;
                btn.addEventListener('click', () => {
                    state.page = i;
                    render();
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                });
                pagination.appendChild(btn);
            }
        }
    }
}

searchInput?.addEventListener('input', () => {
    state.search = searchInput.value.trim();
    state.page = 1;
    render();
});

categoryPills.forEach((pill) => {
    pill.addEventListener('click', () => {
        categoryPills.forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        state.category = pill.dataset.cat;
        state.page = 1;
        render();
    });
});

loadArticles();
