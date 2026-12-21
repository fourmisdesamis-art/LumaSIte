// Bouton langue : bascule FR / EN (exemple simple)
const langBtn = document.getElementById('langBtn');
if (langBtn) {
    langBtn.addEventListener('click', () => {
        langBtn.textContent = langBtn.textContent === 'FR' ? 'EN' : 'FR';
    });
}

// Bouton thème : petite animation / état visuel (sans casser le fond)
const themeBtn = document.getElementById('themeBtn');
if (themeBtn) {
    themeBtn.addEventListener('click', () => {
        document.body.classList.toggle('light-mode');
    });
}

// Bouton paramètres : simple feedback console pour l'instant
const settingsBtn = document.getElementById('settingsBtn');
if (settingsBtn) {
    settingsBtn.addEventListener('click', () => {
        console.log('Ouverture des paramètres Lumalia...');
    });
}
