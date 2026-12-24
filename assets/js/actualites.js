// Pour l'instant, aucun article. Tu ajouteras les objets ici plus tard :
// { id, title, category, readTime, date, author, views, comments, image, excerpt }
const ARTICLES = [];

const PER_PAGE = 6;

const state = {
    search: '',
    category: 'all',
    page: 1
};

const grid = document.getElementById('newsGrid');
const meta = document.getElementById('newsMeta');
const pagination = document.getElementById('newsPagination');
const searchInput = document.getElementById('newsSearch');
const categoryPills = document.querySelectorAll('.cat-pill');

function getFiltered() {
    return ARTICLES.filter((a) => {
        const matchCat = state.category === 'all' || a.category === state.category;
        const matchSearch =
            !state.search ||
            a.title.toLowerCase().includes(state.search.toLowerCase()) ||
            a.excerpt.toLowerCase().includes(state.search.toLowerCase());
        return matchCat && matchSearch;
    });
}

function render() {
    const filtered = getFiltered();
    const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
    if (state.page > totalPages) state.page = totalPages;

    const start = (state.page - 1) * PER_PAGE;
    const pageItems = filtered.slice(start, start + PER_PAGE);

    // Compteur
    if (!filtered.length) {
        meta.textContent = '0 article';
    } else {
        meta.textContent = `${filtered.length} article${filtered.length > 1 ? 's' : ''} trouvé${filtered.length > 1 ? 's' : ''} · page ${state.page} sur ${totalPages}`;
    }

    // Grille ou état vide
    if (!pageItems.length) {
        grid.innerHTML = `
            <div class="empty-news">
                <h2>Aucun article pour le moment</h2>
                <p>Les premières actualités de Lumalia arriveront bientôt. Reviens un peu plus tard !</p>
            </div>
        `;
    } else {
        grid.innerHTML = pageItems
            .map(
                (a) => `
            <a class="news-card" href="/actualites/article/?id=${encodeURIComponent(a.id)}">
                <div class="news-thumb">
                    <img src="${a.image}" alt="${a.title}">
                    <div class="thumb-top">
                        <span class="thumb-cat">${a.category}</span>
                        <span class="thumb-time">${a.readTime}</span>
                    </div>
                </div>
                <div class="news-body">
                    <h2 class="news-title">${a.title}</h2>
                    <div class="news-stats">
                        <span>👁 ${a.views}</span>
                        <span>💬 ${a.comments}</span>
                    </div>
                    <div class="news-divider"></div>
                    <div class="news-info-row">
                        <span>${a.date}</span>
                        <span>Par ${a.author}</span>
                    </div>
                    <p class="news-excerpt">${a.excerpt}</p>
                    <span class="news-read">
                        Lire la suite
                        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4">
                            <line x1="5" y1="12" x2="19" y2="12"/>
                            <polyline points="12 5 19 12 12 19"/>
                        </svg>
                    </span>
                </div>
            </a>
        `
            )
            .join('');
    }

    // Pagination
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

searchInput.addEventListener('input', () => {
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

render();
