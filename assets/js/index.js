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
