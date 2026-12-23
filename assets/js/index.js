// Bascule FR / EN
const langBtn = document.getElementById('langBtn');
if (langBtn) {
    langBtn.addEventListener('click', () => {
        const isFr = langBtn.textContent.includes('FR');
        langBtn.innerHTML = `
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"/>
                <line x1="2" y1="12" x2="22" y2="12"/>
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
            </svg>
            ${isFr ? 'EN' : 'FR'}
        `;
    });
}

// Bouton thème (simple feedback visuel)
const themeBtn = document.getElementById('themeBtn');
if (themeBtn) {
    themeBtn.addEventListener('click', () => {
        document.body.classList.toggle('dark-preview');
        themeBtn.style.transform = 'rotate(20deg)';
        setTimeout(() => {
            themeBtn.style.transform = '';
        }, 200);
    });
}

// Connexion
const loginBtn = document.getElementById('loginBtn');
if (loginBtn) {
    loginBtn.addEventListener('click', (e) => {
        e.preventDefault();
        console.log('Ouverture de la page de connexion Lumalia...');
    });
}
