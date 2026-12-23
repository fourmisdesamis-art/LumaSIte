const authCard = document.getElementById('authCard');
const switchButtons = document.querySelectorAll('.switch-btn');

switchButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
        const target = btn.dataset.target;

        if (target === 'register') {
            authCard.classList.add('register-mode');
        } else {
            authCard.classList.remove('register-mode');
        }
    });
});

const loginForm = document.getElementById('loginForm');
if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        console.log('Tentative de connexion...');
    });
}

const registerForm = document.getElementById('registerForm');
if (registerForm) {
    registerForm.addEventListener('submit', (e) => {
        e.preventDefault();
        console.log('Tentative d’inscription...');
    });
}
