// Bascule FR / EN
const langBtn = document.getElementById('langBtn');
if (langBtn) {
    langBtn.addEventListener('click', () => {
        langBtn.textContent = langBtn.textContent === 'FR' ? 'EN' : 'FR';
    });
}

// Bouton thème
const themeBtn = document.getElementById('themeBtn');
if (themeBtn) {
    themeBtn.addEventListener('click', () => {
        document.body.classList.toggle('light-mode');
    });
}

// Bouton Connexion
const loginBtn = document.getElementById('loginBtn');
if (loginBtn) {
    loginBtn.addEventListener('click', (e) => {
        e.preventDefault();
        console.log('Redirection vers la page de connexion...');
    });
}

// Bouton paramètres
const settingsBtn = document.getElementById('settingsBtn');
if (settingsBtn) {
    settingsBtn.addEventListener('click', () => {
        console.log('Ouverture des paramètres Lumalia...');
    });
}

// Parallaxe souris très douce sur le fond
const bgImage = document.querySelector('.bg-image');
if (bgImage) {
    window.addEventListener('mousemove', (e) => {
        const x = (e.clientX / window.innerWidth - 0.5) * 10;
        const y = (e.clientY / window.innerHeight - 0.5) * 10;
        bgImage.style.transform = `scale(1.04) translate(${-x * 0.15}px, ${-y * 0.15}px)`;
    });
}
